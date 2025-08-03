document.getElementById('login-button').addEventListener('click', () => {
    window.location.href = '/login';
});

document.getElementById('logout-button').addEventListener('click', () => {
    window.location.href = '/logout';
});

document.querySelectorAll('.time-frame').forEach(button => {
    button.addEventListener('click', async (event) => {
        const timeRange = event.target.getAttribute('data-time-range');
        await loadData(timeRange);
    });
});

async function fetchData(endpoint) {
    const response = await fetch(endpoint);
    return await response.json();
}

function displayData(items, elementId, type) {
    const list = document.getElementById(elementId);
    list.innerHTML = '';
    items.forEach(item => {
        const li = document.createElement('li');
        let content = '';
        if (type === 'tracks') {
            content = `
                <img src="${item.album.images[0].url}" alt="${item.name}">
                <div class="track-info">
                    <div class="track-name">${item.name}</div>
                    <div class="artist-name">${item.artists.map(artist => artist.name).join(', ')}</div>
                </div>
            `;
        } else if (type === 'artists') {
            content = `
                <img src="${item.images[0].url}" alt="${item.name}">
                <div class="track-info">
                    <div class="track-name">${item.name}</div>
                </div>
            `;
        } else if (type === 'genres') {
            content = `${item.name}`;
        }
        li.innerHTML = content;
        list.appendChild(li);
    });
}

async function loadData(timeRange = 'short_term') {
    try {
        const topTracks = await fetchData(`/top/tracks?time_range=${timeRange}`);
        const topArtists = await fetchData(`/top/artists?time_range=${timeRange}`);
        const topGenres = await fetchData(`/top-genres?time_range=${timeRange}`);

        displayData(topTracks, 'top-tracks', 'tracks');
        displayData(topArtists, 'top-artists', 'artists');
        displayData(topGenres, 'top-genres', 'genres');

        document.getElementById('content').style.display = 'flex';
        document.getElementById('login-button').style.display = 'none';
        document.getElementById('logout-button').style.display = 'inline-block';
    } catch (error) {
        console.error('Error loading data:', error);
    }
}

// Call loadData if the user is already authenticated
if (window.location.pathname !== '/login') {
    loadData();
}