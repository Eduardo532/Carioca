# Especificación Funcional de «Carioca» (`docs/SPEC.md`)

Fuente única de verdad para el motor (`packages/game-engine`), las pruebas Golden (`tests/golden/`), la UI Web y la futura app Android Kotlin.

---

## 1. Modo Clásico

### 1.1 Baraja y Reparto
- **Mazos:** 2 barajas inglesas estándar de 52 cartas + comodines (`JOKER`).
  - Rondas 1–8: **4 comodines** en total (108 cartas), se reparten **12 cartas** por jugador.
  - Rondas 9–10 (`Escala sucia` y `Escala real`): **0 comodines** (104 cartas), se reparten **13 cartas** por jugador.
- **Jugadores:** 2 a 6 asientos (humanos y/o bots).
- **Pozo inicial:** Tras repartir, la primera carta del mazo abre el `Pozo`.
- **Fase de revisión inicial (`REVIEW_PHASE`):** 30 segundos (saltable con `"¡Estoy listo!"`) para organizar cartas en las sub-manos antes del primer turno.
- **Rebaraje automático:** Si el `Mazo` queda vacío al robar, se conserva la carta superior del `Pozo` y el resto del `Pozo` se baraja con `SeededRNG` para formar el nuevo `Mazo`.

### 1.2 Contratos Clásicos (10 Rondas)

| # | ID | Nombre | Requisitos exactos al bajarse | Cartas | Comodines |
| :-: | :--- | :--- | :--- | :-: | :-: |
| 1 | `TWO_TRIOS` | 2 tríos | `[TRIO(3), TRIO(3)]` | 12 | Sí |
| 2 | `ONE_TRIO_ONE_RUN` | 1 trío y 1 escala | `[TRIO(3), RUN(4)]` | 12 | Sí |
| 3 | `TWO_RUNS` | 2 escalas | `[RUN(4), RUN(4)]` | 12 | Sí |
| 4 | `THREE_TRIOS` | 3 tríos | `[TRIO(3), TRIO(3), TRIO(3)]` | 12 | Sí |
| 5 | `TWO_TRIOS_ONE_RUN` | 2 tríos y 1 escala | `[TRIO(3), TRIO(3), RUN(4)]` | 12 | Sí |
| 6 | `ONE_TRIO_TWO_RUNS` | 1 trío y 2 escalas | `[TRIO(3), RUN(4), RUN(4)]` | 12 | Sí |
| 7 | `THREE_RUNS` | 3 escalas | `[RUN(4), RUN(4), RUN(4)]` | 12 | Sí |
| 8 | `FOUR_TRIOS` | 4 tríos | `[TRIO(3), TRIO(3), TRIO(3), TRIO(3)]` | 12 | Sí |
| 9 | `DIRTY_RUN` | Escala sucia | `[DIRTY_RUN(13)]` (A–K cualquier pinta) | 13 | **No** |
| 10 | `ROYAL_RUN` | Escala real | `[ROYAL_RUN(13)]` (A–K una sola pinta) | 13 | **No** |

- **Presets de rondas:**
  - `Rápida`: rondas `[1, 2, 9]`
  - `Casual`: rondas `[2, 4, 6, 8, 10]`
  - `Completa`: rondas `[1..10]`
  - `Personalizada`: cualquier subconjunto no vacío en orden.

### 1.3 Reglas de Validación y Turno
- **Primera vuelta protegida:** Ningún jugador puede bajarse mientras `roundTurnCount < players.length`.
- **Ciclo de turno:**
  1. **Robar (`DRAW_DECK` o `DRAW_DISCARD`):** 1 carta del `Mazo` o del tope del `Pozo`. No existe compra fuera de turno.
  2. **Bajarse (`MELD_CONTRACT`):**
     - Solo si el jugador aún no está bajado y ya pasó la primera vuelta.
     - Cada grupo debe tener el **largo exacto** pedido por el contrato (3 para trío, largo exacto para escala). Las cartas sobrantes se agregan desde el turno siguiente.
     - **Trío:** 3+ cartas del mismo rango (`1..13`), cualquier pinta. **Prohibido bajar dos tríos del mismo rango** en el mismo contrato.
     - **Escala:** 4+ cartas consecutivas de la misma pinta. **Circular permitida (`Q-K-A-2`)**.
     - **Comodines:** Máximo **1 comodín por juego** y máximo **2 comodines en total** al bajarse.
  3. **Agregar (`LAY_OFF`):** Solo desde el turno siguiente al de haberse bajado. Se puede agregar a cualquier juego en mesa (propio o rival) respetando validez y máximo **1 comodín por juego**.
  4. **Botar (`DISCARD`):** Descartar 1 carta al `Pozo` (puede ser comodín). Si la mano queda vacía al agregar la última carta o al botar, el jugador gana la ronda (`¡CHAN!`).

### 1.4 Puntuación Clásica
- Ganador de ronda: `0` puntos.
- Cartas restantes en mano: `2–10` = valor nominal, `J/Q/K` = `10`, `As` = `20`, `Comodín` = `30`.
- Gana la partida quien acumule **menor puntaje total**.

---

## 2. Modo Turbo

### 2.1 Configuración
- Cartas iniciales: `9 | 10 | 11 (default) | 12`
- Cartas de acción: `true | false`
- Robo ciego: `true | false`
- Comodines en baraja: `0 | 2 | 4`
- Puntuación: `TURBO` (`As = 15`, `Comodín = 25`, resto igual) o `CLASSIC` (`As = 20`, `Comodín = 30`).
- Presets: `Express` (rondas `[1, 3, 5, 7, 9]`), `Completa` (`[1..9]`) o `Personalizada`.

### 2.2 Contratos Turbo (9 Rondas)
1. `2 tríos` (`[TRIO(3), TRIO(3)]`)
2. `1 trío + escala de 4` (`[TRIO(3), RUN(4)]`)
3. `2 escalas de 4` (`[RUN(4), RUN(4)]`)
4. `3 tríos` (`[TRIO(3), TRIO(3), TRIO(3)]`)
5. `2 tríos + escala de 4` (`[TRIO(3), TRIO(3), RUN(4)]`)
6. `1 trío + escala de 5` (`[TRIO(3), RUN(5)]`)
7. `2 escalas de 5` (`[RUN(5), RUN(5)]`)
8. `Escala de 7` (`[RUN(7)]`)
9. `Escala de 8` (`[RUN(8)]`)

### 2.3 Robo Ciego
- Sustituye al robo normal del turno.
- Robas 1 carta aleatoria sin verla de la mano de otro jugador; el objetivo recibe inmediatamente 1 carta del `Mazo` (conserva su tamaño de mano).
- Límites: **máximo 3 robos ciegos por ronda por jugador**, y **prohibido robarle al mismo rival dos turnos consecutivos**.

### 2.4 Las 9 Cartas de Acción
- Cada jugador comienza la ronda con `1` carta de acción (tope `2` en mano) y recibe `+1` al bajarse (sin exceder `2`).
- Máximo `1` carta de acción jugada por turno (después de robar; excepción: `VISION` puede jugarse **antes** o después de robar).

| ID | Nombre | Efecto | Bloqueable por `ESCUDO` |
| :--- | :--- | :--- | :---: |
| `DESCARGA` | Descarga | El siguiente jugador pierde su turno (`skippedNext = true`). | Sí |
| `ATRACO` | Atraco | Eliges 1 índice de carta boca abajo de un rival y te la llevas; él saca 1 del mazo. | Sí |
| `INTERCAMBIO` | Intercambio | Cambia 1 carta al azar tuya por 1 al azar de otro jugador. | Sí |
| `ESCUDO` | Escudo | Activa protección (`hasShield = true`) que bloquea y consume el próximo ataque recibido. | — |
| `REVERSA` | Reversa | Invierte `turnDirection` (`1 ↔ -1`). | No |
| `BOMBA` | Bomba | Rival elegido bota 3 cartas al azar al pozo y saca 3 nuevas del mazo. | Sí |
| `VISION` | Visión | Revela en privado las próximas 3 cartas del tope del mazo. Jugable antes o tras robar. | No |
| `CAMBIAZO` | Cambiazo | Botas 3 cartas elegidas de tu mano al pozo y sacas 3 nuevas del mazo. | No |
| `REMEZON` | Remezón | Todo el pozo se mezcla de vuelta dentro del mazo (se abre nueva carta si aplica). | No |
