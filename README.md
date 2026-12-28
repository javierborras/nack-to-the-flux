# Back to the Flux — Monorepo

Repositorio monorepo que aloja el juego **88 MPH: Flux Chase** junto con **Gamer Factory**, la suite modular de skills y scripts de Antigravity usada para construirlo y reutilizable en cualquier nuevo proyecto de videojuegos web.

## Estructura

```text
back-to-the-flux/
├── game/            # Juego 3D: 88 MPH: Flux Chase (Vite + TypeScript + Three.js)
├── shared/          # Contratos TypeScript compartidos (DTOs, avatares, validación, IScorePolicy)
├── backend/         # API REST SOLID en Cloudflare Workers + Hono + D1 (portable a Web/Roblox/Steam)
├── gamer-factory/   # Suite modular de 6 skills GameDev + scripts PowerShell de instalación/QA/assets
└── .agent/          # Workflows locales del workspace
```

## Inicio Rápido

### Ejecutar el backend local (opcional, sin cuenta Cloudflare)
```powershell
cd backend
npm install
npm run dev:node # API SQLite local en http://127.0.0.1:8787
npm test         # Suite de tests automatizados (Node test runner + node:sqlite)
```

### Ejecutar o compilar el juego (`game/`)
```powershell
cd game
npm install
npm run dev      # Servidor de desarrollo Vite
npm run build    # Typecheck + build de producción en game/dist/
```
Más detalles en [game/README.md](game/README.md).

### Instalar o actualizar los 6 skills GameDev globalmente (`gamer-factory/`)
```powershell
powershell -ExecutionPolicy Bypass -File .\gamer-factory\scripts\install-skills.ps1 -Verify
```
Más detalles en [gamer-factory/README.md](gamer-factory/README.md).
