import clsx from "clsx";
import type { Direction, NavigationChoices, NavigationChoice } from "../../types/session";

type ChoiceCompassProps = {
  choices: NavigationChoices | null;
  onSelect: (dir: Direction) => void;
  isLoading: boolean;
  disabled?: boolean;
};

type DirectionButtonProps = {
  dir: Direction;
  choice: NavigationChoice | null;
  onSelect: () => void;
  isLoading: boolean;
  disabled?: boolean;
  position: string;
};

const DIRECTION_LABELS: Record<Direction, string> = {
  N: "North",
  E: "East",
  S: "South",
  W: "West",
};

const DIRECTION_ARROWS: Record<Direction, string> = {
  N: "↑",
  E: "→",
  S: "↓",
  W: "←",
};

function DirectionButton({
  dir,
  choice,
  onSelect,
  isLoading,
  disabled,
  position,
}: DirectionButtonProps) {
  const hasObject = choice?.object;

  return (
    <button
      onClick={onSelect}
      disabled={disabled || isLoading || !choice}
      className={clsx(
        "absolute group transition-all duration-300",
        position,
        "w-48 p-4 rounded-lg",
        "border backdrop-blur-sm",
        disabled || isLoading || !choice
          ? "border-white/5 bg-white/3 cursor-not-allowed"
          : "border-white/15 bg-white/5 hover:border-white/30 hover:bg-white/10",
        "focus:outline-none focus:ring-2 focus:ring-white/20"
      )}
    >
      {/* Direction label */}
      <div className="flex items-center gap-2 mb-2">
        <span className="text-white/40 text-sm font-mono">
          {DIRECTION_ARROWS[dir]}
        </span>
        <span className="text-white/50 text-xs uppercase tracking-wider">
          {DIRECTION_LABELS[dir]}
        </span>
        {hasObject && (
          <span className="ml-auto text-amber-400/70 text-xs">✦</span>
        )}
      </div>

      {/* Phrase */}
      <div className="min-h-[3rem]">
        {isLoading ? (
          <div className="space-y-2">
            <div className="h-3 bg-white/10 rounded animate-pulse w-3/4" />
            <div className="h-3 bg-white/10 rounded animate-pulse w-1/2" />
          </div>
        ) : choice ? (
          <p className="font-serif text-white/80 text-left leading-relaxed">
            {choice.phrase}
          </p>
        ) : (
          <p className="text-white/30 text-sm italic">No path here...</p>
        )}
      </div>

      {/* Object hint on hover */}
      {hasObject && !isLoading && (
        <div
          className={clsx(
            "absolute -bottom-2 left-1/2 -translate-x-1/2 translate-y-full",
            "px-3 py-1 rounded bg-black/80 border border-amber-400/30",
            "text-xs text-amber-400/80 whitespace-nowrap",
            "opacity-0 group-hover:opacity-100 transition-opacity duration-200",
            "pointer-events-none z-10"
          )}
        >
          {choice.object}
        </div>
      )}

      {/* Hover glow */}
      <div
        className={clsx(
          "absolute inset-0 rounded-lg transition-opacity duration-200",
          "bg-gradient-to-br from-white/5 to-transparent",
          "opacity-0 group-hover:opacity-100 pointer-events-none"
        )}
      />
    </button>
  );
}

export function ChoiceCompass({
  choices,
  onSelect,
  isLoading,
  disabled,
}: ChoiceCompassProps) {
  return (
    <div className="relative w-full max-w-2xl h-80 mx-auto">
      {/* Center compass indicator */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div
          className={clsx(
            "w-16 h-16 rounded-full border-2 border-white/20",
            "flex items-center justify-center",
            "bg-gradient-to-br from-white/10 to-transparent",
            isLoading && "animate-pulse"
          )}
        >
          <div className="w-2 h-2 rounded-full bg-white/60" />
        </div>
      </div>

      {/* Directional buttons */}
      <DirectionButton
        dir="N"
        choice={choices?.N || null}
        onSelect={() => onSelect("N")}
        isLoading={isLoading}
        disabled={disabled}
        position="top-0 left-1/2 -translate-x-1/2"
      />

      <DirectionButton
        dir="E"
        choice={choices?.E || null}
        onSelect={() => onSelect("E")}
        isLoading={isLoading}
        disabled={disabled}
        position="top-1/2 right-0 -translate-y-1/2"
      />

      <DirectionButton
        dir="S"
        choice={choices?.S || null}
        onSelect={() => onSelect("S")}
        isLoading={isLoading}
        disabled={disabled}
        position="bottom-0 left-1/2 -translate-x-1/2"
      />

      <DirectionButton
        dir="W"
        choice={choices?.W || null}
        onSelect={() => onSelect("W")}
        isLoading={isLoading}
        disabled={disabled}
        position="top-1/2 left-0 -translate-y-1/2"
      />

      {/* Loading overlay message */}
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <p className="text-white/40 text-sm italic animate-pulse">
            The compass turns...
          </p>
        </div>
      )}
    </div>
  );
}
