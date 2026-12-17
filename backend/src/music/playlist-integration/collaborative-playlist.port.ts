// Port (interface) entre le domaine musique et le module de playlists collaboratives (Missions 1 et 2).
// Le module playlists l'implémente ; le module musique n'en connaît pas les tables ni le WebSocket.

export const COLLABORATIVE_PLAYLIST_PORT = Symbol('COLLABORATIVE_PLAYLIST_PORT');

export interface AppendCatalogTrackCommand
{
    playlistId: string;
    actorUserId: string;
    // Identifiant interne (music_tracks.id), jamais l'objet Deezer
    catalogTrackId: string;
    // Contrôle de concurrence optimiste : révision vue par le client
    expectedRevision: number;
    // Clé d'idempotence fournie par le client (rejouer la requête ne crée pas de doublon)
    idempotencyKey: string;
}

export interface PlaylistTrackAdded
{
    playlistId: string;
    itemId: string;
    catalogTrackId: string;
    position: number;
    revision: number;
    // true si la requête était un rejeu (même clé d'idempotence) : aucun nouvel événement
    replayed: boolean;
}

export interface CollaborativePlaylistPort
{
    // Lance ForbiddenException / NotFoundException si l'utilisateur ne peut pas éditer
    assertCanEdit(playlistId: string, userId: string): Promise<void>;
    // DOIT, dans une seule transaction : vérifier la révision (409 sinon), insérer l'item,
    // incrémenter la révision, écrire l'événement de synchronisation ; puis, APRÈS commit, diffuser via WebSocket.
    appendCatalogTrack(command: AppendCatalogTrackCommand): Promise<PlaylistTrackAdded>;
}
