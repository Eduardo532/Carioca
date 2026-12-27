# Flujo de Diseño de Cartas y Assets en Figma (`docs/FIGMA_WORKFLOW.md`)

Todos los assets visuales de **Carioca** (pintas, figuras, comodín, reversos, íconos de cartas Turbo y paños) se centralizan en **Figma** y se sincronizan con este repositorio en `assets/figma-exports/` para ser consumidos tanto por **Web (`apps/web`)** como por **Android (`android/core/designsystem`)**.

## 1. Arrancar tu Archivo Figma en 1 Minuto (Plugin Incluido)

Incluimos un plugin local listo para usar en [`tools/figma-plugin/`](../tools/figma-plugin/):

1. Abre **Figma Desktop** y crea un archivo nuevo llamado `Carioca Design System`.
2. Ve a **Plugins → Development → Import plugin from manifest…**
3. Selecciona `tools/figma-plugin/manifest.json` de este repositorio.
4. Ejecuta **Plugins → Development → Carioca Asset Generator**.
5. El plugin creará automáticamente en tu archivo:
   - Página **`01 · Tokens`**: paleta de colores del juego sincronizada con `docs/design-tokens.json`.
   - Página **`02 · Naipes`**: componente maestro `Card/Base` (`140×196`, ratio `5:7`), pintas (`♠ ♥ ♦ ♣`), `Comodín` y 2 reversos editables (`Classic` y `Geometric`).
   - Página **`03 · Iconos Turbo y UI`**: los 9 íconos vectoriales de las cartas de acción (`Descarga`, `Atraco`, `Intercambio`, `Escudo`, `Reversa`, `Bomba`, `Visión`, `Cambiazo`, `Remezón`) y los íconos de UI (`Crown`, `Dealer`, `Skip`).
   - Página **`04 · Pantalla Móvil (390×844)`**: marco base vertical para prototipar la mesa.

## 2. Editar en Figma y Exportar al Repositorio

Cuando personalices el arte en Figma (por ejemplo, nuevas ilustraciones para `J / Q / K`, el `Comodín`, o nuevos reversos):

1. Selecciona los frames/componentes y exporta en formato **SVG** (desmarcando *Include "id" attribute* solo si prefieres archivos mínimos, y usando **Outline Text** si incluyes tipografía custom).
2. Guarda los archivos en `assets/figma-exports/` respetando los nombres estándar:
   - `suits/{spade,heart,diamond,club}.svg`
   - `cards/{joker,card-back-classic,card-back-geometric}.svg`
   - `turbo/{descarga,atraco,intercambio,escudo,reversa,bomba,vision,cambiazo,remezon}.svg`
   - `ui/{crown,dealer,skip}.svg`
3. **Regla de compatibilidad Android (`VectorDrawable`):**
   - Usa trazos y rellenos planos o gradientes lineales simples (`viewBox` explícito).
   - Evita `filter`/`feGaussianBlur`, `<foreignObject>` y máscaras complejas anidadas.
   - Así en la Etapa 2 Android Studio convierte cada SVG directo a XML `VectorDrawable` sin pérdida visual.
