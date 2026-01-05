import { useEffect } from "react";
import { useSessionStore, selectMovesRemaining } from "../../stores/sessionStore";
import { useNavigation } from "../../hooks/useNavigation";
import { WorldView } from "../WorldView";
import { WhisperLine } from "../WhisperLine";
import { ChoiceCompass } from "../ChoiceCompass";
import { PathPanel } from "../PathPanel";
import type { Direction } from "../../types/session";

export function GameScreen() {
  const {
    goal,
    steps,
    styleAnchor,
    collectedObjects,
    currentProgress,
    pendingChoices,
    currentWhisper,
    isLoading,
    error,
    movesBudget,
  } = useSessionStore();

  const movesRemaining = useSessionStore(selectMovesRemaining);
  const { selectDirection, backtrackTo } = useNavigation();

  // Get last direction for WorldView
  const lastDirection: Direction | null =
    steps.length > 0 ? steps[steps.length - 1].dir : null;

  if (!goal) return null;

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-[#0a0a0f]">
      {/* Left Panel - Path */}
      <div className="w-72 shrink-0 h-full">
        <PathPanel
          steps={steps}
          styleAnchor={styleAnchor}
          collectedObjects={collectedObjects}
          movesRemaining={movesRemaining}
          movesBudget={movesBudget}
          onBacktrack={backtrackTo}
          currentProgress={currentProgress}
        />
      </div>

      {/* Main Area */}
      <div className="flex-1 flex flex-col relative">
        {/* World View (background) */}
        <div className="absolute inset-0">
          <WorldView
            goalId={goal.id}
            progress={currentProgress}
            lastDirection={lastDirection}
            isLoading={isLoading}
          />
        </div>

        {/* UI Overlay */}
        <div className="relative z-10 flex flex-col h-full">
          {/* Top - Whisper */}
          <div className="pt-8 px-4">
            <WhisperLine text={currentWhisper} />
          </div>

          {/* Goal indicator */}
          <div className="text-center mt-4">
            <p className="text-xs text-white/30 uppercase tracking-widest">
              Seeking
            </p>
            <p className="font-serif text-lg text-white/50 italic">
              {goal.label}
            </p>
          </div>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Error message */}
          {error && (
            <div className="text-center px-4 mb-4">
              <p className="text-amber-400/80 text-sm italic">{error}</p>
              <button
                onClick={() => useSessionStore.getState().clearError()}
                className="text-xs text-white/40 hover:text-white/60 mt-2"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Bottom - Compass */}
          <div className="pb-8 px-4">
            <ChoiceCompass
              choices={pendingChoices}
              onSelect={selectDirection}
              isLoading={isLoading}
              disabled={!!error}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
