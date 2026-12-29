import { useState } from 'react';
import { GameTable } from './components/GameTable.js';
import { LobbyScreen } from './components/LobbyScreen.js';
import { RulesModal } from './components/RulesModal.js';
import { SettingsModal } from './components/SettingsModal.js';
import { useLocalGameStore } from './state/useLocalGameStore.js';

export function App() {
  const store = useLocalGameStore();
  const [rulesOpen, setRulesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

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
          onOpenRules={() => setRulesOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onExitToLobby={store.exitToLobby}
        />
      ) : (
        <LobbyScreen
          prefs={store.prefs}
          hasSavedMatch={store.hasSavedMatch}
          savedMatchInfo={store.savedMatchInfo}
          onOpenRules={() => setRulesOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onStartMatch={store.startNewMatch}
          onResumeMatch={store.resumeSavedMatch}
        />
      )}

      <RulesModal
        isOpen={rulesOpen}
        initialMode={store.view?.config.mode ?? 'CLASSIC'}
        onClose={() => setRulesOpen(false)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        prefs={store.prefs}
        onUpdatePrefs={store.updatePrefs}
        onResetPrefs={store.resetPrefs}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
