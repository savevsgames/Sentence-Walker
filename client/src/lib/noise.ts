import { createNoise2D } from "simplex-noise";

// Create a seeded noise function
export function createSeededNoise(seed: number) {
  // Simple seeded random number generator
  function seededRandom(s: number) {
    return function () {
      s = Math.sin(s) * 10000;
      return s - Math.floor(s);
    };
  }

  const random = seededRandom(seed);
  return createNoise2D(random);
}

// Multi-octave noise for more natural fog
export function fractalNoise(
  noise2D: ReturnType<typeof createNoise2D>,
  x: number,
  y: number,
  octaves: number = 4,
  persistence: number = 0.5,
  scale: number = 1
): number {
  let total = 0;
  let frequency = scale;
  let amplitude = 1;
  let maxValue = 0;

  for (let i = 0; i < octaves; i++) {
    total += noise2D(x * frequency, y * frequency) * amplitude;
    maxValue += amplitude;
    amplitude *= persistence;
    frequency *= 2;
  }

  return total / maxValue;
}
