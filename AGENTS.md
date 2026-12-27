# AGENTS.md — Reglas Permanentes de Vibecoding para «Carioca»

Este repositorio implementa **Carioca** (Web primero, luego Android nativo en Kotlin + Jetpack Compose) para uso personal y con amigos, con multijugador local por **Wi-Fi** y **Bluetooth** y assets diseñados en **Figma**.

## Reglas Inquebrantables de Arquitectura

1. **Motor 100% puro (`packages/game-engine`):**
   - Cero dependencias de React, DOM, `window`, `document`, `localStorage`, Node I/O o librerías externas.
   - Nunca uses `Math.random()` ni `Date.now()` dentro de `packages/game-engine`; recibe siempre un `SeededRNG` y timestamps explícitos como parámetros.
   - Toda lógica de reglas (validar trío, escala circular `Q-K-A-2`, comodines, bajarse, agregar, robo ciego, cartas Turbo, puntajes y solver `Ayuda`) vive exclusivamente aquí.
   - Usa uniones discriminadas con campo `type` y objetos inmutables para facilitar la traducción 1-a-1 a `sealed interface` y `data class` en Kotlin (`android/core/engine`).

2. **UI desacoplada (`apps/web`):**
   - Los componentes React nunca deciden si una jugada es válida ni calculan puntajes por su cuenta.
   - La UI despacha `GameCommand` al motor (o al transporte local) y renderiza únicamente `PlayerGameView` + reacciona a `DomainEvent[]` para animaciones, sonidos y vibración.
   - Diseña siempre **mobile-first vertical (`390×844`)** sin scroll horizontal. Toda interacción de cartas debe soportar **drag-and-drop** y **tap-to-place** (toque simple).

3. **Golden Tests JSON Compartibles:**
   - Toda regla o bug resuelto en `packages/game-engine` debe quedar cubierto por un fixture en `packages/game-engine/tests/golden/*.json`.
   - Esos mismos archivos JSON se ejecutarán más adelante con JUnit 5 en Kotlin para garantizar 100% de paridad de reglas.

4. **Multijugador Local Host-Autoritativo (`packages/protocol`):**
   - El Host (PC LAN en Etapa Web; teléfono Android en Etapa Kotlin) es la única fuente de verdad del `GameState`.
   - Los clientes solo reciben `PlayerGameView` (nunca manos privadas rivales ni el orden del mazo).
   - Mantén el transporte desacoplado detrás de `LocalGameTransport` (compatible con WebSocket LAN, Google Nearby Connections Bluetooth/Wi-Fi Direct y RFCOMM).

5. **Assets desde Figma (`assets/figma-exports/` y `docs/design-tokens.json`):**
   - Todos los colores, radios, tipografía y duraciones provienen de `docs/design-tokens.json`.
   - Los SVGs exportados desde Figma deben mantenerse limpios (sin filtros blur complejos ni `<foreignObject>`) para convertirse directamente en `VectorDrawable` de Android.

6. **Verificación obligatoria antes de cerrar cualquier tarea:**
   - Ejecuta `pnpm check` (`typecheck` + `lint` + `test` + `build`) y confirma que todo pase en verde.
