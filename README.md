# Carioca

Juego de cartas **Carioca** (modos **Clásico** y **Turbo**) diseñado para jugar en solitario contra bots y en **multijugador local por Wi-Fi o Bluetooth** entre amigos.

Construido con enfoque **Web-First, Kotlin-Ready**:
1. **Etapa 1 (Web):** Prototipo completo y jugable en navegador móvil vertical (`React + Vite + TypeScript`) con servidor LAN local por Wi-Fi y assets vectoriales diseñados en **Figma**.
2. **Etapa 2 (Android Nativo):** App nativa en **Kotlin + Jetpack Compose** que porta 1-a-1 el motor puro (`packages/game-engine` → `:core:engine`), valida los mismos *Golden Tests* JSON en JUnit 5, agrega multijugador local por **Bluetooth / Wi-Fi Direct (`Nearby Connections`) + Wi-Fi LAN (`Ktor + NSD`)**, y compila/firma los APKs vía **GitHub Actions** (con el mismo estándar de firma de `IdleEcosystem`).

## Estructura del Repositorio

```text
Carioca/
├── docs/                  # SPEC.md, ARCHITECTURE.md, design-tokens.json, FIGMA_WORKFLOW.md
├── assets/figma-exports/  # SVGs limpios (pintas, comodín, reversos, 9 iconos Turbo)
├── tools/figma-plugin/    # Plugin de Figma para generar/sincronizar la librería editable
├── packages/
│   ├── game-engine/       # Motor puro TS (cero dependencias externas, portable 1:1 a Kotlin)
│   └── protocol/          # Esquemas JSON v1 y abstracción LocalGameTransport
├── apps/
│   ├── web/               # Cliente Web mobile-first (390x844 vertical)
│   └── lan-host/          # Host local Wi-Fi (Node + WebSocket + QR)
└── .github/workflows/     # CI Web + workflows Android (build-check, preview, release firmado)
```

## Comandos Rápidos

```bash
pnpm install
pnpm check       # Typecheck + ESLint + Tests + Build de todo el monorepo
pnpm dev:web     # Levanta la app web en modo desarrollo
pnpm dev:lan     # Levanta el host local Wi-Fi (Etapa LAN)
```

## Secretos de Firma Android (GitHub Actions)

Para habilitar los workflows `.github/workflows/android-preview.yml` y `.github/workflows/android-release.yml` (usando el mismo `release.keystore` de `IdleEcosystem`, SHA-256 `6de0b052...282c`), configura estos 4 secretos en **Settings → Secrets and variables → Actions**:

- `RELEASE_KEYSTORE_BASE64`
- `RELEASE_KEYSTORE_PASSWORD`
- `RELEASE_KEY_ALIAS`
- `RELEASE_KEY_PASSWORD`
