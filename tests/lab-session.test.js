import test from "node:test";
import assert from "node:assert/strict";
import { LabSession, MODES } from "../assets/js/lab-session.js";
import { GESTURES } from "../assets/js/gesture-engine.js";

const hand = gesture => ({ gesture, tilt: 0 });
const neutral = { Right: hand(GESTURES.INDEX) };
const advance = { Right: hand(GESTURES.OPEN_PALM) };
const bothFists = { Left: hand(GESTURES.FIST), Right: hand(GESTURES.FIST) };
const reference = { Left: 0, Right: 0 };
const settle = async () => { await Promise.resolve(); };

function armSession() {
  const events = [];
  const session = new LabSession(event => events.push(event));
  session.open();
  session.frame(neutral, false, 0);
  assert.equal(session.arm(0, reference), true);
  return { session, events };
}

function stabilize(session, pose = advance, start = 10) {
  for (const now of [start, start + 125, start + 249, start + 250]) session.frame(pose, false, now);
}

test("arranca desarmado, abre en LOCAL y exige calibración y neutral recientes para armar", () => {
  const session = new LabSession();
  assert.equal(session.mode, MODES.DESARMADO);
  assert.equal(session.arm(0, reference), false);
  session.open();
  stabilize(session);
  assert.equal(session.mode, MODES.LOCAL);
  assert.equal(session.arm(260, reference), false);
  session.frame(neutral, false, 300);
  assert.equal(session.arm(300, null), false);
  assert.equal(session.arm(500, reference), false);
  assert.equal(session.arm(350, reference), true);
});

test("simula localmente tras 250 ms y bloquea duplicados incluso tras una oclusión breve", async () => {
  const { session, events } = armSession();
  stabilize(session);
  assert.equal(session.mode, MODES.ENVIANDO);
  await settle();
  assert.equal(session.mode, MODES.ARMADO);
  session.frame({}, false, 300);
  session.frame(advance, false, 400);
  session.frame(advance, false, 500);
  session.frame(advance, false, 625);
  assert.deepEqual(events.filter(event => event.type === "SIMULATED").map(event => event.command), ["AVANZAR"]);
});

test("STOP por ambos puños invalida un envío pendiente y queda bloqueado hasta el rearme manual", async () => {
  const { session, events } = armSession();
  stabilize(session);
  session.frame(bothFists, false, 261);
  session.frame(bothFists, false, 280);
  await settle();
  assert.equal(session.mode, MODES.LOCAL);
  assert.equal(events.filter(event => event.type === "SIMULATED").length, 0);
  assert.deepEqual(events.filter(event => event.type === "STOP").map(event => event.reason), ["Ambos puños"]);
  stabilize(session, advance, 300);
  assert.equal(session.arm(550, reference), false);
  session.frame(neutral, false, 575);
  assert.equal(session.arm(575, reference), true);
  stabilize(session, advance, 600);
  await settle();
  assert.equal(events.filter(event => event.type === "SIMULATED").length, 1);
});

test("STOP por botón funciona con cámara cerrada e invalida el candidato en estabilidad", () => {
  const idleEvents = [];
  const idle = new LabSession(event => idleEvents.push(event));
  idle.stop();
  assert.equal(idle.mode, MODES.DESARMADO);
  assert.equal(idleEvents[0].command, "DETENER");
  const { session, events } = armSession();
  session.frame(advance, false, 1);
  session.stop();
  assert.equal(session.controller.getState().pendingCommand, null);
  assert.equal(events.at(-1).reason, "Botón STOP");
});

test("un puño conserva el STOP preventivo aunque la otra mano pida movimiento", () => {
  const { session, events } = armSession();
  session.frame({ ...advance, Left: hand(GESTURES.FIST) }, false, 1);
  assert.equal(events.at(-1).reason, "Puño preventivo");
});

test("la pérdida de la mano activa durante 200 ms bloquea la orden de la otra", async () => {
  const { session, events } = armSession();
  stabilize(session);
  await settle();
  const otherHand = { Left: hand(GESTURES.OPEN_PALM) };
  session.frame(otherHand, false, 300);
  session.frame(otherHand, false, 499);
  assert.equal(session.mode, MODES.ARMADO);
  session.frame(otherHand, false, 500);
  assert.equal(session.mode, MODES.LOCAL);
  assert.equal(events.at(-1).reason, "Pérdida de seguimiento");
});

test("un conflicto sostenido 200 ms cancela la estabilidad y exige rearme", () => {
  const { session, events } = armSession();
  session.frame(advance, false, 10);
  const conflict = { ...advance, Left: hand(GESTURES.OPEN_PALM) };
  session.frame(conflict, false, 30);
  session.frame(conflict, false, 150);
  session.frame(advance, false, 230);
  assert.equal(session.mode, MODES.LOCAL);
  assert.equal(session.controller.getState().pendingCommand, null);
  assert.equal(events.at(-1).reason, "Gesto ambiguo");
});

test("el watchdog aplica STOP a los 200 ms sin fotogramas", () => {
  const { session, events } = armSession();
  session.frame(advance, false, 150);
  session.checkFrameTimeout(349);
  assert.equal(session.mode, MODES.ARMADO);
  session.checkFrameTimeout(350);
  assert.equal(events.at(-1).reason, "Sin fotogramas de cámara");
});

test("el fallo cancela ENVIANDO y entra en ERROR; cerrar devuelve a DESARMADO", async () => {
  const { session, events } = armSession();
  stabilize(session);
  session.fail("Modelo no disponible");
  await settle();
  assert.equal(session.mode, MODES.ERROR);
  assert.equal(events.some(event => event.type === "SIMULATED"), false);
  assert.equal(session.arm(260, reference), false);
  session.close();
  assert.equal(session.mode, MODES.DESARMADO);
});

