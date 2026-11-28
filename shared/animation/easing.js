/**
 * Mathematical easing curves and interpolation helpers for RAF/Canvas/SVG motion.
 */

/**
 * Clamp t cleanly to [0, 1].
 * @param {number} t
 * @returns {number}
 */
function unit(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t;
}

export const easings = {
  linear(t) {
    return unit(t);
  },

  easeOutCubic(t) {
    const x = unit(t);
    return 1 - Math.pow(1 - x, 3);
  },

  easeInOutCubic(t) {
    const x = unit(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  },

  easeOutQuint(t) {
    const x = unit(t);
    return 1 - Math.pow(1 - x, 5);
  },

  easeOutExpo(t) {
    const x = unit(t);
    return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
  },

  /** Restrained overshoot for settled physical swaps without cartoon wobble. */
  easeOutBackSoft(t) {
    const x = unit(t);
    const c1 = 1.1;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }
};

/**
 * Create an analytical damped-spring easing curve f(t) mapping [0, 1] -> [0, ~1]
 * with exact boundary values f(0) = 0 and f(1) = 1.
 *
 * @param {object} [options]
 * @param {number} [options.stiffness=260]
 * @param {number} [options.damping=26]
 * @param {number} [options.mass=1]
 * @param {number} [options.durationSec=0.55]
 * @returns {(t: number) => number}
 */
export function createSpringEasing(options = {}) {
  const stiffness = Math.max(1, Number(options.stiffness ?? 260));
  const damping = Math.max(0.1, Number(options.damping ?? 26));
  const mass = Math.max(0.1, Number(options.mass ?? 1));
  const durationSec = Math.max(0.05, Number(options.durationSec ?? 0.55));

  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));

  function evalRaw(time) {
    if (time <= 0) return 0;
    if (zeta < 1 - 1e-6) {
      const sq = Math.sqrt(1 - zeta * zeta);
      const wd = w0 * sq;
      const env = Math.exp(-zeta * w0 * time);
      return 1 - env * (Math.cos(wd * time) + (zeta / sq) * Math.sin(wd * time));
    }
    if (Math.abs(zeta - 1) <= 1e-6) {
      return 1 - Math.exp(-w0 * time) * (1 + w0 * time);
    }
    const sq = Math.sqrt(zeta * zeta - 1);
    const r1 = -w0 * (zeta - sq);
    const r2 = -w0 * (zeta + sq);
    return 1 - (r2 * Math.exp(r1 * time) - r1 * Math.exp(r2 * time)) / (r2 - r1);
  }

  const endValue = evalRaw(durationSec) || 1;
  return (t) => {
    const x = unit(t);
    if (x === 0) return 0;
    if (x === 1) return 1;
    return evalRaw(x * durationSec) / endValue;
  };
}

/** Named spring presets tuned for editorial DSA motion graphics. */
export const springs = {
  snappy: createSpringEasing({ stiffness: 320, damping: 34, durationSec: 0.48 }),
  swap: createSpringEasing({ stiffness: 250, damping: 21, durationSec: 0.56 }),
  settle: createSpringEasing({ stiffness: 210, damping: 26, durationSec: 0.55 })
};

/**
 * Linear interpolation between two scalars.
 * @param {number} a
 * @param {number} b
 * @param {number} t
 * @returns {number}
 */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Linear interpolation between two 2D points.
 * @param {{ x: number, y: number }} p1
 * @param {{ x: number, y: number }} p2
 * @param {number} t
 * @returns {{ x: number, y: number }}
 */
export function lerpPoint(p1, p2, t) {
  return {
    x: lerp(p1.x, p2.x, t),
    y: lerp(p1.y, p2.y, t)
  };
}

/**
 * Quadratic Bezier point at t in [0, 1] — useful for swap arcs and curved pointers.
 * @param {{ x: number, y: number }} p0
 * @param {{ x: number, y: number }} control
 * @param {{ x: number, y: number }} p1
 * @param {number} t
 * @returns {{ x: number, y: number }}
 */
export function quadBezierPoint(p0, control, p1, t) {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * control.x + t * t * p1.x,
    y: u * u * p0.y + 2 * u * t * control.y + t * t * p1.y
  };
}
