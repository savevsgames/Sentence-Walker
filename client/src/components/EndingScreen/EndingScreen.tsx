import { useState } from "react";
import clsx from "clsx";
import type { EndingType, Step, Goal } from "../../types/session";

type EndingScreenProps = {
  endingType: EndingType;
  goal: Goal;
  steps: Step[];
  styleAnchor: string | null;
  collectedObjects: string[];
  imageUrl: string | null;
  isGeneratingImage: boolean;
  onRestart: () => void;
};

const ENDING_TITLES: Record<EndingType, string> = {
  WIN: "You arrived.",
  BUDGET_END: "The path ends here.",
  ALT_END: "A different destination.",
};

const ENDING_SUBTITLES: Record<EndingType, string> = {
  WIN: "The journey found its destination",
  BUDGET_END: "The journey found its own ending",
  ALT_END: "The journey took an unexpected turn",
};

export function EndingScreen({
  endingType,
  goal,
  steps,
  styleAnchor,
  collectedObjects,
  imageUrl,
  isGeneratingImage,
  onRestart,
}: EndingScreenProps) {
  const [showFullJourney, setShowFullJourney] = useState(false);

  const journeyText = steps.map((s) => s.phrase).join(" ");
  const finalWhispers = steps.slice(-3).map((s) => s.whisper);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8 bg-gradient-to-b from-[#0a0a0f] to-[#12121a]">
      {/* Title */}
      <div className="text-center mb-8 animate-fade-in">
        <h1 className="text-4xl font-serif text-white/90 mb-2">
          {ENDING_TITLES[endingType]}
        </h1>
        <p className="text-lg text-white/50 italic">
          {ENDING_SUBTITLES[endingType]}
        </p>
      </div>

      {/* Main content */}
      <div className="max-w-4xl w-full grid md:grid-cols-2 gap-8 mb-8">
        {/* Generated Image */}
        <div className="aspect-square rounded-lg overflow-hidden border border-white/10 bg-white/5">
          {isGeneratingImage ? (
            <div className="w-full h-full flex flex-col items-center justify-center">
              <div className="w-16 h-16 border-2 border-white/20 border-t-white/60 rounded-full animate-spin mb-4" />
              <p className="text-white/40 text-sm italic">
                The image emerges...
              </p>
            </div>
          ) : imageUrl ? (
            <img
              src={imageUrl}
              alt="Journey's end"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <p className="text-white/30 text-sm">Image unavailable</p>
            </div>
          )}
        </div>

        {/* Journey Details */}
        <div className="flex flex-col">
          {/* Goal */}
          <div className="mb-4">
            <p className="text-xs text-white/40 uppercase tracking-wider mb-1">
              Seeking
            </p>
            <p className="font-serif text-xl text-white/80">{goal.label}</p>
          </div>

          {/* Style */}
          {styleAnchor && (
            <div className="mb-4">
              <p className="text-xs text-white/40 uppercase tracking-wider mb-1">
                Style
              </p>
              <p className="font-serif text-lg text-amber-300/80 italic">
                {styleAnchor}
              </p>
            </div>
          )}

          {/* Final whispers */}
          <div className="mb-4">
            <p className="text-xs text-white/40 uppercase tracking-wider mb-2">
              Final Moments
            </p>
            <div className="space-y-2">
              {finalWhispers.map((whisper, i) => (
                <p
                  key={i}
                  className="font-serif text-sm text-white/60 italic pl-4 border-l border-white/10"
                >
                  "{whisper}"
                </p>
              ))}
            </div>
          </div>

          {/* Collected objects */}
          {collectedObjects.length > 0 && (
            <div className="mb-4">
              <p className="text-xs text-white/40 uppercase tracking-wider mb-2">
                Objects Found ({collectedObjects.length})
              </p>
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

          {/* Steps count */}
          <div className="mt-auto pt-4 border-t border-white/10">
            <p className="text-sm text-white/40">
              {steps.length} steps taken
            </p>
          </div>
        </div>
      </div>

      {/* Full journey text */}
      <div className="max-w-3xl w-full mb-8">
        <button
          onClick={() => setShowFullJourney(!showFullJourney)}
          className="text-sm text-white/40 hover:text-white/60 transition-colors mb-2"
        >
          {showFullJourney ? "Hide" : "Show"} full journey ↓
        </button>

        {showFullJourney && (
          <div className="p-6 rounded-lg border border-white/10 bg-white/5 animate-slide-up">
            <p className="font-serif text-white/70 leading-relaxed">
              {journeyText}
            </p>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex gap-4">
        <button
          onClick={onRestart}
          className={clsx(
            "px-8 py-3 rounded-full font-serif text-lg transition-all duration-300",
            "bg-white/10 text-white border border-white/30",
            "hover:bg-white/20 hover:border-white/50"
          )}
        >
          Walk Again
        </button>
      </div>
    </div>
  );
}
