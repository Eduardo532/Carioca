import { CLASSIC_PRESETS, simulateBatch } from '../packages/game-engine/dist/index.js';

const matchCount = Number(process.argv[2] ?? 500);
const maxStepsPerRound = Number(process.argv[3] ?? 4000);

const config = {
  mode: 'CLASSIC',
  scoringMode: 'CLASSIC',
  roundNumbers: [...CLASSIC_PRESETS.COMPLETA],
  turnTimeSeconds: 45,
  jokersPerDeckPair: 4,
};

const startMs = Date.now();
const summary = simulateBatch(matchCount, config, 1, maxStepsPerRound);
const elapsedMs = Date.now() - startMs;

console.log('=== Simulador Headless Carioca (Modo Clásico · 10 rondas) ===');
console.log(`Partidas simuladas:     ${summary.totalMatches}`);
console.log(`Exitosas:               ${summary.passedMatches}`);
console.log(`Fallidas:               ${summary.failedMatches}`);
console.log(`Rondas completadas:     ${summary.totalRounds}`);
console.log(`Pasos totales:          ${summary.totalSteps}`);
console.log(`Rebarajes de pozo:      ${summary.totalReshuffles}`);
console.log(`Máx. pasos en 1 ronda:  ${summary.maxStepsInAnyRound}`);
console.log(`Tiempo total:           ${(elapsedMs / 1000).toFixed(2)}s`);

if (summary.failedMatches > 0) {
  console.error('\nPrimeros fallos detectados:');
  for (const failure of summary.failures.slice(0, 10)) {
    console.error(
      `- seed=${failure.seed}, players=${failure.playerCount}, rounds=${failure.roundsCompleted}: ${failure.failureReason}`,
    );
  }
  process.exit(1);
}
