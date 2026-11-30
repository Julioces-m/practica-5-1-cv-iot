import { CONFIG } from "./config.js";
import { CATALOG } from "./gesture-command-mapper.js";
import { previewX } from "./hand-observation.js";
import { validateLandmarks } from "./hand-geometry.js";
import { MODES } from "./lab-session.js";
import { isNeutralPose } from "./gesture-engine.js";
import { describeGestureDiagnostics, GestureDiagnosticHistory } from "./gesture-diagnostics.js";

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]
];
const SIDES = { Left: "Izquierda", Right: "Derecha", Unknown: "Lateralidad incierta" };
const COLORS = { Left: "#69e2bc", Right: "#8acfff", Unknown: "#f4cd83" };
const GESTURES = {
  OPEN_PALM: "Palma abierta",
  FIST: "Puño",
  PINCH: "Pinza",
  INDEX: "Índice extendido",
  V_SIGN: "V",
  UNKNOWN: "Gesto ambiguo"
};
const FINGERS = { thumb: "Pulgar", index: "Índice", middle: "Medio", ring: "Anular", pinky: "Meñique" };
const get = id => document.getElementById(id);

function setText(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

export class UIController {
  constructor() {
    this.video = get("cameraVideo");
    this.canvas = get("handCanvas");
    this.ctx = this.canvas.getContext("2d");
    this.container = get("cameraContainer");
    this.placeholder = get("cameraPlaceholder");
    this.console = get("eventConsole");
    this.handStatus = { Left: get("leftHandStatus"), Right: get("rightHandStatus") };
    this.geometry = { Left: get("leftGeometry"), Right: get("rightGeometry") };
    this.fps = get("fpsCounter");
    this.handCounter = get("handCounter");
    this.cameraStatus = get("cameraStatus");
    this.commandStatus = get("commandStatus");
    this.sessionState = get("sessionState");
    this.calibrationStatus = get("calibrationStatus");
    this.controlHint = get("controlHint");
    this.gestureDiagnostics = get("gestureDiagnostics");
    this.gestureDiagnosticText = get("gestureDiagnosticsCurrent");
    this.gestureDiagnosticCopyText = get("gestureDiagnosticsCopyText");
    this.gestureDiagnosticStatus = get("gestureDiagnosticsStatus");
    this.gestureDiagnosticHistory = new GestureDiagnosticHistory();
    get("copyGestureDiagnostics").addEventListener("click", () => void this.copyGestureDiagnostics());
    this.remoteFields = {
      api: get("apiStatus"), wss: get("wsStatus"), rds: get("rdsStatus"),
      auth: get("authStatus"), vehicle: get("selectedVehicle"), catalog: get("catalogStatus"),
      acceptance: get("httpAcceptance"), event: get("lastWsEvent")
    };
    this.remoteActions = {
      diagnose: get("diagnoseRemote"), login: get("remoteLogin"), logout: get("remoteLogout"),
      email: get("remoteEmail"), password: get("remotePassword"),
      local: get("selectLocal"), remote: get("selectRemote"), block: get("authBlock")
    };
    this.controls = {
      start: get("startCamera"),
      close: get("stopCamera"),
      stop: get("stopSimulation"),
      arm: get("resumeSimulation"),
      calibrate: get("calibrateNeutral")
    };
    this.container.dataset.mirrored = CONFIG.camera.mirroredPreview;
    setText(get("previewMode"), CONFIG.camera.mirroredPreview ? "Vista espejo" : "Vista directa");
    const legend = get("gestureLegend");
    for (const { id, command, label } of CATALOG) {
      const row = legend.insertRow();
      for (const value of [id, command, label]) row.insertCell().textContent = value;
    }
    get("clearConsole").addEventListener("click", () => this.console.replaceChildren());
    this.clearCamera();
    this.log("Laboratorio desarmado. Envío remoto bloqueado.");
  }

  log(message) {
    const entry = document.createElement("div");
    entry.textContent = "[" + new Date().toLocaleTimeString("es-MX") + "] " + message;
    this.console.append(entry);
    if (this.console.childElementCount > 100) this.console.firstElementChild.remove();
    this.console.scrollTop = this.console.scrollHeight;
  }

  updateGestureDiagnostics(input) {
    if (!this.gestureDiagnostics.open) return;
    const snapshot = describeGestureDiagnostics(input);
    this.gestureDiagnosticHistory.record(snapshot);
    setText(this.gestureDiagnosticText, snapshot.text);
  }

  async copyGestureDiagnostics() {
    const text = this.gestureDiagnosticHistory.exportText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      this.gestureDiagnosticCopyText.hidden = true;
      this.gestureDiagnosticCopyText.value = "";
      setText(this.gestureDiagnosticStatus, "Diagnóstico copiado.");
    } catch {
      this.gestureDiagnosticCopyText.value = text;
      this.gestureDiagnosticCopyText.hidden = false;
      this.gestureDiagnosticCopyText.focus();
      this.gestureDiagnosticCopyText.select();
      setText(this.gestureDiagnosticStatus, "Copia el texto seleccionado con Ctrl+C o Cmd+C.");
    }
  }

  setControls({ running, starting, calibration, session }) {
    setText(this.sessionState, session.mode);
    this.sessionState.dataset.active = session.armed;
    this.controls.start.disabled = running || starting;
    this.controls.close.disabled = !running;
    this.controls.calibrate.disabled = !running || calibration.collecting;
    this.controls.arm.disabled = !running || session.mode !== MODES.LOCAL ||
      !calibration.reference || !session.lastNeutral ||
      (session.controlMode === "REMOTO" && !session.canArmRemote);
    setText(this.controls.arm, session.controlMode === "LOCAL" ? "Rearmar simulación" : "Rearmar control remoto");
    this.placeholder.hidden = running;
    this.cameraStatus.dataset.active = running;
    setText(this.cameraStatus, running ? "Cámara activa" : starting ? "Iniciando cámara" : "Cámara cerrada");
    setText(this.calibrationStatus, calibration.reference ? "Calibrada · ambas manos" :
      calibration.collecting ? "Mantén ambos índices en neutral…" : "Pendiente");
  }

  renderRemote(remote, session) {
    for (const [key, element] of Object.entries(this.remoteFields)) {
      const value = remote.view[key];
      setText(element, key === "vehicle" ? "ID " + remote.config.vehicleId + " · " + value : value);
    }
    const actions = this.remoteActions;
    const isLocal = session.controlMode === "LOCAL";
    actions.local.disabled = isLocal;
    actions.remote.disabled = !remote.canArm || !isLocal;
    actions.local.setAttribute("aria-pressed", String(isLocal));
    actions.remote.setAttribute("aria-pressed", String(!isLocal));
    actions.block.hidden = remote.config.authenticationEnabled;
    actions.login.hidden = !remote.config.authenticationEnabled || remote.loggedIn;
    actions.logout.hidden = !remote.loggedIn;
    actions.diagnose.disabled = remote.view.api === "Consultando…";
    const suffix = remote.config.movementEnabled ? "" : " · Envío remoto bloqueado";
    setText(this.controlHint, "Modo " + session.controlMode + suffix);
  }

  renderSession(session, event) {
    setText(this.sessionState, session.mode);
    this.sessionState.dataset.active = session.armed;
    this.commandStatus.dataset.stop = session.stopped;
    if (event.type === "STOP") {
      setText(this.commandStatus, "DETENER · " + event.reason);
      this.log("STOP · " + event.reason + ". Rearme manual para continuar.");
    } else if (event.type === "ERROR") {
      setText(this.commandStatus, "Error de cámara o inferencia");
      this.log(event.message);
    } else if (event.type === "SIMULATED") {
      setText(this.commandStatus, event.command + " · simulado");
      this.log("Orden simulada · " + event.command);
    } else if (event.type === "HTTP_ACCEPTED") {
      setText(this.commandStatus, event.command + " · solicitado");
    } else if (session.mode === MODES.ENVIANDO) {
      setText(this.commandStatus, event.command + " · envío pendiente");
    } else if (session.armed) {
      const messages = {
        WAITING_FOR_STABILITY: "Validando estabilidad del gesto",
        WAITING_FOR_TRACKING: "Seguimiento inestable",
        WAITING_FOR_COMMAND: "Esperando un gesto válido"
      };
      setText(this.commandStatus, messages[event.reason] ??
        (event.command ? event.command + (session.controlMode === "LOCAL" ? " · simulado" : " · solicitado") :
          "Sin orden activa"));
    } else if (session.stopped) {
      if (event.type === "MODE" && !this.commandStatus.textContent.startsWith("DETENER")) {
        setText(this.commandStatus, "DETENER · rearme pendiente");
      }
    } else {
      setText(this.commandStatus, "Sin orden activa");
    }
  }

  clearCamera() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const side of ["Left", "Right"]) {
      setText(this.handStatus[side], "Sin seguimiento");
      setText(this.geometry[side], "—");
    }
    this.fpsFrames = 0;
    this.fpsStart = null;
    setText(this.fps, "FPS: 0");
    setText(this.handCounter, "Manos: 0");
  }

  drawHands(hands, states, ambiguous, now) {
    const { videoWidth: width, videoHeight: height } = this.video;
    if (!width || !height) return;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.ctx.clearRect(0, 0, width, height);
    for (const hand of hands) {
      if (!validateLandmarks(hand.landmarks)) continue;
      this.drawHand(hand, ambiguous ? null : states[hand.handedness], width, height);
    }
    for (const side of ["Left", "Right"]) {
      const state = states[side];
      setText(this.handStatus[side], state ? isNeutralPose(state) ? "Neutral" : GESTURES[state.gesture]
        : ambiguous ? "Seguimiento incierto" : "Sin seguimiento");
      setText(this.geometry[side], state?.geometry.valid ? this.formatGeometry(state) : "—");
    }
    setText(this.handCounter, "Manos: " + hands.length);
    this.fpsStart ??= now;
    this.fpsFrames++;
    const elapsed = now - this.fpsStart;
    if (elapsed >= 1000) {
      setText(this.fps, "FPS: " + Math.round(this.fpsFrames * 1000 / elapsed));
      this.fpsFrames = 0;
      this.fpsStart = now;
    }
  }

  formatGeometry({ vector, tilt, geometry }) {
    const degrees = angle => angle === null ? "—" : angle.toFixed(0) + "°";
    const jointAngles = Object.entries({ thumb: geometry.thumb, ...geometry.fingers }).map(([name, finger]) =>
      FINGERS[name] + "  " + degrees(finger.angle) + " / " + degrees(finger.distalAngle));
    return [
      "Vector 0–9  [" + [vector.x, vector.y, vector.z].map(value => value.toFixed(3)).join(", ") + "]",
      "Inclinación  " + degrees(vector.angle) + " · zona " + tilt,
      "Distancia 4–8 / 0–9  " + geometry.thumbIndexRatio.toFixed(2),
      ...jointAngles
    ].join("\n");
  }

  drawHand({ landmarks, handedness }, state, width, height) {
    const ctx = this.ctx;
    const color = COLORS[handedness] ?? COLORS.Unknown;
    const points = landmarks.map(({ x, y }) => [previewX(x, CONFIG.camera.mirroredPreview) * width, y * height]);
    ctx.lineWidth = Math.max(2, width / 290);
    ctx.lineCap = "round";
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (const [a, b] of CONNECTIONS) {
      ctx.moveTo(...points[a]);
      ctx.lineTo(...points[b]);
    }
    ctx.stroke();

    ctx.fillStyle = color;
    for (const [x, y] of points) {
      ctx.beginPath();
      ctx.arc(x, y, Math.max(2, width / 230), 0, Math.PI * 2);
      ctx.fill();
    }
    const label = SIDES[handedness] + (state
      ? " · " + (isNeutralPose(state) ? "Neutral" : GESTURES[state.gesture])
      : " · seguimiento incierto");
    const fontSize = Math.max(16, width / 42);
    ctx.font = "bold " + fontSize + "px system-ui";
    const labelWidth = ctx.measureText(label).width;
    const [x, y] = points[0];
    const labelX = Math.max(8, Math.min(x + 10, width - labelWidth - 8));
    const labelY = Math.max(fontSize + 6, Math.min(y - 12, height - 8));
    ctx.fillStyle = "#10171e";
    ctx.fillRect(labelX - 4, labelY - fontSize, labelWidth + 8, fontSize + 6);
    ctx.fillStyle = color;
    ctx.fillText(label, labelX, labelY);
  }
}

