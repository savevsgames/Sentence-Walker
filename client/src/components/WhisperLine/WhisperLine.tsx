import { useEffect, useState } from "react";
import clsx from "clsx";

type WhisperLineProps = {
  text: string;
  className?: string;
};

export function WhisperLine({ text, className }: WhisperLineProps) {
  const [displayText, setDisplayText] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    if (!text) {
      setDisplayText("");
      return;
    }

    setIsTyping(true);
    setDisplayText("");

    let index = 0;
    const interval = setInterval(() => {
      if (index < text.length) {
        setDisplayText(text.slice(0, index + 1));
        index++;
      } else {
        setIsTyping(false);
        clearInterval(interval);
      }
    }, 35); // Typing speed

    return () => clearInterval(interval);
  }, [text]);

  if (!text) return null;

  return (
    <div
      className={clsx(
        "text-center px-4 py-3",
        "transition-opacity duration-500",
        className
      )}
    >
      <p className="font-serif text-xl text-white/70 italic tracking-wide">
        {displayText}
        {isTyping && (
          <span className="inline-block w-0.5 h-5 bg-white/50 ml-1 animate-pulse" />
        )}
      </p>
    </div>
  );
}
