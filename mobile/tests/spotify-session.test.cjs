const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, '../src/spotify/session.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const exportsObject = {};
const context = {
    exports: exportsObject,
    require(name) {
        if (name === 'react-native') return { Platform: { OS: 'web' } };
        if (['expo-crypto', 'expo-web-browser', '../api/oauth'].includes(name)) return {};
        throw new Error(`Unexpected dependency ${name}`);
    },
    URL, URLSearchParams,
    fetch: (...args) => global.fetch(...args),
};
vm.runInNewContext(compiled, context);
const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; });

test('search returns normalized Spotify tracks and encodes the query', async () => {
    let requested;
    global.fetch = async (url) => {
        requested = url;
        return { ok: true, json: async () => ({ tracks: { items: [{ id: 'abc123', name: 'Song', artists: [{ name: 'Artist' }] }, null] } }) };
    };
    const tracks = await exportsObject.searchSpotifyTracks('token', 'artist & song');
    assert.equal(new URL(requested).searchParams.get('q'), 'artist & song');
    assert.equal(tracks.length, 1);
    assert.equal(tracks[0].artist, 'Artist');
});

test('adding a track submits its Spotify URI to the selected playlist', async () => {
    let request;
    global.fetch = async (url, init) => { request = { url, init }; return { ok: true, json: async () => ({ snapshot_id: '1' }) }; };
    await exportsObject.addSpotifyTrack('token', 'playlist1', 'track2');
    assert.equal(request.url, 'https://api.spotify.com/v1/playlists/playlist1/items');
    assert.deepEqual(JSON.parse(request.init.body), { uris: ['spotify:track:track2'] });
    assert.equal(request.init.headers.Authorization, 'Bearer token');
});

test('Spotify rejects invalid identifiers before a request and reports access denial', async () => {
    let calls = 0;
    global.fetch = async () => { calls++; return { ok: false, status: 403 }; };
    await assert.rejects(exportsObject.addSpotifyTrack('token', '../playlist', 'track'), /invalide/);
    assert.equal(calls, 0);
    await assert.rejects(exportsObject.addSpotifyTrack('token', 'playlist', 'track'), /Spotify refuse/);
});

test('playlist reads current and legacy item shapes', async () => {
    global.fetch = async () => ({ ok: true, json: async () => ({ items: [
        { item: { id: 'one', name: 'One', artists: [] } },
        { track: { id: 'two', name: 'Two', artists: [{ name: 'Artist' }] } },
        { item: null },
    ] }) });
    const tracks = await exportsObject.getSpotifyPlaylistTracks('token', 'playlist');
    assert.equal(tracks.length, 2);
    assert.equal(tracks[1].name, 'Two');
});

test('playback accepts a 204 response and sends the playlist context to the requested device', async () => {
    let request;
    global.fetch = async (url, init) => { request = { url, init }; return { ok: true, status: 204 }; };
    const body = { context_uri: 'spotify:playlist:playlist1', offset: { uri: 'spotify:track:track2' } };
    await exportsObject.controlSpotifyPlayback('token', 'play?device_id=device1', 'PUT', body);
    assert.equal(request.url, 'https://api.spotify.com/v1/me/player/play?device_id=device1');
    assert.deepEqual(JSON.parse(request.init.body), body);
});

test('playback reports when no Spotify Connect device is active', async () => {
    global.fetch = async () => ({ ok: false, status: 404 });
    await assert.rejects(exportsObject.controlSpotifyPlayback('token', 'play', 'PUT'), /Aucun lecteur Spotify actif/);
});

test('Spotify session changes notify the persistent player and can be unsubscribed', () => {
    let changes = 0;
    const unsubscribe = exportsObject.subscribeSpotifyToken(() => { changes++; });
    exportsObject.setActiveSpotifyToken('token');
    exportsObject.setActiveSpotifyToken('token');
    assert.equal(exportsObject.getActiveSpotifyToken(), 'token');
    assert.equal(changes, 1);
    unsubscribe();
    exportsObject.setActiveSpotifyToken(null);
    assert.equal(changes, 1);
});
