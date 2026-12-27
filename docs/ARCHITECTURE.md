# Arquitectura «Web-First, Kotlin-Ready» (`docs/ARCHITECTURE.md`)

## 1. Separación de Capas y Equivalencias Web ↔ Android

| Capa | Etapa 1: Web (`TypeScript`) | Etapa 2: Android (`Kotlin`) |
| :--- | :--- | :--- |
| **Motor de Reglas** | `packages/game-engine` (TS puro) | `android/core/engine` (Kotlin JVM puro) |
| **Pruebas de Paridad** | Vitest + `tests/golden/*.json` | JUnit 5 + mismos `golden/*.json` |
| **Contratos Locales** | `packages/protocol` (Zod + JSON v1) | `android/core/protocol` (`kotlinx.serialization`) |
| **Transporte Local** | `apps/lan-host` (WebSocket LAN + QR) | `NearbyConnections` (BT/Wi-Fi Direct) + `Ktor` (Wi-Fi LAN/NSD) |
| **Diseño y Assets** | `docs/design-tokens.json` + SVGs Figma | `CariocaTheme` Compose + `VectorDrawable` |
| **UI** | `apps/web` (React + Tailwind + MVI) | `android/feature/*` (Jetpack Compose + MVI) |

## 2. Principio Host-Autoritativo para Multijugador Local

- Un dispositivo actúa como **Anfitrión (Host)** y mantiene el `GameState` completo.
- Cada jugador conectado recibe su `PlayerGameView` filtrado (nunca ve manos rivales ni el orden del mazo) junto con la lista de `DomainEvent[]` producidos por la última jugada.
- Al reconectar tras bloquear la pantalla o cambiar de red, el cliente presenta su `seatToken` y recibe un `STATE_SNAPSHOT` completo.

## 3. Firma de APK en GitHub Actions (Estándar `IdleEcosystem`)

- Los workflows de Android (`android-build-check.yml`, `android-preview.yml`, `android-release.yml`) replican la arquitectura de `Eduardo532/IdleEcosystem`:
  - `signingConfigs.create("release")` lee `RELEASE_KEYSTORE_PATH`, `RELEASE_KEYSTORE_PASSWORD`, `RELEASE_KEY_ALIAS` y `RELEASE_KEY_PASSWORD` desde entorno.
  - Verificación obligatoria de huella SHA-256 con `apksigner` contra `EXPECTED_CERT_SHA256` (`6de0b0524548dbd5ec6ce7e6e162ba9fca8b4f18586c262b17e8f89b882d482c`, misma clave de firma `CN=E Gomez`).
  - Variante `preview` (`applicationIdSuffix = ".preview"`) instalable en paralelo junto a la release oficial.
