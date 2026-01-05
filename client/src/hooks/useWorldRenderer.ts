import { useRef, useEffect, useCallback } from "react";
import { createNoise2D } from "simplex-noise";
import { fractalNoise } from "../lib/noise";
import {
  createParticle,
  updateParticle,
  shouldRecycleParticle,
  type Particle,
} from "../lib/particles";
import { getVisualTheme, type VisualTheme } from "../lib/goals";
import type { Direction } from "../types/session";

type WorldRendererConfig = {
  goalId: string;
  progress: number;
  lastDirection: Direction | null;
  isLoading: boolean;
};

// Direction to vector mapping
const DIRECTION_VECTORS: Record<Direction, { x: number; y: number }> = {
  N: { x: 0, y: -1 },
  E: { x: 1, y: 0 },
  S: { x: 0, y: 1 },
  W: { x: -1, y: 0 },
};

export function useWorldRenderer(
  canvasRef: React.RefObject<HTMLCanvasElement>,
  config: WorldRendererConfig
) {
  const animationRef = useRef<number>();
  const timeRef = useRef(0);
  const particlesRef = useRef<Particle[]>([]);
  const noise2DRef = useRef(createNoise2D());
  const rippleRef = useRef<{ x: number; y: number; radius: number; opacity: number } | null>(null);
  const configRef = useRef(config);

  // Update config ref when config changes
  useEffect(() => {
    configRef.current = config;
  }, [config]);

  // Trigger ripple effect
  const triggerRipple = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    rippleRef.current = {
      x: canvas.width / 2,
      y: canvas.height / 2,
      radius: 0,
      opacity: 0.6,
    };
  }, [canvasRef]);

  // Initialize particles
  const initParticles = useCallback(
    (width: number, height: number, theme: VisualTheme) => {
      const count = 40;
      particlesRef.current = [];
      for (let i = 0; i < count; i++) {
        particlesRef.current.push(createParticle(width, height, theme.particleColors));
      }
    },
    []
  );

  // Main render function
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { goalId, progress, lastDirection, isLoading } = configRef.current;
    const theme = getVisualTheme(goalId);
    const width = canvas.width;
    const height = canvas.height;
    const time = timeRef.current;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // 1. Background gradient layer
    const currentHue = theme.baseHue + theme.progressHueShift * progress;
    const saturation = 20 + progress * 30;
    const lightness = 8 + progress * 7;

    const gradient = ctx.createRadialGradient(
      width / 2,
      height * 0.3,
      0,
      width / 2,
      height / 2,
      Math.max(width, height)
    );
    gradient.addColorStop(0, `hsl(${currentHue + 20}, ${saturation + 10}%, ${lightness + 5}%)`);
    gradient.addColorStop(0.5, `hsl(${currentHue}, ${saturation}%, ${lightness}%)`);
    gradient.addColorStop(1, `hsl(${currentHue - 10}, ${saturation - 10}%, ${lightness - 3}%)`);

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // 2. Fog layer (simplex noise)
    const fogOpacity = 0.15 - progress * 0.08; // Fog clears as progress increases
    if (fogOpacity > 0.02) {
      const imageData = ctx.getImageData(0, 0, width, height);
      const data = imageData.data;

      for (let y = 0; y < height; y += 4) {
        for (let x = 0; x < width; x += 4) {
          const noiseValue = fractalNoise(
            noise2DRef.current,
            x * 0.003 + time * 0.0002,
            y * 0.003 + time * 0.0001,
            3,
            0.5,
            1
          );

          const fogIntensity = (noiseValue + 1) / 2 * fogOpacity;

          // Apply fog to 4x4 block for performance
          for (let dy = 0; dy < 4 && y + dy < height; dy++) {
            for (let dx = 0; dx < 4 && x + dx < width; dx++) {
              const i = ((y + dy) * width + (x + dx)) * 4;
              data[i] = Math.min(255, data[i] + fogIntensity * 100);
              data[i + 1] = Math.min(255, data[i + 1] + fogIntensity * 100);
              data[i + 2] = Math.min(255, data[i + 2] + fogIntensity * 120);
            }
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
    }

    // 3. Goal glow layer
    const glowIntensity = progress * 0.7;
    if (glowIntensity > 0.05) {
      const glowGradient = ctx.createRadialGradient(
        width / 2,
        height * 0.2,
        0,
        width / 2,
        height * 0.2,
        height * 0.8
      );
      glowGradient.addColorStop(0, `${theme.glowColor}${Math.floor(glowIntensity * 80).toString(16).padStart(2, "0")}`);
      glowGradient.addColorStop(0.5, `${theme.glowColor}${Math.floor(glowIntensity * 30).toString(16).padStart(2, "0")}`);
      glowGradient.addColorStop(1, "transparent");

      ctx.fillStyle = glowGradient;
      ctx.fillRect(0, 0, width, height);
    }

    // 4. Particles layer
    const directionBias = lastDirection ? DIRECTION_VECTORS[lastDirection] : undefined;

    for (let i = 0; i < particlesRef.current.length; i++) {
      const particle = particlesRef.current[i];

      updateParticle(particle, width, height, directionBias);

      if (shouldRecycleParticle(particle)) {
        particlesRef.current[i] = createParticle(width, height, theme.particleColors);
        continue;
      }

      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fillStyle = particle.color + Math.floor(particle.opacity * 255).toString(16).padStart(2, "0");
      ctx.fill();
    }

    // 5. Ripple effect
    if (rippleRef.current) {
      const ripple = rippleRef.current;
      ctx.beginPath();
      ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 255, 255, ${ripple.opacity})`;
      ctx.lineWidth = 2;
      ctx.stroke();

      ripple.radius += 4;
      ripple.opacity -= 0.02;

      if (ripple.opacity <= 0) {
        rippleRef.current = null;
      }
    }

    // 6. Avatar (center point)
    const avatarY = height / 2 + Math.sin(time * 0.002) * 5; // subtle bob
    const avatarGlow = isLoading ? 0.3 + Math.sin(time * 0.01) * 0.2 : 0.5;

    // Avatar glow
    const avatarGlowGradient = ctx.createRadialGradient(
      width / 2,
      avatarY,
      0,
      width / 2,
      avatarY,
      30
    );
    avatarGlowGradient.addColorStop(0, `rgba(255, 255, 255, ${avatarGlow})`);
    avatarGlowGradient.addColorStop(1, "transparent");
    ctx.fillStyle = avatarGlowGradient;
    ctx.fillRect(width / 2 - 30, avatarY - 30, 60, 60);

    // Avatar shape (diamond)
    ctx.save();
    ctx.translate(width / 2, avatarY);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = `rgba(255, 255, 255, ${avatarGlow + 0.2})`;
    ctx.fillRect(-6, -6, 12, 12);
    ctx.restore();

    // 7. Vignette
    const vignetteGradient = ctx.createRadialGradient(
      width / 2,
      height / 2,
      height * 0.3,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.7
    );
    vignetteGradient.addColorStop(0, "transparent");
    vignetteGradient.addColorStop(1, "rgba(0, 0, 0, 0.4)");
    ctx.fillStyle = vignetteGradient;
    ctx.fillRect(0, 0, width, height);

    // Update time and schedule next frame
    timeRef.current += 16;
    animationRef.current = requestAnimationFrame(render);
  }, [canvasRef]);

  // Setup and cleanup
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Set canvas size
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * window.devicePixelRatio;
      canvas.height = rect.height * window.devicePixelRatio;

      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
      }

      const theme = getVisualTheme(configRef.current.goalId);
      initParticles(canvas.width, canvas.height, theme);
    };

    resize();
    window.addEventListener("resize", resize);

    // Start render loop
    animationRef.current = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("resize", resize);
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [canvasRef, render, initParticles]);

  return { triggerRipple };
}
