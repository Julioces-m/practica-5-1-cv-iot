import { ApiClient, ApiError } from "./api-client.js";
import { CATALOG } from "./gesture-command-mapper.js";
import { REMOTE_CONFIG } from "./remote-config.js";
import { positiveId, VehicleSocket } from "./ws-client.js";

export function verifiedCatalog(rows, vehicleId) {
  if (!Array.isArray(rows)) throw new ApiError("CONTRACT", "El catálogo no es una lista");
  const commands = new Map();
  for (const { id, command } of CATALOG) {
    const expected = id === 3 || id === 4 ? "GIRAR_" + command : command;
    const matches = rows.filter(row => positiveId(row?.codigo) === id);
    if (matches.length !== 1) continue;
    const row = matches[0];
    const serverId = positiveId(row.id_comando);
    if (!serverId || ![true, 1, "1"].includes(row.activo) ||
        (row.id_vehiculo !== undefined && positiveId(row.id_vehiculo) !== vehicleId) ||
        typeof row.nombre !== "string" || row.nombre.trim().toUpperCase() !== expected) continue;
    commands.set(command, { code: id, serverId, name: row.nombre });
  }
  return commands;
}

export class RemoteControl {
  view = {
    api: "SIN VERIFICAR", wss: "SIN VERIFICAR", rds: "SIN VERIFICAR",
    auth: "Sin sesión", vehicle: "Pendiente", catalog: "Pendiente",
    acceptance: "Sin solicitudes", event: "Sin eventos recibidos"
  };
  #generation = 0;
  #commands = new Map();
  #authenticated = false;
  #vehicleValid = false;
  #socketVehicle = false;
  #stopPending = null;
  #healthRequest = null;

  constructor({ config = REMOTE_CONFIG, api = new ApiClient({ config }), createSocket, render, onFault }) {
    this.config = config;
    this.api = api;
    this.render = render;
    this.onFault = onFault;
    this.socket = new VehicleSocket({
      config, createSocket,
      getAccessToken: () => api.renew(),
      onState: state => {
        if (state !== "AUTHENTICATED") this.#socketVehicle = false;
        this.view.wss = {
          DISCONNECTED: "Desconectado", CONNECTING: "Conectando",
          AUTHENTICATING: "Transporte abierto · autenticando", AUTHENTICATED: "Sesión de panel autenticada",
          UNAUTHORIZED: "Autenticación rechazada", RETRYING: "Reconexión pendiente", ERROR: "Error de conexión"
        }[state];
        if (["ERROR", "RETRYING", "UNAUTHORIZED", "DISCONNECTED"].includes(state)) {
          this.onFault("Canal WSS no disponible");
        }
        this.render();
      },
      onEvent: event => {
        if (event.vehicleId === config.vehicleId) this.#socketVehicle = true;
        const code = event.code ? " · código " + event.code : "";
        const vehicle = event.vehicleId ? " · vehículo " + event.vehicleId : "";
        this.view.event = event.receivedAt + " · " + event.type + vehicle + code;
        this.render("WSS · " + event.type + vehicle + code);
      },
      onInvalid: () => this.render("WSS · mensaje descartado por formato no reconocido")
    });
  }

  get loggedIn() {
    return this.#authenticated;
  }

  get canArm() {
    return this.config.movementEnabled && this.#authenticated && this.#vehicleValid &&
      this.#commands.size === CATALOG.length && this.#socketVehicle &&
      this.socket.state === "AUTHENTICATED" && !this.#stopPending;
  }

  get commands() {
    return new Map(this.#commands);
  }

  diagnose() {
    if (this.#healthRequest) return this.#healthRequest;
    this.view.api = "Consultando…";
    this.render();
    this.#healthRequest = this.api.health()
      .then(({ status, data }) => {
        const diagnostic = data?.status === "ok" || data?.status === "error";
        this.view.api = diagnostic ? "HTTP " + status + " · /health" : "Respuesta sin diagnóstico reconocido";
        this.view.rds = data?.status === "ok" && data.database === "conectado" ? "CONECTADO · /health" : "SIN VERIFICAR";
      })
      .catch(error => {
        this.view.api = error.status ? "HTTP " + error.status + " · /health" : "SIN VERIFICAR · " + error.message;
        this.view.rds = "SIN VERIFICAR";
        if (error.code !== "CANCELLED") this.onFault("Fallo de diagnóstico REST");
      })
      .finally(() => {
        this.#healthRequest = null;
        this.render(this.view.api);
      });
    return this.#healthRequest;
  }

  async login(correo, password) {
    if (!this.config.authenticationEnabled) return;
    const generation = ++this.#generation;
    this.view.auth = "Autenticando…";
    this.render();
    try {
      await this.api.login(correo, password);
      const { data, status } = await this.api.me();
      if (generation !== this.#generation) return;
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new ApiError("CONTRACT", "Perfil autenticado sin formato reconocido");
      }
      this.#authenticated = true;
      this.view.auth = "Sesión REST autenticada";
      this.view.api = "HTTP " + status + " · perfil autenticado";
      this.render();
      const [vehicle, catalog] = await Promise.all([this.api.vehicle(), this.api.catalog()]);
      if (generation !== this.#generation) return;

      this.#vehicleValid = positiveId(vehicle.data?.id_vehiculo) === this.config.vehicleId &&
        [true, 1, "1"].includes(vehicle.data?.activo);
      this.view.vehicle = this.#vehicleValid ? "Verificado" : "Identidad o estado sin verificar";
      this.#commands = verifiedCatalog(catalog.data, this.config.vehicleId);
      this.view.catalog = this.#commands.size + "/" + CATALOG.length + " correspondencias verificadas";
      this.socket.connect();
      this.render();
    } catch (error) {
      if (generation !== this.#generation) return;
      this.api.clearSession();
      this.reset();
      this.view.auth = error.status ? "HTTP " + error.status + " · " + error.message : error.message;
      this.render(this.view.auth);
    }
  }

  reset() {
    this.#generation++;
    this.#authenticated = false;
    this.#vehicleValid = false;
    this.#commands.clear();
    this.#stopPending = null;
    this.socket.disconnect();
    this.view.auth = "Sin sesión";
    this.view.vehicle = "Pendiente";
    this.view.catalog = "Pendiente";
  }

  async logout() {
    this.onFault("Cierre de sesión");
    await this.#stopPending;
    this.reset();
    try {
      await this.api.logout();
      this.render("Sesión cerrada");
    } catch (error) {
      this.render("Sesión local cerrada · " + error.message);
    }
  }

  async dispatch(command) {
    const remote = this.#commands.get(command);
    if (!this.canArm || !remote || command === "DETENER") {
      throw new ApiError("LOCKED", "El comando remoto no está habilitado");
    }
    this.view.acceptance = remote.name + " · solicitud pendiente";
    this.render();
    try {
      const result = await this.api.move(remote.code);
      this.view.acceptance = "HTTP " + result.status + " · " + remote.name;
      this.render(this.view.acceptance);
    } catch (error) {
      if (error.code !== "CANCELLED") {
        this.view.acceptance = error.status ? "HTTP " + error.status + " · " + error.message : error.message;
        this.render(this.view.acceptance);
      }
      throw error;
    }
  }

  stop({ attemptStop = true } = {}) {
    if (this.#stopPending) return this.#stopPending;
    this.api.cancelMovement();
    const stop = this.#commands.get("DETENER");
    if (!attemptStop || !this.config.movementEnabled || !this.#authenticated || !this.#vehicleValid || !stop) {
      this.view.acceptance = "STOP remoto sin confirmación";
      this.render();
      return;
    }
    const generation = this.#generation;
    this.view.acceptance = "STOP · solicitud HTTP pendiente";
    this.#stopPending = this.api.move(stop.code, { stop: true })
      .then(({ status }) => {
        if (generation !== this.#generation) return;
        this.view.acceptance = "STOP · HTTP " + status + " · ejecución sin verificar";
      })
      .catch(error => {
        if (generation !== this.#generation) return;
        this.view.acceptance = "STOP remoto sin confirmación" + (error.status ? " · HTTP " + error.status : "");
      })
      .finally(() => {
        if (generation !== this.#generation) return;
        this.#stopPending = null;
        this.render(this.view.acceptance);
      });
    this.render();
    return this.#stopPending;
  }
}

