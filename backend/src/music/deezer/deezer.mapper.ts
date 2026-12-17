// Validation + normalisation des réponses Deezer vers le domaine interne.
// Toute donnée externe est considérée comme non fiable : types vérifiés, longueurs bornées, URLs filtrées.

import { MusicProviderError } from '../music-provider.errors.js';
import {
    type AlbumRef,
    type ArtistRef,
    type MusicAlbum,
    type MusicAlbumDetails,
    type MusicArtist,
    type MusicTrack,
    type Page,
    type PageRequest,
} from '../music-provider.types.js';
import { DEEZER_ALLOWED_MEDIA_HOSTS } from './deezer.constants.js';

type Raw = Record<string, unknown>;

const MAX_TEXT = 300;

function invalid(what: string): never
{
    throw new MusicProviderError('deezer', 'invalid_response', `Invalid Deezer ${what}`);
}

function isObject(value: unknown): value is Raw
{
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireObject(value: unknown, what: string): Raw
{
    if (!isObject(value))
        invalid(what);
    return value;
}

function requireId(value: unknown, what: string): string
{
    if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0)
        return String(value);
    if (typeof value === 'string' && /^[1-9]\d{0,19}$/.test(value))
        return value;
    return invalid(`${what} id`);
}

function requireText(value: unknown, what: string): string
{
    if (typeof value !== 'string')
        return invalid(what);
    const trimmed = value.trim();
    if (!trimmed)
        return invalid(what);
    return trimmed.slice(0, MAX_TEXT);
}

function optionalText(value: unknown): string | null
{
    if (typeof value !== 'string' || !value.trim())
        return null;
    return value.trim().slice(0, MAX_TEXT);
}

function optionalCount(value: unknown): number | null
{
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;
}

function optionalBool(value: unknown): boolean | null
{
    return typeof value === 'boolean' ? value : null;
}

// N'accepte que des URLs https vers des hôtes Deezer connus (sinon null)
export function safeDeezerUrl(value: unknown): string | null
{
    if (typeof value !== 'string' || value.length === 0 || value.length > 2048)
        return null;
    let url: URL;
    try
    {
        url = new URL(value);
    }
    catch
    {
        return null;
    }
    if (url.protocol !== 'https:' || url.username || url.password || url.port)
        return null;
    if (!DEEZER_ALLOWED_MEDIA_HOSTS.some((re) => re.test(url.hostname)))
        return null;
    return url.toString();
}

// Les extraits Deezer sont signés (paramètre hdnea=exp=<epoch>~...) et expirent ~15 min après émission
export function previewExpiry(previewUrl: string | null): string | null
{
    if (!previewUrl)
        return null;
    const match = /[?&]hdnea=exp=(\d{9,11})(?:~|&|$)/.exec(previewUrl);
    return match ? new Date(Number(match[1]) * 1000).toISOString() : null;
}

function pickCover(raw: Raw, prefix: 'cover' | 'picture'): string | null
{
    return safeDeezerUrl(raw[`${prefix}_big`])
        ?? safeDeezerUrl(raw[`${prefix}_xl`])
        ?? safeDeezerUrl(raw[`${prefix}_medium`])
        ?? safeDeezerUrl(raw[prefix]);
}

function mapArtistRef(value: unknown): ArtistRef
{
    const raw = requireObject(value, 'artist');
    return { externalId: requireId(raw.id, 'artist'), name: requireText(raw.name, 'artist name') };
}

function mapAlbumRef(value: unknown): AlbumRef | null
{
    if (!isObject(value))
        return null;
    return {
        externalId: requireId(value.id, 'album'),
        title: requireText(value.title, 'album title'),
        coverUrl: pickCover(value, 'cover'),
    };
}

export function mapTrack(value: unknown, fallbackAlbum: AlbumRef | null = null): MusicTrack
{
    const raw = requireObject(value, 'track');
    if (raw.type !== undefined && raw.type !== 'track')
        invalid('track type');
    const duration = raw.duration;
    if (typeof duration !== 'number' || !Number.isFinite(duration) || duration < 0)
        invalid('track duration');
    const preview = safeDeezerUrl(raw.preview);
    return {
        provider: 'deezer',
        externalId: requireId(raw.id, 'track'),
        title: requireText(raw.title, 'track title'),
        artist: mapArtistRef(raw.artist),
        album: mapAlbumRef(raw.album) ?? fallbackAlbum,
        durationSeconds: Math.floor(duration),
        previewUrl: preview,
        previewExpiresAt: previewExpiry(preview),
        externalUrl: safeDeezerUrl(raw.link),
        playable: optionalBool(raw.readable),
        explicit: optionalBool(raw.explicit_lyrics),
    };
}

export function mapArtist(value: unknown): MusicArtist
{
    const raw = requireObject(value, 'artist');
    return {
        provider: 'deezer',
        externalId: requireId(raw.id, 'artist'),
        name: requireText(raw.name, 'artist name'),
        pictureUrl: pickCover(raw, 'picture'),
        externalUrl: safeDeezerUrl(raw.link),
        albumCount: optionalCount(raw.nb_album),
        fanCount: optionalCount(raw.nb_fan),
    };
}

export function mapAlbum(value: unknown): MusicAlbum
{
    const raw = requireObject(value, 'album');
    const releaseDate = optionalText(raw.release_date);
    return {
        provider: 'deezer',
        externalId: requireId(raw.id, 'album'),
        title: requireText(raw.title, 'album title'),
        artist: isObject(raw.artist) ? mapArtistRef(raw.artist) : null,
        coverUrl: pickCover(raw, 'cover'),
        externalUrl: safeDeezerUrl(raw.link),
        releaseDate: releaseDate && /^\d{4}-\d{2}-\d{2}$/.test(releaseDate) ? releaseDate : null,
        trackCount: optionalCount(raw.nb_tracks),
        durationSeconds: optionalCount(raw.duration),
        explicit: optionalBool(raw.explicit_lyrics),
    };
}

export function mapAlbumDetails(value: unknown): MusicAlbumDetails
{
    const album = mapAlbum(value);
    const raw = requireObject(value, 'album');
    const ref: AlbumRef = { externalId: album.externalId, title: album.title, coverUrl: album.coverUrl };
    const tracksBlock = isObject(raw.tracks) ? raw.tracks : { data: [] };
    const data = Array.isArray(tracksBlock.data) ? tracksBlock.data : invalid('album tracks');
    return { ...album, tracks: data.map((t) => mapTrack(t, ref)) };
}

// Enveloppe de liste Deezer : { data: [...], total, next?, prev? }
export function mapPage<T>(value: unknown, request: PageRequest, mapItem: (item: unknown) => T): Page<T>
{
    const raw = requireObject(value, 'search response');
    if (!Array.isArray(raw.data))
        invalid('search data');
    const items = raw.data.map(mapItem);
    const total = optionalCount(raw.total) ?? request.index + items.length;
    return {
        items,
        index: request.index,
        limit: request.limit,
        total,
        hasNext: typeof raw.next === 'string' || request.index + items.length < total,
        hasPrevious: request.index > 0,
    };
}
