import { CONFIG } from "./config.js";
import { palmVector, tiltFromNeutral, tiltWithHysteresis } from "./calibration.js";
import { classifyGesture, GESTURES } from "./gesture-engine.js";
import { indexHands, SIDES } from "./hand-observation.js";
import { validateLandmarks } from "./hand-geometry.js";

export class PoseTracking {
  previous = {};

  reset() {
    this.previous = {};
  }

  observe(hands, aspect, reference) {
    const { states: indexed, ambiguous } = indexHands(hands);
    if (ambiguous) this.reset();
    const states = {};
    for (const side of SIDES) {
      const hand = indexed[side];
      if (!hand) continue;
      const geometryPoints = validateLandmarks(hand.worldLandmarks)
        ? hand.worldLandmarks
        : hand.landmarks.map(({ x, y, z }) => ({ x: x * aspect, y, z: (z ?? 0) * aspect }));
      const state = classifyGesture(geometryPoints, { previous: this.previous[side]?.gesture });
      state.vector = palmVector(hand.landmarks, aspect, CONFIG.camera.mirroredPreview);
      state.tilt = 0;
      if (state.gesture === GESTURES.INDEX) {
        const { angle } = state.vector;
        if (angle === null || Math.abs(angle) > CONFIG.gesture.maxTiltDegrees) {
          state.gesture = GESTURES.UNKNOWN;
        } else if (Number.isFinite(reference?.[side])) {
          state.tilt = tiltWithHysteresis(tiltFromNeutral(angle, reference[side]), this.previous[side]?.tilt);
        }
      }
      states[side] = state;
    }
    this.previous = ambiguous ? {} : states;
    return { states, ambiguous };
  }
}

