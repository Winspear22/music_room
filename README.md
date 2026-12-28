# Music Room

NestJS API (PostgreSQL + Redis) and an Expo/React Native mobile app, run with Docker Compose.

## Setup
1. `cp .env.example .env` and fill in the values. All credentials live only in `.env` (gitignored). Set `JWT_ACCESS_SECRET` to 32+ random chars (`openssl rand -hex 32`). Leave the OAuth keys empty to disable social login.
2. `make up`, then `make db-migrate` and optionally `make db-seed`.
3. API: http://localhost:3000/api/v1 Â· Swagger docs: http://localhost:3000/api/docs (needs `SWAGGER_ENABLED=true`, not in production) Â· Mailpit (verification mails): http://localhost:8025 Â· Mobile (Expo web): http://localhost:8081

## Architecture
- Backend: NestJS modules `auth`, `users`, `friends`, `playlists`, `health`. TypeORM migrations in `backend/src/database/migrations`.
- Postgres and Redis are bound to 127.0.0.1; the API is the only exposed entry point. Inputs are validated by a global `ValidationPipe` (whitelist, forbid unknown fields) and routes are rate limited.
- Mobile: Expo + React Native (TypeScript), screens in `mobile/src/screens`, API client in `mobile/src/api`.

## Service: Music Playlist Editor (`/api/v1/playlists`)
| Method | Path | Who |
|---|---|---|
| POST / GET | `/playlists` | any user (list = mine + shared + public) |
| GET | `/playlists/:id` | owner, guests, or anyone if PUBLIC |
| PATCH / DELETE | `/playlists/:id` | owner (name, visibility PUBLIC/PRIVATE) |
| POST | `/playlists/:id/tracks` | owner, EDITOR |
| PATCH / DELETE | `/playlists/:id/tracks/:trackId` | owner, EDITOR (move / remove) |
| PUT | `/playlists/:id/collaborators` | owner: invite or set right EDITOR / VIEWER |
| DELETE | `/playlists/:id/collaborators/:userId` | owner, or the collaborator leaving |

- Visibility: PRIVATE playlists answer 404 to anyone who isn't the owner or a guest.
- Concurrency: every track mutation runs in one transaction holding a row lock on the playlist, so simultaneous edits are serialized and positions stay contiguous. `version` increases on each edit; clients poll `GET /playlists/:id` and compare it, so a playlist can be played while others edit it.

## Service: Music Control Delegation
| Method | Path | Who |
|---|---|---|
| POST / GET / DELETE | `/devices`, `/devices/:id` | link, list, unlink my devices |
| GET | `/delegations` | who I delegated to, who delegated to me |
| PUT | `/delegations/:friendId` | owner grants a friend control (friends only) |
| DELETE | `/delegations/:ownerId/:delegateId` | owner revokes, or delegate gives up |
| GET | `/players/:ownerId` | player state, for owner or delegate (poll `revision`) |
| POST | `/players/:ownerId/commands` | PLAY, PAUSE, NEXT, PREVIOUS, SEEK, LOAD, SET_DEVICE |

- One player session per user. A delegate can drive it and send the sound to one of their own devices (`SET_DEVICE`). Each device plays only when `activeDeviceId` is its own.
- Commands run in a transaction holding a row lock, so concurrent commands from owner and delegate are serialized. Revoking a delegation unplugs the delegate's device from the session.
- Music: Deezer search and 30 s previews are proxied by `/music/search` and `/music/deezer/:id`.

## Tests
- Unit: `make test` (Vitest, in the backend container) or `cd backend && npm test`.
- E2E (needs the stack up and migrated): `cd backend && npm run test:e2e`. `backend/test/services.e2e-spec.ts` covers playlists (rights, visibility, concurrent edits), the Deezer proxy (`E2E_OFFLINE=1` skips it) and delegation (friends only, concurrent commands, revoke).
- Mobile: `make mobile-test` or `cd mobile && npm test` (Vitest). Covers the API client (headers, errors, single shared token refresh on 401), the playlist and delegation request shapes, and formatting helpers. Native modules are stubbed, so screens themselves are not rendered.
- Load: `cd loadtest && npm i && TOKEN=<jwt> npm start -- http://localhost:3000/api/v1 100 30`. Record the numbers together with the host's CPU/RAM. Note the rate limiter returns 429 above its per-route limits; report those separately.

