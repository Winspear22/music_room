// Réponses Deezer simulées (forme de l'API publique api.deezer.com). Tests MOCKÉS, pas d'appel réseau.

export const rawTrack = {
    id: 3135556,
    readable: true,
    title: 'Harder, Better, Faster, Stronger',
    title_short: 'Harder, Better, Faster, Stronger',
    link: 'https://www.deezer.com/track/3135556',
    duration: 224,
    explicit_lyrics: false,
    preview: 'https://cdnt-preview.dzcdn.net/api/1/1/a/b/c/0/abc.mp3?hdnea=exp=1797400000~acl=/api/1/1/a/b/c/0/abc.mp3*~data=user_id=0,application_id=42~hmac=x',
    artist: { id: 27, name: 'Daft Punk', link: 'https://www.deezer.com/artist/27', type: 'artist' },
    album: {
        id: 302127,
        title: 'Discovery',
        cover: 'https://api.deezer.com/album/302127/image',
        cover_big: 'https://cdn-images.dzcdn.net/images/cover/2e018122cb56986277102d2041a592c8/500x500-000000-80-0-0.jpg',
        type: 'album',
    },
    type: 'track',
};

export const rawArtist = {
    id: 27,
    name: 'Daft Punk',
    link: 'https://www.deezer.com/artist/27',
    picture_big: 'https://cdn-images.dzcdn.net/images/artist/f2bc007e9133c946ac3c3907ddc5d2ea/500x500-000000-80-0-0.jpg',
    nb_album: 36,
    nb_fan: 4000000,
    type: 'artist',
};

export const rawAlbum = {
    id: 302127,
    title: 'Discovery',
    link: 'https://www.deezer.com/album/302127',
    cover_big: 'https://cdn-images.dzcdn.net/images/cover/2e018122cb56986277102d2041a592c8/500x500-000000-80-0-0.jpg',
    release_date: '2001-03-07',
    nb_tracks: 14,
    duration: 3660,
    explicit_lyrics: false,
    artist: { id: 27, name: 'Daft Punk' },
    tracks: { data: [{ ...rawTrack, album: undefined }] },
    type: 'album',
};

export function searchPage<T>(data: T[], total: number, next = true)
{
    return { data, total, ...(next ? { next: 'https://api.deezer.com/search?q=x&index=25' } : {}) };
}

export function jsonResponse(body: unknown, status = 200): Response
{
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
