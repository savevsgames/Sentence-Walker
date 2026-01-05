import clsx from "clsx";
import type { Step } from "../../types/session";

type PathPanelProps = {
  steps: Step[];
  styleAnchor: string | null;
  collectedObjects: string[];
  movesRemaining: number;
  movesBudget: number;
  onBacktrack: (stepIndex: number) => void;
  currentProgress: number;
};

const DIRECTION_ARROWS: Record<string, string> = {
  N: "↑",
  E: "→",
  S: "↓",
  W: "←",
};

export function PathPanel({
  steps,
  styleAnchor,
  collectedObjects,
  movesRemaining,
  movesBudget,
  onBacktrack,
  currentProgress,
}: PathPanelProps) {
  const progressPercent = Math.round(currentProgress * 100);
  const movesUsed = movesBudget - movesRemaining;

  return (
    <div className="h-full flex flex-col bg-black/30 backdrop-blur-sm border-r border-white/10">
      {/* Header */}
      <div className="p-4 border-b border-white/10">
        <h2 className="text-sm uppercase tracking-wider text-white/50 mb-3">
          Your Path
        </h2>

        {/* Progress bar */}
        <div className="mb-3">
          <div className="flex justify-between text-xs text-white/40 mb-1">
            <span>Progress</span>
            <span>{progressPercent}%</span>
          </div>
          <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500/70 to-amber-300/70 transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Moves remaining */}
        <div className="flex justify-between text-xs">
          <span className="text-white/40">Moves</span>
          <span
            className={clsx(
              "font-mono",
              movesRemaining <= 5 ? "text-red-400/80" : "text-white/60"
            )}
          >
            {movesRemaining} / {movesBudget}
          </span>
        </div>
      </div>

      {/* Style Anchor (when crystallized) */}
      {styleAnchor && (
        <div className="px-4 py-3 border-b border-white/10 bg-white/5">
          <p className="text-xs text-white/40 mb-1">Style</p>
          <p className="font-serif text-sm text-amber-300/80 italic">
            {styleAnchor}
          </p>
        </div>
      )}

      {/* Steps list */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {steps.length === 0 ? (
          <p className="text-white/30 text-sm italic text-center py-8">
            Your journey begins...
          </p>
        ) : (
          steps.map((step, index) => (
            <button
              key={step.id}
              onClick={() => onBacktrack(index)}
              className={clsx(
                "w-full text-left p-3 rounded-lg transition-all duration-200",
                "border border-transparent",
                "hover:border-white/20 hover:bg-white/5",
                "group"
              )}
            >
              <div className="flex items-start gap-2">
                {/* Step number and direction */}
                <div className="flex items-center gap-1 text-white/40 text-xs font-mono shrink-0">
                  <span>{index + 1}.</span>
                  <span>{DIRECTION_ARROWS[step.dir]}</span>
                </div>

                {/* Phrase */}
                <p className="font-serif text-sm text-white/70 leading-relaxed">
                  {step.phrase}
                </p>

                {/* Object indicator */}
                {step.object && (
                  <span className="text-amber-400/60 text-xs shrink-0">✦</span>
                )}
              </div>

              {/* Backtrack hint */}
              <div
                className={clsx(
                  "mt-1 text-xs text-white/30 opacity-0 group-hover:opacity-100",
                  "transition-opacity duration-200"
                )}
              >
                Click to return here
              </div>
            </button>
          ))
        )}

        {/* Crystallization marker */}
        {steps.length >= 5 && !styleAnchor && (
          <div className="text-center py-2">
            <span className="text-xs text-white/30 italic">
              Style crystallizing...
            </span>
          </div>
        )}
      </div>

      {/* Collected objects */}
      {collectedObjects.length > 0 && (
        <div className="p-4 border-t border-white/10">
          <p className="text-xs text-white/40 mb-2">Objects Found</p>
          <div className="flex flex-wrap gap-2">
            {collectedObjects.map((obj, i) => (
              <span
                key={i}
                className="text-xs px-2 py-1 rounded bg-amber-500/10 text-amber-300/70 border border-amber-500/20"
              >
                {obj}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Journey sentence preview */}
      {steps.length > 0 && (
        <div className="p-4 border-t border-white/10">
          <p className="text-xs text-white/40 mb-2">The sentence forms...</p>
          <p className="font-serif text-xs text-white/50 italic leading-relaxed line-clamp-3">
            {steps.map((s) => s.phrase).join(" ")}
          </p>
        </div>
      )}
    </div>
  );
}
