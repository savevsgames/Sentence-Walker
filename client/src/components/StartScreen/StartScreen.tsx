import { useState } from "react";
import { GOALS } from "../../lib/goals";
import type { Goal } from "../../types/session";
import clsx from "clsx";

type StartScreenProps = {
  onStart: (goal: Goal) => void;
};

export function StartScreen({ onStart }: StartScreenProps) {
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null);
  const [isHovering, setIsHovering] = useState<string | null>(null);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8 bg-gradient-to-b from-[#0a0a0f] to-[#12121a]">
      {/* Title */}
      <div className="text-center mb-12 animate-fade-in">
        <h1 className="text-5xl font-serif text-white/90 mb-4 tracking-wide">
          Sentence-Walker
        </h1>
        <p className="text-lg text-white/50 italic max-w-md">
          A journey through meaning. Choose your destination.
        </p>
      </div>

      {/* Goal Selection */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-4xl mb-12">
        {GOALS.map((goal) => (
          <button
            key={goal.id}
            onClick={() => setSelectedGoal(goal)}
            onMouseEnter={() => setIsHovering(goal.id)}
            onMouseLeave={() => setIsHovering(null)}
            className={clsx(
              "relative p-6 rounded-lg border transition-all duration-300",
              "text-left group",
              selectedGoal?.id === goal.id
                ? "border-white/40 bg-white/10"
                : "border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/8"
            )}
          >
            <h3 className="text-xl font-serif text-white/90 mb-2">
              {goal.label}
            </h3>
            <p className="text-sm text-white/40 leading-relaxed">
              {goal.thematicKeywords.slice(0, 5).join(" · ")}
            </p>

            {/* Selection indicator */}
            {selectedGoal?.id === goal.id && (
              <div className="absolute top-3 right-3">
                <div className="w-3 h-3 rounded-full bg-white/60 animate-pulse" />
              </div>
            )}

            {/* Hover glow effect */}
            <div
              className={clsx(
                "absolute inset-0 rounded-lg transition-opacity duration-300 pointer-events-none",
                "bg-gradient-to-br from-white/5 to-transparent",
                isHovering === goal.id ? "opacity-100" : "opacity-0"
              )}
            />
          </button>
        ))}
      </div>

      {/* Start Button */}
      <button
        onClick={() => selectedGoal && onStart(selectedGoal)}
        disabled={!selectedGoal}
        className={clsx(
          "px-12 py-4 rounded-full font-serif text-lg transition-all duration-300",
          selectedGoal
            ? "bg-white/10 text-white border border-white/30 hover:bg-white/20 hover:border-white/50"
            : "bg-white/5 text-white/30 border border-white/10 cursor-not-allowed"
        )}
      >
        Begin Walking
      </button>

      {/* Footer hint */}
      <p className="mt-8 text-sm text-white/30 text-center max-w-sm">
        Navigate using phrases. Each choice shapes your path.
        <br />
        The destination emerges from the journey.
      </p>
    </div>
  );
}
