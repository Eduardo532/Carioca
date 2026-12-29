import { GameTable } from './components/GameTable.js';
import { QuickStartLauncher } from './components/QuickStartLauncher.js';
import { useLocalGameStore } from './state/useLocalGameStore.js';

export function App() {
  const store = useLocalGameStore();
  const feltClass = store.prefs.feltTheme === 'night' ? 'felt-night' : 'felt-emerald';

  return (
    <div className={`min-h-dvh w-full ${feltClass}`}>
      {store.view ? (
        <GameTable
          view={store.view}
          cardBack={store.prefs.cardBack}
          sortMode={store.prefs.sortMode}
          stagingSlots={store.stagingSlots}
          selectedCardId={store.selectedCardId}
          callout={store.callout}
          toast={store.toast}
          botBubbles={store.botBubbles}
          reviewSecondsLeft={store.reviewSecondsLeft}
          turnSecondsLeft={store.turnSecondsLeft}
          eventLog={store.eventLog}
          onSelectCard={store.setSelectedCardId}
          onToggleSort={() =>
            store.updatePrefs({
              sortMode: store.prefs.sortMode === 'RANK' ? 'SUIT' : 'RANK',
            })
          }
          onDispatch={(cmd) => store.dispatchCommand(cmd)}
          onPlaceCardInSlot={store.placeCardInSlot}
          onRemoveCardFromSlot={store.removeCardFromSlot}
          onClearSlots={store.clearStagingSlots}
          onRunAyuda={store.runAyuda}
          onMeld={store.meldFromSlots}
          onLayOff={store.layOffCard}
          onExitToLobby={store.exitToLobby}
        />
      ) : (
        <QuickStartLauncher
          prefs={store.prefs}
          hasSavedMatch={store.hasSavedMatch}
          savedMatchInfo={store.savedMatchInfo}
          onUpdatePrefs={store.updatePrefs}
          onStartMatch={store.startNewMatch}
          onResumeMatch={store.resumeSavedMatch}
        />
      )}
    </div>
  );
}
