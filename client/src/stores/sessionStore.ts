import { create } from "zustand";
import type {
  SessionState,
  Goal,
  NavigationChoices,
  Direction,
  Step,
  EndingType,
  getMovesRemaining,
} from "../types/session";

const DEFAULT_MOVES_BUDGET = 8;

type SessionActions = {
  // Setup
  startSession: (goal: Goal, movesBudget?: number) => void;
  resetSession: () => void;

  // Navigation
  setChoices: (
    choices: NavigationChoices,
    whisper: string,
    newProgress: number
  ) => void;
  selectDirection: (dir: Direction, choice: NavigationChoices[Direction]) => void;
  backtrackTo: (stepIndex: number) => void;

  // Style
  setStyleAnchor: (anchor: string) => void;

  // Ending
  triggerEnding: (type: EndingType) => void;
  setFinalImage: (url: string, prompt: string) => void;

  // UI
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
};

const initialState: SessionState = {
  goal: null,
  movesBudget: DEFAULT_MOVES_BUDGET,
  steps: [],
  collectedObjects: [],
  styleAnchor: null,
  currentProgress: 0,
  pendingChoices: null,
  currentWhisper: "",
  ended: false,
  endingType: undefined,
  finalPrompt: undefined,
  imageUrl: undefined,
  isLoading: false,
  error: null,
};

export const useSessionStore = create<SessionState & SessionActions>(
  (set, get) => ({
    ...initialState,

    startSession: (goal: Goal, movesBudget = DEFAULT_MOVES_BUDGET) => {
      set({
        ...initialState,
        goal,
        movesBudget,
      });
    },

    resetSession: () => {
      set(initialState);
    },

    setChoices: (
      choices: NavigationChoices,
      whisper: string,
      newProgress: number
    ) => {
      set({
        pendingChoices: choices,
        currentWhisper: whisper,
        currentProgress: newProgress,
        isLoading: false,
      });
    },

    selectDirection: (
      dir: Direction,
      choice: NavigationChoices[Direction]
    ) => {
      const state = get();
      const newStep: Step = {
        id: `step-${state.steps.length}-${Date.now()}`,
        dir,
        phrase: choice.phrase,
        whisper: state.currentWhisper,
        tags: choice.tags,
        progress: state.currentProgress,
        snapshotSeed: Math.random() * 10000,
        object: choice.object,
      };

      const newCollectedObjects = choice.object
        ? [...state.collectedObjects, choice.object]
        : state.collectedObjects;

      set({
        steps: [...state.steps, newStep],
        collectedObjects: newCollectedObjects,
        pendingChoices: null,
      });
    },

    backtrackTo: (stepIndex: number) => {
      const state = get();
      if (stepIndex < 0 || stepIndex >= state.steps.length) return;

      const truncatedSteps = state.steps.slice(0, stepIndex + 1);
      const lastStep = truncatedSteps[truncatedSteps.length - 1];

      // Recalculate collected objects from remaining steps
      const newCollectedObjects = truncatedSteps
        .filter((s): s is typeof s & { object: string } => s.object !== null)
        .map((s) => s.object);

      // Reset style anchor if backtracking before crystallization (move 3)
      const newStyleAnchor =
        truncatedSteps.length < 3 ? null : state.styleAnchor;

      set({
        steps: truncatedSteps,
        collectedObjects: newCollectedObjects,
        styleAnchor: newStyleAnchor,
        currentProgress: lastStep?.progress || 0,
        currentWhisper: lastStep?.whisper || "",
        pendingChoices: null,
        ended: false,
        endingType: undefined,
      });
    },

    setStyleAnchor: (anchor: string) => {
      set({ styleAnchor: anchor });
    },

    triggerEnding: (type: EndingType) => {
      set({
        ended: true,
        endingType: type,
      });
    },

    setFinalImage: (url: string, prompt: string) => {
      set({
        imageUrl: url,
        finalPrompt: prompt,
      });
    },

    setLoading: (loading: boolean) => {
      set({ isLoading: loading });
    },

    setError: (error: string | null) => {
      set({ error, isLoading: false });
    },

    clearError: () => {
      set({ error: null });
    },
  })
);

// Selector helpers
export const selectMovesRemaining = (state: SessionState) =>
  state.movesBudget - state.steps.length;

export const selectShouldCrystallize = (state: SessionState) =>
  state.steps.length === 3 && state.styleAnchor === null;

export const selectTagHistogram = (state: SessionState) => {
  const histogram: Record<string, number> = {};
  for (const step of state.steps) {
    for (const tag of step.tags) {
      histogram[tag] = (histogram[tag] || 0) + 1;
    }
  }
  return histogram;
};

export const selectJourneyText = (state: SessionState) => {
  return state.steps.map((s) => s.phrase).join(" ");
};
