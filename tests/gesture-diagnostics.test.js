import test from "node:test";
import assert from "node:assert/strict";
import { NeutralCalibration, screenVector } from "../assets/js/calibration.js";
import { GestureDiagnosticHistory, describeGestureDiagnostics } from "../assets/js/gesture-diagnostics.js";
import { GESTURES } from "../assets/js/gesture-engine.js";
import { mapGesturesToCommand } from "../assets/js/gesture-command-mapper.js";
import { LabSession, MODES } from "../assets/js/lab-session.js";
import { PoseTracking } from "../assets/js/pose-tracking.js";

const neutral = { gesture: GESTURES.INDEX, tilt: 0 };
const palm = { gesture: GESTURES.OPEN_PALM };
const reference = { Left: 0, Right: 0 };

function armedSession() {
  const session = new LabSession();
  session.open();
  session.frame({ Right: neutral, Left: neutral }, false, 0);
  assert.equal(session.arm(0, reference), true);
  return session;
}

test("un índice centrado queda fuera de las órdenes aunque una regla intente asignarlo", () => {
  const gestures = { Left: neutral, Right: palm };
  const catalog = [
    { side: "Left", gesture: GESTURES.INDEX, tilt: 0, command: "ABRIR_PALA" },
    { side: "Right", gesture: GESTURES.OPEN_PALM, command: "AVANZAR" }
  ];
  const mapped = mapGesturesToCommand(gestures, catalog);
  assert.deepEqual(mapped.candidates, [{ side: "Right", command: "AVANZAR" }]);
  assert.equal(mapped.candidateCommand, "AVANZAR");
  assert.deepEqual(mapped.ambiguityReasons, []);
});

test("ambas manos neutrales y luego un solo gesto válido respetan los 250 ms", () => {
  const session = armedSession();
  for (const now of [100, 200, 300]) session.frame({ Right: neutral, Left: neutral }, false, now);
  assert.equal(session.mode, MODES.ARMADO);
  assert.equal(session.lastDecision.command, null);
  assert.equal(session.lastStop, null);
  for (const now of [310, 430, 559]) session.frame({ Right: palm }, false, now);
  assert.equal(session.lastDecision.stabilityMs, 249);
  assert.equal(session.controller.getState().activeCommand, null);
  session.frame({ Right: palm }, false, 560);
  assert.equal(session.lastDecision.stabilityMs, 250);
  assert.equal(session.controller.getState().activeCommand, "AVANZAR");
});

test("dos órdenes incompatibles conservan sus candidatos y provocan STOP a los 200 ms", () => {
  const session = armedSession();
  const gestures = { Left: palm, Right: palm };
  session.frame(gestures, false, 1);
  session.frame(gestures, false, 150);
  session.frame(gestures, false, 200);
  assert.equal(session.lastDecision.command, null);
  assert.equal(session.lastDecision.invalidMs, 199);
  assert.equal(session.mode, MODES.ARMADO);
  session.frame(gestures, false, 201);
  assert.equal(session.lastDecision.invalidMs, 200);
  assert.equal(session.lastStop.reason, "Gesto ambiguo");
  assert.match(session.lastStop.detail, /IZQUIERDA \(izquierda\)/);
  assert.match(session.lastStop.detail, /AVANZAR \(derecha\)/);
});

test("conserva la causa inicial de la ambigüedad aunque el último fotograma se recupere", () => {
  const session = armedSession();
  const gestures = { Left: { gesture: GESTURES.UNKNOWN, reason: "Dedos fuera del catálogo" }, Right: palm };
  session.frame(gestures, false, 1);
  session.frame(gestures, false, 120);
  session.frame({ Left: neutral, Right: palm }, false, 201);
  assert.equal(session.mode, MODES.LOCAL);
  assert.equal(session.lastDecision.ambiguity.length, 0);
  assert.equal(session.lastStop.detail, "Mano izquierda: Dedos fuera del catálogo");
});

test("STOP preventivo gana al candidato de la otra mano", () => {
  const session = armedSession();
  session.frame({ Left: { gesture: GESTURES.FIST }, Right: palm }, false, 1);
  assert.equal(session.lastDecision.command, "DETENER");
  assert.equal(session.lastStop.reason, "Puño preventivo");
  assert.equal(session.lastStop.detail, "Puño en mano izquierda");
  assert.equal(session.controller.getState().activeCommand, null);
});

test("la dirección 5–8 invierte el signo en espejo y conserva el ángulo vertical", () => {
  const from = { x: 0.2, y: 0.7 };
  const to = { x: 0.3, y: 0.4 };
  const direct = screenVector(from, to, 16 / 9, false);
  const mirror = screenVector(from, to, 16 / 9, true);
  assert.equal(mirror.angle, -direct.angle);
  assert.equal(mirror.y, direct.y);
  assert.ok(direct.angle > 25 && direct.angle < 35);
  assert.equal(screenVector(from, from, 1, true).angle, null);
});

test("distingue lateralidad de baja confianza, repetida y puntos no válidos", () => {
  const points = Array.from({ length: 21 }, (_, i) => ({ x: i / 25, y: 0.5 }));
  const tracks = new PoseTracking();
  const hand = { handedness: "Left", rawHandedness: "Left", handednessScore: 0.99, landmarks: points };
  const { ambiguous, observations, states } = tracks.observe([
    hand,
    { ...hand, handedness: "Unknown", handednessScore: 0.52 }
  ], 1, null, { diagnose: true });
  assert.equal(ambiguous, true);
  assert.deepEqual(Object.keys(states), ["Left"]);
  assert.equal(observations[1].score, 0.52);
  assert.match(observations[1].issue, /por debajo del mínimo/);
  assert.equal(observations[1].points, 21);
  const duplicate = tracks.observe([hand, hand], 1, null, { diagnose: true });
  assert.match(duplicate.observations[1].issue, /Dos detecciones/);
  const bad = tracks.observe([{ ...hand, landmarks: points.slice(1) }], 1, null, { diagnose: true });
  assert.match(bad.observations[0].issue, /21 puntos finitos/);
});

test("la calibración explica la causa del reinicio y confirma la pose neutral", () => {
  const calibration = new NeutralCalibration();
  calibration.begin();
  const sample = { gesture: GESTURES.INDEX, vector: { angle: 2 } };
  calibration.observe({ Right: sample }, 0);
  assert.equal(calibration.feedback, "Falta la mano izquierda");
  calibration.observe({ Right: sample, Left: { ...sample, vector: { angle: 40 } } }, 100);
  assert.match(calibration.feedback, /fuera de ±35/);
  for (const now of [200, 300, 400, 500, 700]) {
    calibration.observe({ Right: sample, Left: sample }, now);
  }
  assert.deepEqual(calibration.reference, { Left: 2, Right: 2 });
  assert.equal(calibration.feedback, "Referencia guardada para ambas manos");
});

test("la copia preserva el último STOP y excluye datos crudos del fotograma", () => {
  const session = armedSession();
  const history = new GestureDiagnosticHistory();
  session.frame({ Left: { gesture: GESTURES.FIST }, Right: palm }, false, 1);
  const calibration = new NeutralCalibration();
  const args = { session, calibration, running: true };
  history.record(describeGestureDiagnostics({
    ...args,
    observation: { observations: [{ side: "Left", rawSide: "Left", score: 0.99, points: 21, issue: null,
      state: { gesture: GESTURES.FIST, geometry: { valid: false }, reason: "Dedos flexionados" },
      landmarks: ["no copiar"], cameraDeviceId: "no copiar", frames: ["no copiar"] }] }
  }));
  session.frame({ Left: neutral, Right: neutral }, false, 40);
  history.record(describeGestureDiagnostics({ ...args, observation: { observations: [] } }));
  const output = history.exportText();
  assert.match(output, /CONTEXTO DEL ÚLTIMO STOP/);
  assert.match(output, /Puño preventivo · Puño en mano izquierda/);
  assert.match(output, /confianza 0.990/);
  assert.doesNotMatch(output, /no copiar|cameraDeviceId/);
});

