// RIGVERSE — 3D placeholder layout
// Components and accessories are stored with position [0, 0, 0] until real GLB mount
// points exist, so the canvas needs a default arrangement or every part would stack
// on the origin (and the exploded view would have no direction to push them in).

import { ComponentCategory } from '@shared/types';

export type Vec3 = [number, number, number];

/** The point parts fly away from in the exploded view. */
export const EXPLODE_CENTER: Vec3 = [0, 0.65, 0];
export const EXPLODE_DISTANCE = 1.6;

// 4 x 2 grid facing the default camera.
export const DEFAULT_COMPONENT_POSITIONS: Record<ComponentCategory, Vec3> = {
  [ComponentCategory.CPU]: [-1.2, 1.1, 0],
  [ComponentCategory.GPU]: [-0.4, 1.1, 0],
  [ComponentCategory.MOTHERBOARD]: [0.4, 1.1, 0],
  [ComponentCategory.RAM]: [1.2, 1.1, 0],
  [ComponentCategory.STORAGE]: [-1.2, 0.2, 0],
  [ComponentCategory.CASE]: [-0.4, 0.2, 0],
  [ComponentCategory.PSU]: [0.4, 0.2, 0],
  [ComponentCategory.COOLING]: [1.2, 0.2, 0],
};

const isOrigin = (v: Vec3) => v[0] === 0 && v[1] === 0 && v[2] === 0;

/** Use the stored position unless it is missing or still the untouched origin default. */
export function resolvePosition(stored: Vec3 | undefined, fallback: Vec3): Vec3 {
  return !stored || isOrigin(stored) ? fallback : stored;
}

/** Accessories sit in a row in front of and below the component grid. */
export function accessoryFallbackPosition(index: number, count: number): Vec3 {
  return [(index - (count - 1) / 2) * 0.75, -0.45, 0.6];
}

/** Where a part should be for a given explosion progress (0 = assembled, 1 = exploded). */
export function explodedPosition(base: Vec3, progress: number): Vec3 {
  const dx = base[0] - EXPLODE_CENTER[0];
  const dy = base[1] - EXPLODE_CENTER[1];
  const dz = base[2] - EXPLODE_CENTER[2];
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
  const k = (EXPLODE_DISTANCE * progress) / len;
  return [base[0] + dx * k, base[1] + dy * k, base[2] + dz * k];
}
