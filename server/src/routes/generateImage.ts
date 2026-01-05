import { Router, Request, Response } from "express";
import { ImageGenerationParamsSchema } from "../schemas/navigation";
import { generateImage } from "../services/openai";
import { ZodError } from "zod";

const router = Router();

router.post("/", async (req: Request, res: Response): Promise<void> => {
  try {
    // Validate request body
    const params = ImageGenerationParamsSchema.parse(req.body);

    console.log(`[generate-image] Generating image for goal: ${params.goal}`);
    console.log(`[generate-image] Style: ${params.styleAnchor}`);
    console.log(`[generate-image] Objects: ${params.collectedObjects.join(", ") || "none"}`);

    // Generate image via DALL-E 3
    const result = await generateImage(params);

    console.log(`[generate-image] Image generated successfully`);

    res.json(result);
  } catch (error) {
    if (error instanceof ZodError) {
      console.error("[generate-image] Validation error:", error.issues);
      res.status(400).json({
        error: "Invalid request",
        details: error.issues,
      });
      return;
    }

    console.error("[generate-image] Error:", error);
    res.status(500).json({
      error: "Image generation failed",
      message:
        error instanceof Error ? error.message : "Unknown error occurred",
    });
  }
});

export default router;
