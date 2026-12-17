# Module Music (Mission 3 : intégration Deezer)

## Ce qui est vérifié (16/12/2026)

| Capacité Deezer | État | Preuve |
|---|---|---|
| Recherche catalogue (pistes, artistes, albums), sans authentification | Disponible | Appels réels à `api.deezer.com` le 16/12/2026 (`/search/track`, `/search/artist`, `/search/album`) |
| Recherche avancée `artist:"…"`, `track:"…"`, `album:"…"` | Disponible | Appel réel `artist:"daft punk" track:"one more time"` → total 8 |
| Pagination `index` / `limit`, enveloppe `{ data, total, next, prev }` | Disponible | Réponses réelles |
| Métadonnées `/track/:id`, `/album/:id`, `/artist/:id` | Disponible | Réponses réelles |
| Extraits audio 30 s (`preview`) | Disponible, URLs signées qui expirent ~15 min (`hdnea=exp=…`) | Réponses réelles |
| Erreurs en HTTP 200 `{ error: { type, message, code } }` (800 = introuvable, 500 = paramètre vide, 4 = quota) | Confirmé | Réponses réelles |
| Création d'application (App ID / Secret) | **Bloquée** | Portail `developers.deezer.com/myapps` : « We're not accepting new application creation at this time ». Staff Deezer (communauté, 09/06/2026) : création suspendue « indefinitely » |
| OAuth / connexion de compte, import / export / création / mise à jour de playlists Deezer | **Bloqué** (nécessite App ID + Secret) | Conséquence du point précédent |
| Lecture intégrale autorisée | **Indisponible** | FAQ Deezer : l'API ne fournit pas de fichiers audio ; SDK natif déprécié ; SDK JS signalé non supporté par Deezer |

Restrictions appliquées (guidelines Deezer) : aucun stockage d'audio ; aucune image stockée (on garde seulement l'URL) ; URLs d'extrait jamais persistées ; usage commercial impossible sans accord.

## Architecture

```
music/
  music-provider.types.ts      contrat MusicProvider + modèle interne (aucun format Deezer)
  music-provider.errors.ts     erreurs fournisseur normalisées
  music.service.ts             façade : cache Redis + traduction d'erreurs en HTTP
  music-cache.service.ts       cache JSON Redis tolérant aux pannes
  music.controller.ts          GET /music/*
  deezer/                      seule implémentation dépendante de Deezer
    deezer-http.client.ts      allowlist de chemins, timeout, retries bornés, quota sortant
    deezer.mapper.ts           validation + normalisation des réponses
    deezer.provider.ts         implémentation MusicProvider
  entities/music-track.entity.ts + migration CreateMusicTracks   catalogue interne
  catalog/track-catalog.service.ts   identifiant externe -> ligne music_tracks (upsert idempotent)
  playlist-integration/        port à implémenter par le module playlists (Missions 1 et 2)
  playback/playback-queue.ts   fondation radio (séquentiel, shuffle, repeat, suivant/précédent, file dynamique)
```

Trois systèmes indépendants : édition collaborative (module playlists, via le port), lecture individuelle (`PlaybackQueue`, pure), écoute synchronisée (non implémentée).

## API (préfixe `/api/v1`, JWT obligatoire)

| Méthode | Route | Limite | Description |
|---|---|---|---|
| GET | `/music/capabilities` | 60/min | Capacités réellement disponibles et raisons des blocages |
| GET | `/music/search?q=&type=track\|artist\|album&field=any\|title\|artist\|album&index=0&limit=20` | 30/min | Recherche paginée (`limit` ≤ 50, `index` ≤ 1000, `q` 1–100 caractères) |
| GET | `/music/tracks/:id` | 120/min | Métadonnées normalisées |
| GET | `/music/tracks/:id/preview` | 60/min | `{ available, previewUrl, maxDurationSeconds: 30, expiresAt }`, jamais mis en cache, aucun audio relayé |
| GET | `/music/artists/:id` | 120/min | Artiste |
| GET | `/music/albums/:id` | 120/min | Album + pistes |

Réponse de recherche : `{ type, items, index, limit, total, hasNext, hasPrevious }`.
Piste : `{ provider, externalId, title, artist{externalId,name}, album{externalId,title,coverUrl}|null, durationSeconds, previewUrl, previewExpiresAt, externalUrl, playable, explicit }`.

Erreurs : 400 entrée ou identifiant invalide, 401 sans JWT, 404 introuvable chez Deezer, 429 limite Music Room dépassée (`Retry-After`), 502 réponse Deezer invalide, 503 Deezer indisponible ou quota sortant atteint, 504 délai dépassé.

## Sécurité

- Un seul hôte sortant : `https://api.deezer.com`, chemins sur liste blanche (`/search/{track,artist,album}`, `/{track,artist,album}/<entier>`), redirections refusées (anti-SSRF).
- Identifiants validés (`^[1-9]\d{0,19}$`) avant tout appel ; saisie utilisateur passée uniquement en paramètre de requête.
- URLs renvoyées filtrées : https et hôtes `deezer.com` / `*.dzcdn.net` uniquement.
- Aucune clé Deezer nécessaire, donc aucun secret à stocker ni à journaliser.

## Brancher les playlists collaboratives (Mission 4 ou Missions 1-2)

1. Le module playlists implémente `CollaborativePlaylistPort` (`playlist-integration/collaborative-playlist.port.ts`) :
   `assertCanEdit` puis `appendCatalogTrack` qui, dans **une transaction** (`SELECT … FOR UPDATE` sur la playlist), vérifie `expectedRevision` (409 sinon), applique l'idempotence (`(userId, idempotencyKey)` unique), insère l'item avec une FK vers `music_tracks.id`, incrémente la révision, écrit l'événement de synchro (outbox), puis **après commit** diffuse via la gateway WebSocket.
2. Il importe `MusicModule`, fournit `{ provide: COLLABORATIVE_PLAYLIST_PORT, useClass: … }` et `AddProviderTrackService`.
3. Il expose par exemple `POST /playlists/:id/tracks` avec `{ provider: 'deezer', externalTrackId, expectedRevision }` et un en-tête `Idempotency-Key`, et appelle `AddProviderTrackService.execute()`.
4. Les playlists ne lisent que `music_tracks` : elles restent utilisables pendant une panne Deezer (seuls la recherche et les nouveaux ajouts échouent, en 503).

## Tests

- `npm test` : tests unitaires (fournisseur **simulé**), plus un test de contrat qui rejoue des réponses **réelles** enregistrées le 16/12/2026 (`__fixtures__/deezer.live-snapshot.json`).
- `npm run test:e2e` : application complète sur Postgres + Redis réels, Deezer simulé (ignoré si `POSTGRES_HOST` est absent).
- `DEEZER_LIVE_TESTS=1 npm run test:e2e` : appels réseau **réels** à Deezer (désactivé par défaut).
