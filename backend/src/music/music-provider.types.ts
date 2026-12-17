// Domaine interne "musique" : indépendant de tout fournisseur (Deezer ou autre).
// Rien ici ne doit refléter le format brut d'une API externe.

export type MusicProviderId = 'deezer';

export type SearchType = 'track' | 'artist' | 'album';

// Champ ciblé par la recherche de pistes (title = titre, artist = artiste, album = album, any = libre)
export type SearchField = 'any' | 'title' | 'artist' | 'album';

export interface PageRequest
{
    index: number;
    limit: number;
}

export interface Page<T>
{
    items: T[];
    index: number;
    limit: number;
    total: number;
    hasNext: boolean;
    hasPrevious: boolean;
}

export interface ArtistRef
{
    externalId: string;
    name: string;
}

export interface AlbumRef
{
    externalId: string;
    title: string;
    coverUrl: string | null;
}

export interface MusicTrack
{
    provider: MusicProviderId;
    externalId: string;
    title: string;
    artist: ArtistRef;
    album: AlbumRef | null;
    durationSeconds: number;
    // URL d'extrait (30 s chez Deezer), signée et expirante : ne jamais la persister durablement
    previewUrl: string | null;
    // Expiration de l'URL d'extrait (ISO 8601) si le fournisseur la publie
    previewExpiresAt: string | null;
    externalUrl: string | null;
    // null = le fournisseur ne renseigne pas l'information
    playable: boolean | null;
    explicit: boolean | null;
}

export interface MusicArtist
{
    provider: MusicProviderId;
    externalId: string;
    name: string;
    pictureUrl: string | null;
    externalUrl: string | null;
    albumCount: number | null;
    fanCount: number | null;
}

export interface MusicAlbum
{
    provider: MusicProviderId;
    externalId: string;
    title: string;
    artist: ArtistRef | null;
    coverUrl: string | null;
    externalUrl: string | null;
    releaseDate: string | null;
    trackCount: number | null;
    durationSeconds: number | null;
    explicit: boolean | null;
}

export interface MusicAlbumDetails extends MusicAlbum
{
    tracks: MusicTrack[];
}

export interface TrackSearchQuery extends PageRequest
{
    query: string;
    field: SearchField;
}

export interface EntitySearchQuery extends PageRequest
{
    query: string;
}

// Capacités publiées par un fournisseur : permet au reste de l'appli de ne jamais supposer une fonctionnalité
export interface ProviderCapability
{
    available: boolean;
    reason?: string;
}

export interface ProviderCapabilities
{
    provider: MusicProviderId;
    catalogSearch: ProviderCapability;
    trackMetadata: ProviderCapability;
    previews: ProviderCapability;
    accountLinking: ProviderCapability;
    playlistImport: ProviderCapability;
    playlistExport: ProviderCapability;
    fullPlayback: ProviderCapability;
}

export const MUSIC_PROVIDER = Symbol('MUSIC_PROVIDER');

// Contrat que tout fournisseur de catalogue doit respecter
export interface MusicProvider
{
    readonly id: MusicProviderId;
    capabilities(): ProviderCapabilities;
    isValidExternalId(id: string): boolean;
    searchTracks(query: TrackSearchQuery): Promise<Page<MusicTrack>>;
    searchArtists(query: EntitySearchQuery): Promise<Page<MusicArtist>>;
    searchAlbums(query: EntitySearchQuery): Promise<Page<MusicAlbum>>;
    getTrack(externalId: string): Promise<MusicTrack>;
    getArtist(externalId: string): Promise<MusicArtist>;
    getAlbum(externalId: string): Promise<MusicAlbumDetails>;
}
