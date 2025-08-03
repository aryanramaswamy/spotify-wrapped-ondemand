# Spotify Wrapped On Demand

A web application that creates a personalized music summary similar to Spotify Wrapped, showing your top tracks, artists, and genres from different time periods.

## Features

- **Top Tracks**: View your most listened tracks (short-term, medium-term, long-term)
- **Top Artists**: Discover your favorite artists across different time periods
- **Top Genres**: See which music genres you listen to most
- **Responsive Design**: Works on desktop and mobile devices
- **Secure Authentication**: Uses Spotify's OAuth 2.0 authorization code flow

## Prerequisites

- Node.js (version 14 or higher)
- A Spotify account
- Spotify Developer account

## Setup Instructions

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd spotify-wrapped-clone
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Set Up Spotify App

1. Go to [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
2. Click "Create an App"
3. Fill in the app details:
   - **App Name**: "Spotify Wrapped Clone" (or your preferred name)
   - **App Description**: "A Spotify Wrapped clone app"
   - **Redirect URI**: `http://127.0.0.1:3000/callback`
   - **Website**: `http://127.0.0.1:3000`
4. Click "Save"

### 4. Configure Environment Variables

Create a `.env` file in the root directory:

```bash
# Spotify API Credentials
SPOTIFY_CLIENT_ID=your_spotify_client_id_here
SPOTIFY_CLIENT_SECRET=your_spotify_client_secret_here
SPOTIFY_REDIRECT_URI=http://127.0.0.1:3000/callback
```

**Important**: Replace `your_spotify_client_id_here` and `your_spotify_client_secret_here` with your actual Spotify app credentials from the Developer Dashboard.

### 5. Start the Application

```bash
node server.js
```

The server will start on `http://127.0.0.1:3000`

### 6. Authenticate with Spotify

1. Visit `http://127.0.0.1:3000/login`
2. You'll be redirected to Spotify to authorize the app
3. After authorization, you'll be redirected back to your app
4. Enjoy your personalized music summary!

## Security Considerations

- **Environment Variables**: Never commit your `.env` file to version control
- **Client Secret**: Keep your Spotify client secret secure and private
- **HTTPS in Production**: Use HTTPS when deploying to production
- **Token Storage**: Access tokens are stored in memory (for demo purposes)

## API Endpoints

- `GET /` - Main application page
- `GET /login` - Initiate Spotify authentication
- `GET /callback` - Handle Spotify authentication callback
- `GET /logout` - Clear authentication tokens
- `GET /top/:type` - Get top tracks or artists (e.g., `/top/tracks?time_range=short_term`)
- `GET /top-genres` - Get top genres (e.g., `/top-genres?time_range=short_term`)

## Time Ranges

- `short_term`: Last 4 weeks
- `medium_term`: Last 6 months
- `long_term`: Calculated from several years of listening data

## Technologies Used

- **Backend**: Node.js, Express.js
- **Frontend**: HTML, CSS, JavaScript
- **Authentication**: Spotify OAuth 2.0
- **API**: Spotify Web API

## Troubleshooting

### Common Issues

1. **502 Errors**: These are usually temporary Spotify API issues. The app includes retry logic to handle them.

2. **Authentication Errors**: 
   - Make sure your redirect URI in Spotify Dashboard matches exactly: `http://127.0.0.1:3000/callback`
   - Ensure your `.env` file is properly configured

3. **"Invalid redirect URI"**: 
   - Spotify no longer supports `localhost` - use `127.0.0.1` instead
   - Update both your Spotify Dashboard settings and `.env` file

### Debug Endpoints

- `GET /test-auth` - Test if authentication is working
- `GET /test-spotify-api` - Test Spotify API connectivity

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is for educational purposes. Please respect Spotify's terms of service and API usage guidelines.

## Acknowledgments

- Spotify Web API for providing the music data
- Spotify Wrapped for the inspiration 
