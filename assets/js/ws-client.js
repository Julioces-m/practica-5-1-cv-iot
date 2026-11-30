import { REMOTE_CONFIG } from "./remote-config.js";

const EVENT_TYPE = /^[a-z][a-z0-9_]{0,63}$/;

export function positiveId(value) {
  if (typeof value === "string" && /^[1-9][0-9]*$/.test(value)) value = Number(value);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

export function parsePanelMessage(raw, vehicleId) {
  if (typeof raw !== "string" || raw.length > 65536) return null;
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data?.tipo_evento !== "string" || !EVENT_TYPE.test(data.tipo_evento)) return null;
  const type = data.tipo_evento;
  const id = positiveId(data.vehiculo_id);
  if (type === "autenticacion_exitosa") {
    return { type, authorized: data.rol_conexion === "panel" &&
      (data.vehiculo_id === undefined || id === vehicleId), vehicleId: id };
  }
  if (id === null) return null;
  if (id !== vehicleId) return { foreignVehicle: true };

  const code = positiveId(data.codigo);
  if (type === "movimiento_individual" && (!code || typeof data.comando !== "string")) return null;
  return {
    type,
    vehicleId: id,
    code,
    timestamp: typeof data.timestamp === "string" && Number.isFinite(Date.parse(data.timestamp)) ? data.timestamp : null
  };
}

export class VehicleSocket {
  state = "DISCONNECTED";
  #generation = 0;
  #socket = null;
  #timer = null;
  #retry = 0;

  constructor({ config = REMOTE_CONFIG, getAccessToken, onState, onEvent, onInvalid,
    createSocket = url => new WebSocket(url) }) {
    if (new URL(config.wssUrl).protocol !== "wss:") throw new TypeError("El panel requiere WSS");
    this.config = config;
    this.getAccessToken = getAccessToken;
    this.onState = onState;
    this.onEvent = onEvent;
    this.onInvalid = onInvalid;
    this.createSocket = createSocket;
  }

  #report(state) {
    this.state = state;
    this.onState(state);
  }

  connect() {
    if (!this.config.authenticationEnabled || this.state !== "DISCONNECTED") return false;
    this.#retry = 0;
    void this.#open();
    return true;
  }

  disconnect() {
    this.#resetSocket();
    this.#report("DISCONNECTED");
  }

  #resetSocket() {
    this.#generation++;
    clearTimeout(this.#timer);
    this.#socket?.close();
    this.#socket = null;
  }

  #failure(generation, state, retry) {
    if (generation !== this.#generation) return;
    this.#resetSocket();
    const delay = this.config.reconnectDelays[this.#retry];
    if (retry && delay !== undefined) {
      this.#retry++;
      this.#report("RETRYING");
      this.#timer = setTimeout(() => void this.#open(), delay);
    } else {
      this.#report(state);
    }
  }

  async #open() {
    const generation = ++this.#generation;
    this.#report("CONNECTING");
    let token;
    try {
      token = await this.getAccessToken();
      if (typeof token !== "string" || !token) throw new Error();
    } catch (error) {
      const retry = ["NETWORK", "TIMEOUT"].includes(error?.code);
      this.#failure(generation, retry ? "ERROR" : "UNAUTHORIZED", retry);
      return;
    }
    if (generation !== this.#generation) return;

    try {
      const socket = this.createSocket(this.config.wssUrl);
      this.#socket = socket;
      this.#timer = setTimeout(() => this.#failure(generation, "ERROR", true), this.config.timeoutMs);
      socket.onopen = () => {
        if (generation !== this.#generation) return;
        this.#report("AUTHENTICATING");
        try {
          socket.send(JSON.stringify({ tipo_evento: "autenticacion_panel", token }));
        } catch {
          this.#failure(generation, "ERROR", true);
        } finally {
          token = null;
        }
      };
      socket.onmessage = ({ data }) => {
        if (generation !== this.#generation) return;
        const event = parsePanelMessage(data, this.config.vehicleId);
        if (!event) {
          this.onInvalid();
          return;
        }
        if (event.foreignVehicle) return;
        if (event.type === "autenticacion_exitosa") {
          if (this.state !== "AUTHENTICATING" || !event.authorized) {
            this.#failure(generation, "UNAUTHORIZED", false);
            return;
          }
          clearTimeout(this.#timer);
          this.#retry = 0;
          this.#report("AUTHENTICATED");
        }
        if (this.state === "AUTHENTICATED") this.onEvent({ ...event, receivedAt: new Date().toISOString() });
      };
      socket.onerror = () => {
        // El cierre aporta el código de política 1008. Si no llega, agotamos la espera.
        if (generation !== this.#generation) return;
        this.#report("ERROR");
        clearTimeout(this.#timer);
        this.#timer = setTimeout(() => this.#failure(generation, "ERROR", true), this.config.timeoutMs);
      };
      socket.onclose = ({ code }) => {
        const unauthorized = code === 1008;
        this.#failure(generation, unauthorized ? "UNAUTHORIZED" : "DISCONNECTED", !unauthorized);
      };
    } catch {
      this.#failure(generation, "ERROR", true);
    }
  }
}

