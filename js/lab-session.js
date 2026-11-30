import { CommandController } from "./command-controller.js";
import { CONFIG } from "./config.js";
import { GESTURES } from "./gesture-engine.js";
import { mapGesturesToCommand } from "./gesture-command-mapper.js";

export const MODES = Object.freeze({
  DESARMADO: "DESARMADO",
  LOCAL: "LOCAL",
  ARMADO: "ARMADO",
  ENVIANDO: "ENVIANDO",
  ERROR: "ERROR"
});

export class LabSession {
  mode = MODES.DESARMADO;
  controlMode = "LOCAL";
  controller = new CommandController(CONFIG.safety);
  lastFrame = null;
  lastNeutral = false;
  stopped = false;
  sourceSide = null;
  report;

  #dispatchToken = null;

  constructor(report = () => {}, transport = null) {
    this.report = report;
    this.transport = transport;
  }

  get armed() {
    return this.mode === MODES.ARMADO || this.mode === MODES.ENVIANDO;
  }

  get canArmRemote() {
    return this.transport?.canArm === true;
  }

  selectControlMode(mode) {
    if (!["LOCAL", "REMOTO"].includes(mode) ||
        (mode === "REMOTO" && !this.canArmRemote)) return false;
    if (mode === this.controlMode) return true;
    this.stop("Cambio de modo de control");
    this.controlMode = mode;
    this.report({ type: "MODE" });
    return true;
  }

  transportFault(reason, options) {
    if (this.controlMode === "REMOTO" && this.armed) this.stop(reason, options);
  }

  open() {
    this.lastFrame = null;
    this.lastNeutral = false;
    this.mode = MODES.LOCAL;
    this.report({ type: "MODE" });
  }

  close() {
    this.stop("Cámara cerrada");
    this.mode = MODES.DESARMADO;
    this.report({ type: "MODE" });
  }

  fail(message) {
    this.stop("Fallo de cámara o inferencia");
    this.mode = MODES.ERROR;
    this.report({ type: "ERROR", message });
  }

  arm(now, reference) {
    if (this.mode !== MODES.LOCAL || !reference || !this.lastNeutral ||
        (this.controlMode === "REMOTO" && !this.canArmRemote) ||
        this.lastFrame === null || now - this.lastFrame >= CONFIG.safety.safetyTimeoutMs) return false;
    this.controller.reset();
    this.stopped = false;
    this.mode = MODES.ARMADO;
    this.report({ type: "MODE" });
    return true;
  }

  stop(reason = "Botón STOP", options) {
    const duplicate = this.stopped;
    const stopRemote = this.armed && this.controlMode === "REMOTO";
    this.#dispatchToken = null;
    this.controller.manualStop();
    this.lastNeutral = false;
    this.sourceSide = null;
    this.stopped = true;
    if (this.armed) this.mode = MODES.LOCAL;
    if (!duplicate) this.report({ type: "STOP", command: "DETENER", reason });
    if (stopRemote) this.transport.stop(options);
  }

  checkFrameTimeout(now) {
    if (this.lastFrame === null || now - this.lastFrame < CONFIG.safety.safetyTimeoutMs) return;
    this.lastNeutral = false;
    if (this.armed) this.stop("Sin fotogramas de cámara");
  }

  frame(states, ambiguous, now) {
    const mapped = mapGesturesToCommand(states);
    const leftFist = mapped.leftGesture === GESTURES.FIST;
    const rightFist = mapped.rightGesture === GESTURES.FIST;
    if (!ambiguous && leftFist && rightFist) {
      this.stop("Ambos puños");
      return;
    }
    if (CONFIG.safety.preventiveSingleFist && (leftFist || rightFist)) {
      this.stop("Puño preventivo");
      return;
    }

    this.checkFrameTimeout(now);
    this.lastFrame = now;
    this.lastNeutral = !ambiguous && mapped.trackingValid &&
      Object.values(states).every(state => state.gesture === GESTURES.INDEX && state.tilt === 0);
    if (!this.armed) return;

    const sourceLost = this.sourceSide && !states[this.sourceSide];
    const event = this.controller.update({
      candidateCommand: mapped.candidateCommand,
      trackingValid: mapped.trackingValid && !sourceLost,
      ambiguous: ambiguous || mapped.ambiguous,
      now
    });

    if (event.type === "STOP") {
      const reasons = {
        TRACKING_LOST: "Pérdida de seguimiento",
        AMBIGUOUS_GESTURE: "Gesto ambiguo",
        NO_COMMAND: "Sin gesto de mando"
      };
      this.stop(reasons[event.reason] ?? event.reason);
      return;
    }

    const { activeCommand, pendingCommand, invalidSince } = this.controller.getState();
    if (invalidSince === null) this.sourceSide = activeCommand || pendingCommand
      ? mapped.sourceSide ?? this.sourceSide
      : null;

    if (this.controlMode === "LOCAL" && this.#dispatchToken &&
        (event.type !== "HOLD" || event.reason !== "COMMAND_ALREADY_ACTIVE")) {
      this.#dispatchToken = null;
      this.mode = MODES.ARMADO;
      if (event.type !== "COMMAND" && activeCommand) this.controller.cancelUncommittedCommand();
    }
    if (event.type === "COMMAND") {
      if (this.#dispatchToken) {
        this.stop("La orden anterior sigue pendiente");
        return;
      }
      const token = Symbol();
      this.#dispatchToken = token;
      this.mode = MODES.ENVIANDO;
      this.report({ type: "MODE", command: event.command });
      if (this.controlMode === "REMOTO") {
        this.transport.dispatch(event.command).then(() => {
          if (this.#dispatchToken !== token) return;
          this.#dispatchToken = null;
          this.mode = MODES.ARMADO;
          this.report({ type: "HTTP_ACCEPTED", command: event.command });
        }).catch(() => {
          if (this.#dispatchToken === token) this.stop("Fallo de envío REST");
        });
        return;
      }
      queueMicrotask(() => {
        if (this.#dispatchToken !== token) return;
        this.#dispatchToken = null;
        this.mode = MODES.ARMADO;
        this.report({ type: "SIMULATED", command: event.command });
      });
    } else {
      if (!this.#dispatchToken || this.controlMode === "LOCAL") this.report(event);
    }
  }
}

