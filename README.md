# Back to the Flux — Monorepo

Repositorio monorepo que aloja el juego **88 MPH: Flux Chase** junto con **Gamer Factory**, la suite modular de skills y scripts de Antigravity usada para construirlo y reutilizable en cualquier nuevo proyecto de videojuegos web.

## Estructura

```text
back-to-the-flux/
├── game/            # Juego 3D: 88 MPH: Flux Chase (Vite + TypeScript + Three.js)
├── gamer-factory/   # Suite modular de 6 skills GameDev + scripts PowerShell de instalación/QA/assets
└── .agent/          # Workflows locales del workspace
```

## Inicio Rápido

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
