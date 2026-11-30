import { CameraController } from "./camera.js";
import { HandTracker } from "./hand-tracker.js";
import { UIController } from "./ui.js";
import { LabSession } from "./lab-session.js";
import { NeutralCalibration } from "./calibration.js";
import { PoseTracking } from "./pose-tracking.js";
import { CONFIG } from "./config.js";
import { RemoteControl } from "./remote-control.js";

const ui = new UIController();
const camera = new CameraController(ui.video);
const calibration = new NeutralCalibration();
const poses = new PoseTracking();
const remote = new RemoteControl({
  render: message => {
    ui.renderRemote(remote, session);
    if (message) ui.log(message);
    syncControls();
  },
  onFault: (reason, options) => session.transportFault(reason, options)
});
const session = new LabSession(event => {
  ui.renderSession(session, event);
  ui.renderRemote(remote, session);
}, remote);
let tracker = null;
let starting = false;
let lastFrame = null;
let lastObservation = null;
let pageGeneration = 0;
let frameTimer = null;

function syncControls() {
  ui.setControls({ running: camera.running, starting, calibration, session });
  ui.updateGestureDiagnostics({ observation: lastObservation, session, calibration, running: camera.running });
}

function clearTracking() {
  clearTimeout(frameTimer);
  frameTimer = null;
  tracker?.close();
  tracker = null;
  calibration.reset();
  poses.reset();
  lastFrame = null;
  lastObservation = null;
  ui.clearCamera();
}

function cameraError(error) {
  camera.stop();
  clearTracking();
  session.fail(error instanceof Error ? error.message : String(error));
  syncControls();
}

function onFrame(video, now) {
  if (document.hidden) return;
  clearTimeout(frameTimer);
  if (lastFrame !== null && now - lastFrame >= CONFIG.safety.safetyTimeoutMs) {
    calibration.clearSamples();
    poses.reset();
  }
  lastFrame = now;
  frameTimer = setTimeout(onMissingFrame, CONFIG.safety.safetyTimeoutMs);

  const hands = tracker.detect(video, now);
  const diagnose = ui.gestureDiagnostics.open;
  lastObservation = poses.observe(hands, video.videoWidth / video.videoHeight, calibration.reference, { diagnose });
  const { states, ambiguous, observations } = lastObservation;
  const wasCollecting = calibration.collecting;
  calibration.observe(states, now, ambiguous);
  if (wasCollecting && calibration.reference) ui.log("Referencia neutral capturada para ambas manos.");

  session.frame(states, ambiguous, now, observations.filter(hand => hand.issue).map(hand => hand.issue));
  ui.drawHands(hands, states, ambiguous, now);
  syncControls();
}

function onMissingFrame() {
  const now = performance.now();
  const remaining = CONFIG.safety.safetyTimeoutMs - (now - lastFrame);
  if (remaining > 0) {
    frameTimer = setTimeout(onMissingFrame, remaining);
    return;
  }
  frameTimer = null;
  lastObservation = null;
  poses.reset();
  calibration.clearSamples();
  session.checkFrameTimeout(now);
  ui.clearCamera();
  syncControls();
}

ui.controls.start.addEventListener("click", async () => {
  if (starting || camera.running) return;
  starting = true;
  const generation = pageGeneration;
  syncControls();
  ui.log("Cargando MediaPipe Hand Landmarker.");
  try {
    tracker = new HandTracker();
    await tracker.initialize();
    if (generation !== pageGeneration) {
      clearTracking();
      return;
    }
    await camera.start(onFrame, cameraError);
    if (generation !== pageGeneration) {
      camera.stop();
      clearTracking();
      return;
    }
    session.open();
    ui.log("Cámara activa. Calibra ambas manos para habilitar el rearme.");
  } catch (error) {
    cameraError(error);
  } finally {
    starting = false;
    syncControls();
  }
});

ui.controls.close.addEventListener("click", () => {
  camera.stop();
  clearTracking();
  session.close();
  syncControls();
});

ui.controls.stop.addEventListener("click", () => {
  session.stop();
  if (calibration.collecting) calibration.reset();
  poses.reset();
  syncControls();
});

ui.controls.calibrate.addEventListener("click", () => {
  if (session.armed) session.stop("Recalibración");
  poses.reset();
  calibration.begin();
  syncControls();
});

ui.controls.arm.addEventListener("click", () => {
  if (!document.hidden && session.arm(performance.now(), calibration.reference)) {
    ui.log("Control " + session.controlMode + " armado manualmente.");
  }
  syncControls();
});

ui.gestureDiagnostics.addEventListener("toggle", syncControls);
document.getElementById("clearGestureDiagnostics").addEventListener("click", () => {
  ui.gestureDiagnosticHistory.clear(session.lastStop);
  ui.gestureDiagnosticCopyText.hidden = true;
  ui.gestureDiagnosticCopyText.value = "";
  ui.gestureDiagnosticStatus.textContent = "Historial limpiado.";
  syncControls();
});

const { diagnose, login, logout, email, password, local, remote: remoteButton } = ui.remoteActions;
diagnose.addEventListener("click", () => void remote.diagnose());
login.addEventListener("submit", async event => {
  event.preventDefault();
  const secret = password.value;
  password.value = "";
  login.querySelector("button").disabled = true;
  try {
    await remote.login(email.value.trim(), secret);
  } finally {
    login.querySelector("button").disabled = false;
  }
});
logout.addEventListener("click", () => void remote.logout());
local.addEventListener("click", () => {
  session.selectControlMode("LOCAL");
  syncControls();
});
remoteButton.addEventListener("click", () => {
  session.selectControlMode("REMOTO");
  syncControls();
});

window.addEventListener("offline", () => session.transportFault("Conexión de red perdida"));

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return;
  if (camera.running) session.stop("Pestaña oculta");
  clearTimeout(frameTimer);
  frameTimer = null;
  calibration.clearSamples();
  poses.reset();
  syncControls();
});

window.addEventListener("pagehide", () => {
  pageGeneration++;
  if (camera.running) {
    camera.stop();
    clearTracking();
    session.close();
    syncControls();
  }
});

ui.renderRemote(remote, session);
syncControls();

