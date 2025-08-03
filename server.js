const express = require('express');
const axios = require('axios');
const dotenv = require('dotenv');
const path = require('path');
const querystring = require('querystring');
const cookieParser = require('cookie-parser');

dotenv.config();

const app = express();
const PORT = 3000;

app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

const SPOTIFY_API_URL = 'https://api.spotify.com/v1';
let accessToken = '';
let refreshToken = '';

// Generate a random string for state
const generateRandomString = (length) => {
  let text = '';
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  for (let i = 0; i < length; i++) {
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  }
  return text;
};

const stateKey = 'spotify_auth_state';

// Redirect to Spotify's login page
app.get('/login', (req, res) => {
  const state = generateRandomString(16);
  res.cookie(stateKey, state);

  const scope = 'user-top-read';
  const authUrl = 'https://accounts.spotify.com/authorize?' +
    querystring.stringify({
      response_type: 'code',
      client_id: process.env.SPOTIFY_CLIENT_ID,
      scope: scope,
      redirect_uri: 'http://127.0.0.1:3000/callback',
      state: state,
    });
  res.redirect(authUrl);
});

// Handle the callback after user grants permission
app.get('/callback', async (req, res) => {
  const code = req.query.code || null;
  const state = req.query.state || null;
  const storedState = req.cookies ? req.cookies[stateKey] : null;

  if (state === null || state !== storedState) {
    res.redirect('/#' +
      querystring.stringify({
        error: 'state_mismatch'
      }));
  } else {
    res.clearCookie(stateKey);
    try {
      const response = await axios.post(
        'https://accounts.spotify.com/api/token',
        querystring.stringify({
          grant_type: 'authorization_code',
          code: code,
          redirect_uri: 'http://127.0.0.1:3000/callback',
          client_id: process.env.SPOTIFY_CLIENT_ID,
          client_secret: process.env.SPOTIFY_CLIENT_SECRET,
        }),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        }
      );
      accessToken = response.data.access_token;
      refreshToken = response.data.refresh_token;
      res.redirect('/'); // Redirect to the home page or a specific route
    } catch (error) {
      console.error('Error getting tokens:', error.response.data);
      res.redirect('/login');
    }
  }
});

// Handle logout
app.get('/logout', (req, res) => {
  accessToken = '';
  refreshToken = '';
  res.clearCookie(stateKey);
  res.redirect('/');
});

// Fetch a new access token using the refresh token
async function refreshAccessToken() {
  try {
    const response = await axios.post(
      'https://accounts.spotify.com/api/token',
      querystring.stringify({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: process.env.SPOTIFY_CLIENT_ID,
        client_secret: process.env.SPOTIFY_CLIENT_SECRET,
      }),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );
    accessToken = response.data.access_token;
  } catch (error) {
    console.error('Error refreshing access token:', error.response.data);
  }
}

// Middleware to check and refresh access token if needed
app.use(async (req, res, next) => {
  // Skip token check for login and callback routes
  if (req.path === '/login' || req.path === '/callback' || req.path === '/logout') {
    return next();
  }
  
  if (!accessToken) {
    // If no access token, redirect to login
    return res.redirect('/login');
  }
  next();
});

// API Endpoints
app.get('/top/:type', async (req, res) => {
  const { type } = req.params; // type = 'tracks' or 'artists'
  const { time_range } = req.query; // time_range = short_term, medium_term, long_term

  console.log(`[DEBUG] Fetching top ${type} with time_range: ${time_range}`);
  console.log(`[DEBUG] Access token exists: ${!!accessToken}`);
  console.log(`[DEBUG] Access token length: ${accessToken ? accessToken.length : 0}`);

  if (!accessToken) {
    console.log('[DEBUG] No access token, redirecting to login');
    return res.redirect('/login');
  }

  // Retry mechanism with exponential backoff
  const makeRequestWithRetry = async (retryCount = 0) => {
    try {
      console.log(`[DEBUG] Making API call to: ${SPOTIFY_API_URL}/me/top/${type} (attempt ${retryCount + 1})`);
      const response = await axios.get(
        `${SPOTIFY_API_URL}/me/top/${type}?time_range=${time_range}&limit=5`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          timeout: 10000, // 10 second timeout
        }
      );
      console.log(`[DEBUG] Successfully fetched ${response.data.items.length} ${type}`);
      return response;
    } catch (error) {
      if (error.response?.status === 502 && retryCount < 3) {
        const waitTime = Math.pow(2, retryCount) * 1000; // 1s, 2s, 4s
        console.log(`[DEBUG] 502 error, retrying in ${waitTime}ms...`);
        await delay(waitTime);
        return makeRequestWithRetry(retryCount + 1);
      }
      throw error;
    }
  };

  try {
    const response = await makeRequestWithRetry();
    res.json(response.data.items);
  } catch (error) {
    console.error(`[DEBUG] Error fetching top ${type}:`, error.response?.data || error.message);
    console.error(`[DEBUG] Status: ${error.response?.status}`);
    console.error(`[DEBUG] Error type:`, error.code || 'unknown');
    
    if (error.response?.status === 401) {
      console.log('[DEBUG] Token expired, attempting to refresh...');
      await refreshAccessToken();
      if (accessToken) {
        // Retry the request with new token
        try {
          console.log('[DEBUG] Retrying with refreshed token...');
          const retryResponse = await axios.get(
            `${SPOTIFY_API_URL}/me/top/${type}?time_range=${time_range}&limit=5`,
            {
              headers: {
                Authorization: `Bearer ${accessToken}`,
              },
              timeout: 10000,
            }
          );
          console.log(`[DEBUG] Retry successful, fetched ${retryResponse.data.items.length} ${type}`);
          res.json(retryResponse.data.items);
        } catch (retryError) {
          console.error(`[DEBUG] Retry failed:`, retryError.response?.data || retryError.message);
          res.status(500).json({ error: 'Failed to fetch data after token refresh' });
        }
      } else {
        res.status(401).json({ error: 'Authentication failed' });
      }
    } else if (error.code === 'ECONNRESET' || error.code === 'ENOTFOUND' || error.response?.status === 502) {
      console.log('[DEBUG] Network error or Spotify API issue');
      res.status(502).json({ 
        error: 'Spotify API temporarily unavailable',
        details: 'Please try again in a few moments'
      });
    } else {
      res.status(error.response?.status || 500).json({ 
        error: 'Error fetching data',
        details: error.response?.data || error.message
      });
    }
  }
});

// Genres (derived from top artists)
app.get('/top-genres', async (req, res) => {
  const { time_range } = req.query;

  console.log(`[DEBUG] Fetching genres with time_range: ${time_range}`);

  // Retry mechanism with exponential backoff for genres
  const makeGenresRequestWithRetry = async (retryCount = 0) => {
    try {
      console.log(`[DEBUG] Making genres API call (attempt ${retryCount + 1})`);
      const response = await axios.get(
        `${SPOTIFY_API_URL}/me/top/artists?time_range=${time_range}&limit=10`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          timeout: 10000,
        }
      );
      console.log(`[DEBUG] Successfully fetched ${response.data.items.length} artists for genres`);
      return response;
    } catch (error) {
      if (error.response?.status === 502 && retryCount < 3) {
        const waitTime = Math.pow(2, retryCount) * 1000; // 1s, 2s, 4s
        console.log(`[DEBUG] 502 error for genres, retrying in ${waitTime}ms...`);
        await delay(waitTime);
        return makeGenresRequestWithRetry(retryCount + 1);
      }
      throw error;
    }
  };

  try {
    const response = await makeGenresRequestWithRetry();
    const genres = response.data.items
      .flatMap((artist) => artist.genres)
      .reduce((acc, genre) => {
        acc[genre] = (acc[genre] || 0) + 1;
        return acc;
      }, {});
    const sortedGenres = Object.entries(genres)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name]) => ({ name }));

    res.json(sortedGenres);
  } catch (error) {
    console.error('Error fetching genres:', error.response?.data || error.message);
    console.error('Status:', error.response?.status);
    console.error('Error type:', error.code || 'unknown');
    
    if (error.response?.status === 401) {
      console.log('[DEBUG] Token expired for genres, attempting to refresh...');
      await refreshAccessToken();
      if (accessToken) {
        // Retry the request with new token
        try {
          console.log('[DEBUG] Retrying genres with refreshed token...');
          const retryResponse = await makeGenresRequestWithRetry();
          const genres = retryResponse.data.items
            .flatMap((artist) => artist.genres)
            .reduce((acc, genre) => {
              acc[genre] = (acc[genre] || 0) + 1;
              return acc;
            }, {});
          const sortedGenres = Object.entries(genres)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([name]) => ({ name }));
          res.json(sortedGenres);
        } catch (retryError) {
          console.error('[DEBUG] Genres retry failed:', retryError.response?.data || retryError.message);
          res.status(500).json({ error: 'Failed to fetch genres after token refresh' });
        }
      } else {
        res.status(401).json({ error: 'Authentication failed' });
      }
    } else if (error.code === 'ECONNRESET' || error.code === 'ENOTFOUND' || error.response?.status === 502) {
      console.log('[DEBUG] Network error or Spotify API issue for genres');
      res.status(502).json({ 
        error: 'Spotify API temporarily unavailable',
        details: 'Please try again in a few moments'
      });
    } else {
      res.status(error.response?.status || 500).json({ 
        error: 'Error fetching genres',
        details: error.response?.data || error.message
      });
    }
  }
});

// Test endpoint to check authentication
app.get('/test-auth', async (req, res) => {
  console.log('[DEBUG] Testing authentication...');
  console.log(`[DEBUG] Access token exists: ${!!accessToken}`);
  
  if (!accessToken) {
    return res.json({ 
      authenticated: false, 
      message: 'No access token found. Please login first.' 
    });
  }

  try {
    const response = await axios.get(`${SPOTIFY_API_URL}/me`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      timeout: 5000,
    });
    res.json({ 
      authenticated: true, 
      user: response.data,
      message: 'Authentication successful' 
    });
  } catch (error) {
    console.error('[DEBUG] Auth test failed:', error.response?.data || error.message);
    res.json({ 
      authenticated: false, 
      error: error.response?.data || error.message,
      message: 'Authentication failed' 
    });
  }
});

// Serve the main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start the server
app.listen(PORT, () => {
  console.log(`Server running on http://127.0.0.1:${PORT}`);
  console.log(`Visit http://127.0.0.1:${PORT}/login to authenticate with Spotify`);
});