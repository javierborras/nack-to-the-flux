# ADR-0009: Cross-Platform Player Identity, Main Menu Hub, and SOLID Score Backend

> **In one line:** Upgrade the main menu into a non-blocking player hub with Google OAuth (GIS), unique `@username` and cross-platform preset/OAuth avatars, backed by a lightweight SOLID (Ports & Adapters) HTTPS/JSON backend on Cloudflare Workers + D1 designed for Web today and direct portability to Roblox (`HttpService`) and Steam (`ISteamUserAuth`).

- **Status**: Done
- **Date**: 2026-12-26
- **Approved by**: Project Operator, 2026-12-26
- **Order**: 9 - after ADR-0008
- **Scope**: global
- **Affects**: `shared/`, `backend/`, `game/src/online/`, `game/src/ui/`, `game/src/scenes/`, `game/src/sim/`, `game/src/arcade/`, `game/src/config/lore.config.ts`

## Objective

1. Modernize the main menu (`#menu`) into a retro-industrial hub featuring instant Guest play, 1-click Google Sign-In, unique `@username` editing, avatar customization, mode cards, and global/personal leaderboards.
2. Persist authenticated player profiles and verified high scores / run telemetry for `flux_chase` and `wild_gunman`.
3. Establish a lightweight, SOLID backend whose wire protocol, identity model, avatar catalog, and score ingestion contracts work unchanged across Web, Roblox (`ServerScriptService` via `HttpService`), and Steam (`Steamworks` session tickets).

## No-goals

- Real-time multiplayer netcode, WebSockets, or matchmaking lobbies.
- Arbitrary user image file uploads (S3/R2/multipart) and NSFW image moderation pipelines in v1 (avatars use canonical cross-platform `preset:<id>` tokens plus optional verified Google profile picture URL on Web/Steam).
- Full deterministic physics replay verification on the server for Web runs in v1 (v1 enforces session auth, idempotency keys, rate limits, and `IScorePolicy` plausibility bounds; full replay anti-cheat is deferred until competitive tournaments/Steam launch).
- Implementing the Roblox `.luau` client/server or Steam C++ wrapper inside this repository (this ADR delivers the multi-platform contracts and extension seams).

## Context

`88 MPH: Flux Chase` stores `best` (`flux_chase`) and `arcadeBest` (`wild_gunman`) exclusively in browser `localStorage` (`Store` in `game/src/core/store.ts`) with no player identity, no global leaderboards, and a single-column main menu card.

Future ports to **Roblox** and **Steam** impose strict architectural constraints that rule out conventional web-only backends:

- **No cookie-dependent sessions:** Roblox `HttpService:RequestAsync` and desktop Steam clients require stateless `Authorization` headers over HTTPS REST + JSON.
- **Multiple identity providers per canonical player:** Web players sign in via Google OIDC (`id_token`), Steam players authenticate via `ISteamUserAuth/AuthenticateUserTicket`, and Roblox servers assert engine-verified `Player.UserId` via server-to-server HMAC signatures.
- **Cross-platform avatar rendering:** Roblox `ImageLabel` cannot load external HTTPS URLs (only `rbxassetid://`), requiring every player profile to carry a canonical `avatarPresetId` slug alongside any optional OAuth picture URL.
- **Roblox rate limits & Zero-GC Web loop:** Roblox caps `HttpService` at 500 requests/min per server (requiring batch score submission support), and `game/` (`ADR-0005`) forbids allocations or async I/O inside the 60 FPS update loop.

## Decision

We will introduce a **shared TypeScript contract workspace (`shared/`)**, a **lightweight Hexagonal / SOLID REST API on Cloudflare Workers + Hono + D1 (`backend/`)** mounted under `/api/v1/*`, and a **non-blocking `game/src/online/` client adapter layer + upgraded Main Menu Hub** in `game/`.

### 1. SOLID Backend Architecture (`backend/`)

- **SRP:** Separate `AuthenticatePlayerUseCase`, `UpdatePlayerProfileUseCase`, `CheckUsernameUseCase`, `SubmitScoreUseCase`, `SubmitBatchScoresUseCase`, and `GetLeaderboardUseCase`.
- **OCP:**
  - `IIdentityVerifier` strategy port (`verify(credential): Promise<VerifiedExternalIdentity>`). Ship `GoogleOidcVerifier` (stateless RS256 JWT verification via WebCrypto against cached Google JWKS) in v1, plus `SteamTicketVerifier` and `RobloxHmacVerifier` adapters without modifying `players` or score use cases.
  - `IScorePolicy` registry keyed by `GameModeId` (`flux_chase`, `wild_gunman`) validating duration floors, score ceilings, and rate caps without modifying `SubmitScoreUseCase`.
- **LSP & DIP:** Use cases depend exclusively on `IPlayerRepository`, `IScoreRepository`, `IIdentityVerifier`, `IServerBatchVerifier`, and `ITokenSigner` interfaces. Cloudflare D1 (`D1PlayerRepository`, `D1ScoreRepository`), Node `node:sqlite` (`NodeSqliteD1Adapter`), and WebCrypto JWT (`JwtTokenSigner`) live strictly in `backend/src/infrastructure/`.
- **ISP:** Narrow client ports (`IAuthClientPort`, `IProfileClientPort`, `IScoreClientPort`) so gameplay scenes emit `run:finished` on `eventBus` with zero coupling to OAuth or HTTP.

### 2. Data Model (D1 / SQLite Portable SQL)

- `players`: `id` (TEXT UUID PK), `username` (TEXT, 3..20 `[A-Za-z0-9_]`), `username_norm` (TEXT `UNIQUE` lowercase), `avatar_kind` (`'preset' | 'oauth'`), `avatar_preset_id` (TEXT, non-null fallback for Roblox), `avatar_url` (TEXT nullable, restricted to `*.googleusercontent.com`), `needs_profile_setup` (INTEGER), `created_at`, `updated_at`.
- `player_identities`: `provider` (`'google' | 'steam' | 'roblox'`), `provider_subject` (TEXT), `player_id` (FK), `email` (nullable), `created_at`, PK `(provider, provider_subject)`.
- `score_runs`: `id` (TEXT UUID PK), `client_run_id` (TEXT `UNIQUE` idempotency key), `player_id` (FK), `game_mode` (`'flux_chase' | 'wild_gunman'`), `score` (INTEGER), `duration_ms` (INTEGER), `platform` (`'web' | 'roblox' | 'steam'`), `meta_json` (TEXT), `created_at`.
- `player_high_scores`: PK `(player_id, game_mode)`, `best_score` (INTEGER), `best_run_id` (FK), `platform`, `meta_json`, `achieved_at` — indexed by `(game_mode, best_score DESC, achieved_at ASC)` for fast Top-N leaderboard reads.

### 3. REST API Contract (`/api/v1`)

- `GET /api/v1/health` — Service readiness check.
- `POST /api/v1/auth/google` — Validates Google `id_token`, upserts `player_identities` + `players` (auto-seeding a unique username on first sign-in), returns canonical `Bearer` session JWT + `PlayerProfileDto`.
- `POST /api/v1/auth/steam` — Validates Steamworks session ticket via `ISteamUserAuth/AuthenticateUserTicket/v1/` (returns `503 PROVIDER_NOT_CONFIGURED` if Steam secrets are unset).
- `POST /api/v1/auth/dev` — Local development only (`allowDevLogin === true` in `devServer.ts`; never mounted on Cloudflare Worker).
- `GET /api/v1/me` & `PATCH /api/v1/me` — Reads or updates `{ username, avatarKind, avatarPresetId }` with atomic `UNIQUE(username_norm)` conflict handling (`409 USERNAME_TAKEN`).
- `GET /api/v1/profiles/check-username?u=<candidate>` — Debounced availability + format/reserved-word validation.
- `POST /api/v1/scores` & `POST /api/v1/scores/batch` — Validates `IScorePolicy` + `clientRunId` idempotency; `batch` accepts HMAC-SHA256 server-signed arrays for future Roblox `ServerScriptService` flushes.
- `GET /api/v1/leaderboards/:mode?limit=15` — Returns Top-N entries plus caller's `viewerEntry` rank when authenticated.

### 4. Main Menu Hub & Game Integration (`game/`)

- Redesign `#menu` into a responsive two-column / mobile-tabbed Command Hub (`Play Modes` + `Global Ranking`) with a top `Pilot Bar` (Google Sign-In / Guest status / Profile Editor modal with 12 procedural SVG retro-industrial avatars + Google photo toggle + live `@username` check).
- Guard `TitleScene.onKeyDown` and `GameOverScene.onKeyDown` when `inField === true` or when `#profileModal` is open; enable `user-select: text` on form inputs.
- Emit `run:finished` from `endGame()` (`gameCycle.ts`) and `finishSeries()` (`wildGunmanSim.ts`) so `onlineController.ts` submits scores asynchronously outside the render loop and offers 1-click "Sign in with Google to save this record" for Guests on Game Over.
- Keep 100% of new UI strings in `LORE_CONFIG.onlineHub` (`ADR-0002`).

| Rejected alternative | Why not |
| --- | --- |
| Cookie-only OAuth sessions | Incompatible with Roblox `HttpService` and awkward for native Steam clients; complicates local Vite dev vs API origin. |
| Storing Google `sub` directly as PK of `players` | Violates OCP/DIP for multi-platform porting: prevents Steam-first or Roblox-first players and blocks linking multiple providers to one profile. |
| Arbitrary user avatar file uploads (R2/S3) | Adds storage cost, XSS/SSRF/NSFW moderation risk, and fails inside Roblox where external image URLs are blocked by engine policy. |
| Nakama / Firebase SDK in `game/` | Overweight infra or proprietary SDK coupling that bloats the Vite bundle (`ADR-0001`) and weakens server-batch portability for Roblox. |

## Consequences

### Upsides

- Players can start playing immediately as Guests or create an account in 1 click with Google OAuth, customize a unique `@username` and avatar, and compete on global leaderboards across both `flux_chase` and `wild_gunman`.
- Zero vendor lock-in in domain logic and zero impact on 60 FPS gameplay frame pacing (`ADR-0005`).
- Roblox and Steam ports call the exact same `/api/v1/*` JSON endpoints via existing `RobloxHmacVerifier` and `SteamTicketVerifier` seams.

### Downsides / tradeoffs

- Requires configuring a Google Cloud OAuth 2.0 Web Client ID (`VITE_GOOGLE_CLIENT_ID` / Worker `GOOGLE_CLIENT_IDS`), `JWT_SECRET`, and provisioning one Cloudflare D1 database for production.
- Web client score submissions remain vulnerable to determined memory tampering until deterministic replay verification is warranted.

### Accepted debt

- Client-side score trust on Web (mitigated by `IScorePolicy` plausibility bounds, rate limiting, and authenticated player attribution).

### Consumer surfaces

- `shared/` zero-dependency contracts (`avatars.ts`, `contracts.ts`, `validation.ts`, `scorePolicy.ts`).
- `backend/` Cloudflare Worker + D1 schema migration (`0001_init.sql`) + local Node dev server.
- `game/` web frontend (`index.html`, `src/styles/main.css`, `src/config/lore.config.ts`, `src/ui/*`, `src/online/*`, `src/scenes/TitleScene.ts`, `src/scenes/GameOverScene.ts`, `src/sim/gameCycle.ts`, `src/arcade/wildGunmanSim.ts`, `src/core/telemetry.ts`).

## Phases

- [x] **Phase 1 — ADR & Shared Contracts (`shared/`)**: Record approved ADR, define zero-dependency TypeScript DTOs, username/avatar validators, 12 canonical `AvatarPresetId` definitions, and `IScorePolicy` rules shared by client and backend.
- [x] **Phase 2 — SOLID Lightweight Backend (`backend/`)**: Implement domain ports, use cases, `GoogleOidcVerifier`, `SteamTicketVerifier`, `RobloxHmacVerifier`, `JwtTokenSigner`, `D1PlayerRepository`, `D1ScoreRepository`, `NodeSqliteD1Adapter`, SQL migration `0001_init.sql`, Hono HTTP routes, and automated `node:test` suite.
- [x] **Phase 3 — Game Online Adapters & Score Sync (`game/src/online/`)**: Implement `IGameBackendPort` (`HttpGameBackendAdapter` + offline-safe `LocalFallbackAdapter`), Google GIS loader, session persistence in `Store`, and `eventBus` `run:finished` hooks in `gameCycle.ts` and `wildGunmanSim.ts`.
- [x] **Phase 4 — Main Menu Hub, Profile Editor & Leaderboards UI (`game/src/ui/`)**: Upgrade `#menu` and `main.css` into the two-pane responsive hub, add the 12 SVG preset avatars + Google photo selector, debounced `@username` editor, `inField` keyboard guards in `TitleScene`/`GameOverScene`, and `LORE_CONFIG.onlineHub` strings.
- [x] **Phase 5 — Build, Static Audits & Closeout**: Run backend typecheck, tests, Wrangler dry-run bundle, `game/` production build, `audit-game.ps1` zero-regression check, lore-leak check, and close `ADR-0009`.

## Exit criteria

- Backend unit test suite passes (`auth`, `unique username` case-insensitive collision `409`, `avatar update`, `idempotent score upsert`, `batch scores`, `plausibility rejection`, `leaderboard Top-N + viewerEntry`, `Steam ticket verifier`).
- `cd backend && npm run typecheck` and Wrangler dry-run bundle succeed.
- `cd game && npm run build` succeeds with `0` TypeScript errors and `audit-game.ps1` introduces `0` new hot-loop issues.
- Zero hardcoded user-facing strings outside `game/src/config/lore.config.ts`.
- Main menu supports Guest play, Google OAuth sign-in, unique `@username` + avatar changes, and live leaderboard rendering for both `flux_chase` and `wild_gunman` with graceful offline fallback.

## Result

Implemented `ADR-0009` across `shared/`, `backend/`, and `game/` on 2026-12-26:
- Shared zero-dependency contracts (`shared/src/`): 12 cross-platform `AvatarPresetId`s, REST DTOs, username/Google-avatar validators, and OCP `IScorePolicy` bounds.
- Backend (`backend/`): SOLID Ports & Adapters API on Hono + Cloudflare D1 (`0001_init.sql`) with WebCrypto `GoogleOidcVerifier`, `SteamTicketVerifier`, `RobloxHmacVerifier`, `JwtTokenSigner`, and local `node:sqlite` dev server (`devServer.ts`).
- Frontend (`game/`): Main Menu Command Hub (`#menu`), Pilot Profile Editor modal (`#profileModal`), 12 procedural SVG avatars (`avatarSvg.ts`), Google GIS lazy loader, offline-safe fallback adapter, `eventBus` `run:finished` hooks, `inField`/modal keyboard guards, and all copy centralized in `LORE_CONFIG.onlineHub`.
- Evidence: `backend` `tsc --noEmit` exit `0`, `node --test` `3/3` passed, `wrangler deploy --dry-run` `112.33 KiB` (`28.18 KiB` gzip), `game` `npm run build` exit `0` (`dist/` built in `2.51s`), `audit-game.ps1` on `game/src/online` `ok:true` (`0` high, `0` medium), full `game/src` `highIssues:214` / `mediumIssues:2` (zero regressions), zero lore leaks in new modules.
- Note: Live Cloudflare D1 (`flux-chase-db`, `24c6c2b1-8f24-455c-b00a-231800f0eaba`, region `ENAM`) and Worker (`flux-chase-api`, route `volveralfuturo.javierborras.ar/api/*`, version `288567ad-49a8-494d-bb9f-d90c75e810f6`) are deployed with `0001_init.sql`, `JWT_SECRET`, `ROBLOX_SERVER_HMAC_SECRET`, and `GOOGLE_CLIENT_IDS`. Static `game/dist/` is built with `game/.env.local` (gitignored) ready to publish via elevated `game/scripts/deploy-iis-le.ps1`. Interactive browser verification awaits explicit user confirmation.
