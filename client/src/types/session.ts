export type Direction = "N" | "E" | "S" | "W";

export type Step = {
  id: string;
  dir: Direction;
  phrase: string;
  whisper: string;
  tags: string[];
  progress: number;
  snapshotSeed: number;
  object: string | null;
};

export type Goal = {
  id: string;
  label: string;
  resonantCategories: string[];
  thematicKeywords: string[];
};

export type EndingType = "WIN" | "BUDGET_END" | "ALT_END";

export type NavigationChoice = {
  phrase: string;
  tags: string[];
  object: string | null;
  progressHint: "toward" | "lateral" | "away";
};

export type NavigationChoices = {
  N: NavigationChoice;
  E: NavigationChoice;
  S: NavigationChoice;
  W: NavigationChoice;
};

export type NavigationResponse = {
  choices: NavigationChoices;
  whisper: string;
  newProgress: number;
  styleAnchor: string | null;
  endTrigger: "WIN" | "ALT_END" | null;
};

export type SessionState = {
  // Config
  goal: Goal | null;
  movesBudget: number;

  // Journey state
  steps: Step[];
  collectedObjects: string[];
  styleAnchor: string | null;
  currentProgress: number;

  // Current choices (from last API call)
  pendingChoices: NavigationChoices | null;
  currentWhisper: string;

  // Status
  ended: boolean;
  endingType?: EndingType;
  finalPrompt?: string;
  imageUrl?: string;

  // UI state
  isLoading: boolean;
  error: string | null;
};

// Computed helpers
export function getMovesRemaining(state: SessionState): number {
  return state.movesBudget - state.steps.length;
}

export function getTagHistogram(steps: Step[]): Record<string, number> {
  const histogram: Record<string, number> = {};
  for (const step of steps) {
    for (const tag of step.tags) {
      histogram[tag] = (histogram[tag] || 0) + 1;
    }
  }
  return histogram;
}

export function shouldCrystallizeStyle(state: SessionState): boolean {
  return state.steps.length === 5 && state.styleAnchor === null;
}
