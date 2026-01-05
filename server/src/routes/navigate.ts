import { Router, Request, Response } from "express";
import { NavigationContextSchema } from "../schemas/navigation";
import { getNavigationChoices } from "../services/openai";
import { ZodError } from "zod";

const router = Router();

router.post("/", async (req: Request, res: Response): Promise<void> => {
  try {
    // Validate request body
    const context = NavigationContextSchema.parse(req.body);

    console.log(
      `[navigate] Goal: ${context.goal.label}, Progress: ${(context.currentProgress * 100).toFixed(0)}%, Moves left: ${context.movesRemaining}`
    );

    // Get navigation choices from OpenAI
    const response = await getNavigationChoices(context);

    console.log(
      `[navigate] Generated choices, new progress: ${(response.newProgress * 100).toFixed(0)}%`
    );

    if (response.styleAnchor) {
      console.log(`[navigate] Style crystallized: "${response.styleAnchor}"`);
    }

    if (response.endTrigger) {
      console.log(`[navigate] End triggered: ${response.endTrigger}`);
    }

    res.json(response);
  } catch (error) {
    if (error instanceof ZodError) {
      console.error("[navigate] Validation error:", error.issues);
      res.status(400).json({
        error: "Invalid request",
        details: error.issues,
      });
      return;
    }

    console.error("[navigate] Error:", error);
    res.status(500).json({
      error: "Navigation failed",
      message:
        error instanceof Error ? error.message : "Unknown error occurred",
    });
  }
});

export default router;
