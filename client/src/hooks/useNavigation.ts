import { useCallback } from "react";
import {
  useSessionStore,
  selectMovesRemaining,
  selectShouldCrystallize,
  selectTagHistogram,
  selectJourneyText,
} from "../stores/sessionStore";
import {
  fetchNavigationChoices,
  generateFinalImage,
  type NavigationContext,
} from "../lib/api";
import type { Direction, Goal } from "../types/session";

export function useNavigation() {
  const store = useSessionStore();

  const {
    goal,
    steps,
    collectedObjects,
    styleAnchor,
    currentProgress,
    isLoading,
    setLoading,
    setError,
    setChoices,
    selectDirection,
    setStyleAnchor,
    triggerEnding,
    setFinalImage,
    pendingChoices,
  } = store;

  // Build context for API call
  const buildContext = useCallback((): NavigationContext | null => {
    if (!goal) return null;

    const state = useSessionStore.getState();
    const movesRemaining = selectMovesRemaining(state);
    const shouldCrystallize = selectShouldCrystallize(state);
    const tagHistogram = selectTagHistogram(state);

    return {
      goal,
      recentPhrases: steps.slice(-6).map((s) => s.phrase),
      recentWhispers: steps.slice(-3).map((s) => s.whisper),
      tagHistogram,
      collectedObjects,
      currentProgress,
      movesRemaining,
      styleAnchor,
      shouldCrystallizeStyle: shouldCrystallize,
    };
  }, [goal, steps, collectedObjects, currentProgress, styleAnchor]);

  // Fetch new navigation choices from API
  const fetchChoices = useCallback(async () => {
    const context = buildContext();
    if (!context) {
      setError("No active session");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetchNavigationChoices(context);

      // Handle style crystallization
      if (response.styleAnchor) {
        setStyleAnchor(response.styleAnchor);
      }

      // Handle end triggers
      if (response.endTrigger) {
        setChoices(response.choices, response.whisper, response.newProgress);
        triggerEnding(response.endTrigger);
        return;
      }

      setChoices(response.choices, response.whisper, response.newProgress);
    } catch (error) {
      console.error("Failed to fetch navigation choices:", error);
      setError(
        error instanceof Error
          ? error.message
          : "The compass hesitates... try again."
      );
    }
  }, [buildContext, setLoading, setError, setChoices, setStyleAnchor, triggerEnding]);

  // Handle direction selection
  const handleSelectDirection = useCallback(
    async (dir: Direction) => {
      if (!pendingChoices || isLoading) return;

      const choice = pendingChoices[dir];
      selectDirection(dir, choice);

      // Check if budget is exhausted
      const state = useSessionStore.getState();
      const movesRemaining = selectMovesRemaining(state);

      if (movesRemaining <= 0) {
        triggerEnding("BUDGET_END");
        return;
      }

      // Fetch next choices
      await fetchChoices();
    },
    [pendingChoices, isLoading, selectDirection, triggerEnding, fetchChoices]
  );

  // Handle backtracking
  const handleBacktrack = useCallback(
    async (stepIndex: number) => {
      store.backtrackTo(stepIndex);
      // Fetch new choices for the backtracked position
      await fetchChoices();
    },
    [store, fetchChoices]
  );

  // Generate final image when session ends
  const generateEndingImage = useCallback(async () => {
    if (!goal || !styleAnchor) return;

    const state = useSessionStore.getState();
    const tagHistogram = selectTagHistogram(state);
    const journeyText = selectJourneyText(state);

    const topTags = Object.entries(tagHistogram)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 6)
      .map(([tag]) => tag);

    const finalWhispers = steps.slice(-3).map((s) => s.whisper);

    setLoading(true);

    try {
      const result = await generateFinalImage({
        goal: goal.label,
        styleAnchor,
        finalWhispers,
        topTags,
        collectedObjects,
        journeyText,
      });

      setFinalImage(result.imageUrl, result.revisedPrompt);
    } catch (error) {
      console.error("Failed to generate image:", error);
      setError(
        error instanceof Error
          ? error.message
          : "Failed to generate ending image"
      );
    } finally {
      setLoading(false);
    }
  }, [goal, styleAnchor, steps, collectedObjects, setLoading, setFinalImage, setError]);

  // Start a new session
  const startSession = useCallback(
    async (selectedGoal: Goal) => {
      store.startSession(selectedGoal);

      // Fetch choices directly with the new goal (don't rely on stale closure)
      setLoading(true);
      setError(null);

      const state = useSessionStore.getState();
      const movesRemaining = selectMovesRemaining(state);
      const shouldCrystallize = selectShouldCrystallize(state);
      const tagHistogram = selectTagHistogram(state);

      const context: NavigationContext = {
        goal: selectedGoal,
        recentPhrases: [],
        recentWhispers: [],
        tagHistogram,
        collectedObjects: [],
        currentProgress: 0,
        movesRemaining,
        styleAnchor: null,
        shouldCrystallizeStyle: shouldCrystallize,
      };

      try {
        console.log('startSession: Fetching initial choices', context);
        const response = await fetchNavigationChoices(context);
        console.log('startSession: Got response', response);
        setChoices(response.choices, response.whisper, response.newProgress);
      } catch (error) {
        console.error("Failed to fetch initial navigation choices:", error);
        setError(
          error instanceof Error
            ? error.message
            : "The compass hesitates... try again."
        );
      }
    },
    [store, setLoading, setError, setChoices]
  );

  return {
    fetchChoices,
    selectDirection: handleSelectDirection,
    backtrackTo: handleBacktrack,
    generateEndingImage,
    startSession,
    isLoading,
  };
}
