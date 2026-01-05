import { useRef, useEffect } from "react";
import { useWorldRenderer } from "../../hooks/useWorldRenderer";
import type { Direction } from "../../types/session";

type WorldViewProps = {
  goalId: string;
  progress: number;
  lastDirection: Direction | null;
  isLoading: boolean;
  onStepComplete?: () => void;
};

export function WorldView({
  goalId,
  progress,
  lastDirection,
  isLoading,
  onStepComplete,
}: WorldViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const prevDirectionRef = useRef<Direction | null>(null);

  const { triggerRipple } = useWorldRenderer(canvasRef, {
    goalId,
    progress,
    lastDirection,
    isLoading,
  });

  // Trigger ripple when direction changes (new step taken)
  useEffect(() => {
    if (lastDirection && lastDirection !== prevDirectionRef.current) {
      triggerRipple();
      onStepComplete?.();
    }
    prevDirectionRef.current = lastDirection;
  }, [lastDirection, triggerRipple, onStepComplete]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
        style={{ imageRendering: "auto" }}
      />

      {/* Progress indicator overlay */}
      <div className="absolute bottom-4 right-4 pointer-events-none">
        <div className="text-xs text-white/30 font-mono">
          {Math.round(progress * 100)}%
        </div>
      </div>
    </div>
  );
}
