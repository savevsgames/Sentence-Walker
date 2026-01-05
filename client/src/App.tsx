import { useEffect } from "react";
import { useSessionStore } from "./stores/sessionStore";
import { useNavigation } from "./hooks/useNavigation";
import { StartScreen } from "./components/StartScreen";
import { GameScreen } from "./components/GameScreen";
import { EndingScreen } from "./components/EndingScreen";
import type { Goal } from "./types/session";

type AppState = "start" | "playing" | "ending";

function getAppState(
  goal: Goal | null,
  ended: boolean
): AppState {
  if (!goal) return "start";
  if (ended) return "ending";
  return "playing";
}

function App() {
  const {
    goal,
    ended,
    endingType,
    steps,
    styleAnchor,
    collectedObjects,
    imageUrl,
    isLoading,
    resetSession,
  } = useSessionStore();

  const { startSession, generateEndingImage } = useNavigation();

  const appState = getAppState(goal, ended);

  // Generate ending image when session ends
  useEffect(() => {
    if (ended && !imageUrl && styleAnchor) {
      generateEndingImage();
    }
  }, [ended, imageUrl, styleAnchor, generateEndingImage]);

  const handleStart = (selectedGoal: Goal) => {
    startSession(selectedGoal);
  };

  const handleRestart = () => {
    resetSession();
  };

  return (
    <>
      {appState === "start" && <StartScreen onStart={handleStart} />}

      {appState === "playing" && <GameScreen />}

      {appState === "ending" && goal && endingType && (
        <EndingScreen
          endingType={endingType}
          goal={goal}
          steps={steps}
          styleAnchor={styleAnchor}
          collectedObjects={collectedObjects}
          imageUrl={imageUrl ?? null}
          isGeneratingImage={isLoading}
          onRestart={handleRestart}
        />
      )}
    </>
  );
}

export default App;
