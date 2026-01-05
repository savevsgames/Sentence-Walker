import type { Goal, NavigationResponse } from "../types/session";

const API_BASE = "http://localhost:3001/api";

export type NavigationContext = {
  goal: Goal;
  recentPhrases: string[];
  recentWhispers: string[];
  tagHistogram: Record<string, number>;
  collectedObjects: string[];
  currentProgress: number;
  movesRemaining: number;
  styleAnchor: string | null;
  shouldCrystallizeStyle: boolean;
};

export type ImageGenerationParams = {
  goal: string;
  styleAnchor: string;
  finalWhispers: string[];
  topTags: string[];
  collectedObjects: string[];
  journeyText: string;
};

export type ImageGenerationResponse = {
  imageUrl: string;
  revisedPrompt: string;
};

class ApiError extends Error {
  constructor(
    message: string,
    public status?: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new ApiError(
      errorData.message || `Request failed with status ${response.status}`,
      response.status
    );
  }
  return response.json();
}

export async function fetchNavigationChoices(
  context: NavigationContext
): Promise<NavigationResponse> {
  const response = await fetch(`${API_BASE}/navigate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(context),
  });

  return handleResponse<NavigationResponse>(response);
}

export async function generateFinalImage(
  params: ImageGenerationParams
): Promise<ImageGenerationResponse> {
  const response = await fetch(`${API_BASE}/generate-image`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(params),
  });

  return handleResponse<ImageGenerationResponse>(response);
}

export async function checkHealth(): Promise<{ status: string }> {
  const response = await fetch(`${API_BASE}/health`);
  return handleResponse<{ status: string }>(response);
}
