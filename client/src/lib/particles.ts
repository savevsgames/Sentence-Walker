export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  opacity: number;
  color: string;
  life: number;
  maxLife: number;
};

export function createParticle(
  width: number,
  height: number,
  colors: string[]
): Particle {
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    vx: (Math.random() - 0.5) * 0.3,
    vy: (Math.random() - 0.5) * 0.3 - 0.1, // slight upward drift
    size: Math.random() * 3 + 1,
    opacity: Math.random() * 0.5 + 0.2,
    color: colors[Math.floor(Math.random() * colors.length)],
    life: 0,
    maxLife: Math.random() * 500 + 300,
  };
}

export function updateParticle(
  particle: Particle,
  width: number,
  height: number,
  directionBias?: { x: number; y: number }
): void {
  // Apply direction bias if provided
  if (directionBias) {
    particle.vx += directionBias.x * 0.01;
    particle.vy += directionBias.y * 0.01;
  }

  // Apply velocity with damping
  particle.x += particle.vx;
  particle.y += particle.vy;
  particle.vx *= 0.99;
  particle.vy *= 0.99;

  // Update life
  particle.life++;

  // Fade based on life
  const lifeRatio = particle.life / particle.maxLife;
  if (lifeRatio < 0.1) {
    particle.opacity = lifeRatio * 10 * 0.5;
  } else if (lifeRatio > 0.8) {
    particle.opacity = (1 - lifeRatio) * 5 * 0.5;
  }

  // Wrap around edges
  if (particle.x < 0) particle.x = width;
  if (particle.x > width) particle.x = 0;
  if (particle.y < 0) particle.y = height;
  if (particle.y > height) particle.y = 0;
}

export function shouldRecycleParticle(particle: Particle): boolean {
  return particle.life >= particle.maxLife;
}
