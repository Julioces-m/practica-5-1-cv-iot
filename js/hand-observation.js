import { validateLandmarks } from "./hand-geometry.js";

export const SIDES = Object.freeze(["Left", "Right"]);

export function normalizeHandedness(category, { mirroredInput = false, minimumScore = 0.65 } = {}) {
  const side = category?.categoryName;
  if (!SIDES.includes(side) || !Number.isFinite(category.score) || category.score < minimumScore) {
    return "Unknown";
  }
  return mirroredInput ? SIDES[1 - SIDES.indexOf(side)] : side;
}

export function indexHands(hands) {
  const states = {};
  let ambiguous = false;
  for (const hand of hands) {
    const side = hand.handedness;
    if (!SIDES.includes(side) || states[side] || !validateLandmarks(hand.landmarks)) {
      ambiguous = true;
      continue;
    }
    states[side] = hand;
  }
  return { states, ambiguous };
}

export function previewX(x, mirrored) {
  return mirrored ? 1 - x : x;
}

