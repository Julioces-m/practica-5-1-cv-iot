export const CONFIG = Object.freeze({
  mediapipe: {
    wasmPath: new URL("../../vendor/mediapipe/wasm", import.meta.url).href,
    modelPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
    numHands: 2,
    handednessConfidence: 0.65
  },
  camera: { width: 1280, height: 720, targetFps: 20, mirroredPreview: true },
  safety: { activationMs: 250, safetyTimeoutMs: 200, preventiveSingleFist: true },
  calibration: { durationMs: 500, minimumSamples: 5, maxDriftDegrees: 8, maxNeutralDegrees: 35 },
  gesture: { deadZoneDegrees: 12, enterDegrees: 22, maxTiltDegrees: 75, pinchEnter: 0.28, pinchExit: 0.36 }
});

