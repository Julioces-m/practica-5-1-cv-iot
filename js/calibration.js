import { CONFIG } from "./config.js";
import { SIDES } from "./hand-observation.js";
import { GESTURES } from "./gesture-engine.js";

export function palmVector(landmarks, aspect = 1, mirrored = true) {
  const [wrist, middle] = [landmarks[0], landmarks[9]];
  const x = (middle.x - wrist.x) * aspect * (mirrored ? -1 : 1);
  const y = middle.y - wrist.y;
  const z = ((middle.z ?? 0) - (wrist.z ?? 0)) * aspect;
  const length = Math.hypot(x, y, z);
  const angle = Math.hypot(x, y) > 1e-6 ? Math.atan2(x, -y) * 180 / Math.PI : null;
  return { x, y, z, length, angle };
}

export function tiltFromNeutral(angle, neutral) {
  return ((angle - neutral + 540) % 360) - 180;
}

export function tiltWithHysteresis(delta, previous, config = CONFIG.gesture) {
  if (delta >= config.enterDegrees || (previous === 1 && delta > config.deadZoneDegrees)) return 1;
  if (delta <= -config.enterDegrees || (previous === -1 && delta < -config.deadZoneDegrees)) return -1;
  return 0;
}

export class NeutralCalibration {
  reference = null;
  collecting = false;

  constructor(options = CONFIG.calibration) {
    this.options = options;
    this.reset();
  }

  reset() {
    this.reference = null;
    this.collecting = false;
    this.clearSamples();
  }

  clearSamples() {
    this.samples = [];
    this.since = null;
  }

  begin() {
    this.reset();
    this.collecting = true;
  }

  observe(states, now, ambiguous = false) {
    if (!this.collecting) return this.reference;
    const sample = SIDES.map(side => states[side]?.vector?.angle);
    const upright = !ambiguous && SIDES.every((side, index) =>
      states[side]?.gesture === GESTURES.INDEX && Number.isFinite(sample[index]) &&
      Math.abs(sample[index]) <= this.options.maxNeutralDegrees
    );
    if (!upright) {
      this.clearSamples();
      return null;
    }

    if (this.samples.length && sample.some((angle, index) =>
      Math.abs(angle - this.samples[0][index]) > this.options.maxDriftDegrees
    )) this.clearSamples();

    this.since ??= now;
    this.samples.push(sample);
    if (now - this.since < this.options.durationMs || this.samples.length < this.options.minimumSamples) return null;

    this.reference = Object.fromEntries(SIDES.map((side, index) => [
      side, this.samples.reduce((sum, entry) => sum + entry[index], 0) / this.samples.length
    ]));
    this.collecting = false;
    this.clearSamples();
    return this.reference;
  }
}

