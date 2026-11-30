import test from "node:test";
import assert from "node:assert/strict";

import {
  classifyGesture,
  GESTURES
} from "../js/gesture-engine.js";
import { NeutralCalibration } from "../js/calibration.js";
import { mapGesturesToCommand } from "../js/gesture-command-mapper.js";
import { PoseTracking } from "../js/pose-tracking.js";

function makeHand({ curled = [], pinch = false } = {}) {
  const points = Array.from({ length: 21 }, () => ({
    x: 0,
    y: 0,
    z: 0
  }));

  points[0] = { x: 0, y: 0, z: 0 };

  const fingers = {
    index: [5, 6, 7, 8, 0.4, 0.5],
    middle: [9, 10, 11, 12, 0, 1],
    ring: [13, 14, 15, 16, -0.4, 0.5],
    pinky: [17, 18, 19, 20, -0.7, 0.3]
  };

  for (const [name, [mcp, pip, dip, tip, x, y]] of Object.entries(fingers)) {
    points[mcp] = { x, y, z: 0 };

    if (curled.includes(name)) {
      points[pip] = { x, y: y + 1, z: 0 };
      points[dip] = { x: x + 1, y: y + 1, z: 0 };
      points[tip] = { x: x + 2, y: y + 1, z: 0 };
    } else {
      points[pip] = { x, y: y + 1, z: 0 };
      points[dip] = { x, y: y + 2, z: 0 };
      points[tip] = { x, y: y + 3, z: 0 };
    }
  }

  points[4] = pinch
    ? { x: 0.05, y: 0, z: 0 }
    : { x: 1, y: 0, z: 0 };

  points[8] = pinch
    ? { x: 0, y: 0, z: 0 }
    : { x: 0.4, y: 3.5, z: 0 };

  return points;
}

test("reconoce una mano abierta", () => {
  const result = classifyGesture(makeHand());

  assert.equal(result.gesture, GESTURES.OPEN_PALM);
  assert.equal(result.counts.extended, 4);
});

test("reconoce un puño con cuatro dedos flexionados", () => {
  const result = classifyGesture(
    makeHand({ curled: ["index", "middle", "ring", "pinky"] })
  );

  assert.equal(result.gesture, GESTURES.FIST);
  assert.equal(result.counts.curled, 4);
});

test("reconoce una pinza", () => {
  const result = classifyGesture(makeHand({ pinch: true }));

  assert.equal(result.gesture, GESTURES.PINCH);
});

test("devuelve UNKNOWN para landmarks inválidos", () => {
  const result = classifyGesture([]);

  assert.equal(result.gesture, GESTURES.UNKNOWN);
  assert.equal(result.geometry.valid, false);
});

test("devuelve UNKNOWN ante una configuración ambigua", () => {
  const result = classifyGesture(
    makeHand({ curled: ["index", "middle"] })
  );

  assert.equal(result.gesture, GESTURES.UNKNOWN);
});

test("distingue índice y V del puño y de la palma", () => {
  assert.equal(classifyGesture(makeHand({ curled: ["middle", "ring", "pinky"] })).gesture, GESTURES.INDEX);
  assert.equal(classifyGesture(makeHand({ curled: ["ring", "pinky"] })).gesture, GESTURES.V_SIGN);
});

test("la pinza se mantiene hasta el umbral de salida", () => {
  const hand = makeHand();
  hand[4] = { ...hand[8], x: hand[8].x + 0.32 };
  assert.equal(classifyGesture(hand).gesture, GESTURES.OPEN_PALM);
  assert.equal(classifyGesture(hand, { previous: GESTURES.PINCH }).gesture, GESTURES.PINCH);
  hand[4].x += 0.05;
  assert.equal(classifyGesture(hand, { previous: GESTURES.PINCH }).gesture, GESTURES.OPEN_PALM);
});

test("los landmarks de dos índices permiten calibrar y mapear la inclinación en vista espejo", () => {
  const tracking = new PoseTracking();
  const calibration = new NeutralCalibration();
  const base = makeHand({ curled: ["middle", "ring", "pinky"] });
  const input = (handedness, degrees) => {
    const radians = degrees * Math.PI / 180;
    return {
      handedness,
      landmarks: base.map(({ x, y }) => ({
        x: 0.5 + (x * Math.cos(radians) - y * Math.sin(radians)) / 10,
        y: 0.8 - (x * Math.sin(radians) + y * Math.cos(radians)) / 10,
        z: 0
      }))
    };
  };
  calibration.begin();
  for (const now of [0, 125, 250, 375, 500]) {
    const { states, ambiguous } = tracking.observe([input("Left", 0), input("Right", 0)], 1, null);
    calibration.observe(states, now, ambiguous);
  }
  assert.deepEqual(calibration.reference, { Left: 0, Right: 0 });
  for (const [angle, command] of [[23, "SUBIR_BRAZO"], [17, "SUBIR_BRAZO"], [10, null], [-25, "BAJAR_BRAZO"]]) {
    const { states } = tracking.observe([input("Right", angle)], 1, calibration.reference);
    assert.equal(mapGesturesToCommand(states).candidateCommand, command);
  }
});
