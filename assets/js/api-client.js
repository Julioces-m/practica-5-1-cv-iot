import { REMOTE_CONFIG, ROUTES } from "./remote-config.js";

const HTTP_MESSAGES = {
  401: "Sesión no válida o expirada",
  403: "Operación sin permiso",
  404: "Recurso o ruta no encontrado",
  422: "Solicitud rechazada por validación",
  503: "Servicio no disponible",
  504: "Tiempo de espera del servidor agotado"
};

export class ApiError extends Error {
  constructor(code, message, status = null) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

export class ApiClient {
  #access = null;
  #refresh = null;
  #refreshing = null;
  #generation = 0;
  #pending = new Set();
  #moves = new Set();

  constructor({ config = REMOTE_CONFIG, fetcher = globalThis.fetch.bind(globalThis) } = {}) {
    if (new URL(config.httpsOrigin).protocol !== "https:") throw new TypeError("La API requiere HTTPS");
    this.config = config;
    this.fetcher = fetcher;
  }

  async #request(path, { token = null, body, pending = this.#pending, allowEmpty = false } = {}) {
    const controller = new AbortController();
    pending.add(controller);
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.config.timeoutMs);

    try {
      const headers = { Accept: "application/json" };
      if (token) headers.Authorization = "Bearer " + token;
      if (body !== undefined) headers["Content-Type"] = "application/json";
      const res = await this.fetcher(new URL(path, this.config.httpsOrigin), {
        method: body === undefined ? "GET" : "POST",
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
        redirect: "error",
        credentials: "omit",
        cache: "no-store"
      });
      controller.signal.throwIfAborted();
      if (!res.ok) throw new ApiError("HTTP", HTTP_MESSAGES[res.status] ?? "Error HTTP", res.status);
      const raw = await res.text();
      controller.signal.throwIfAborted();
      if (!raw.trim() && allowEmpty) return { status: res.status, data: null };
      try {
        return { status: res.status, data: JSON.parse(raw) };
      } catch {
        throw new ApiError("JSON", "La respuesta no es JSON válido", res.status);
      }
    } catch (error) {
      if (timedOut) throw new ApiError("TIMEOUT", "Tiempo de espera de la solicitud agotado");
      if (controller.signal.aborted) throw new ApiError("CANCELLED", "Solicitud invalidada");
      if (error instanceof ApiError) throw error;
      throw new ApiError("NETWORK", "No se pudo contactar la API (red o CORS)");
    } finally {
      clearTimeout(timer);
      pending.delete(controller);
    }
  }

  #saveTokens(data, generation) {
    if (generation !== this.#generation) throw new ApiError("CANCELLED", "Sesión invalidada");
    if (typeof data?.access_token !== "string" || !data.access_token ||
        typeof data?.refresh_token !== "string" || !data.refresh_token) {
      throw new ApiError("CONTRACT", "La API no devolvió los tokens esperados");
    }
    this.#access = data.access_token;
    this.#refresh = data.refresh_token;
  }

  clearSession() {
    this.#generation++;
    for (const controller of this.#pending) controller.abort();
    this.cancelMovement();
    this.#access = null;
    this.#refresh = null;
    this.#refreshing = null;
  }

  cancelMovement() {
    for (const controller of this.#moves) controller.abort();
    this.#moves.clear();
  }

  health() {
    return this.#request(ROUTES.health);
  }

  async login(correo, password) {
    if (!this.config.authenticationEnabled) throw new ApiError("LOCKED", "Inicio de sesión bloqueado");
    this.clearSession();
    const generation = this.#generation;
    const { data } = await this.#request(ROUTES.login, { body: { correo, password } });
    this.#saveTokens(data, generation);
  }

  renew() {
    if (this.#refreshing) return this.#refreshing;
    if (!this.#refresh) throw new ApiError("SESSION", "No existe una sesión para renovar");
    const generation = this.#generation;
    this.#refreshing = this.#request(ROUTES.refresh, { body: { refresh_token: this.#refresh } })
      .then(({ data }) => {
        this.#saveTokens(data, generation);
        return this.#access;
      })
      .catch(error => {
        if (generation === this.#generation) this.clearSession();
        throw error;
      })
      .finally(() => {
        if (generation === this.#generation) this.#refreshing = null;
      });
    return this.#refreshing;
  }

  async logout() {
    const token = this.#refresh;
    this.clearSession();
    if (token) await this.#request(ROUTES.logout, { body: { refresh_token: token }, allowEmpty: true });
  }

  #token() {
    if (!this.#access) throw new ApiError("SESSION", "Inicia sesión para continuar");
    return this.#access;
  }

  async #read(path) {
    const token = this.#token();
    const generation = this.#generation;
    try {
      return await this.#request(path, { token });
    } catch (error) {
      if (error.status !== 401 || generation !== this.#generation) throw error;
      const nextToken = token === this.#access ? await this.renew() : this.#token();
      if (generation !== this.#generation) throw new ApiError("CANCELLED", "Sesión invalidada");
      return this.#request(path, { token: nextToken });
    }
  }

  me() {
    return this.#read(ROUTES.me);
  }

  vehicle() {
    return this.#read(ROUTES.vehicle(this.config.vehicleId));
  }

  catalog() {
    return this.#read(ROUTES.catalog(this.config.vehicleId));
  }

  async move(code, { stop = false } = {}) {
    if (!this.config.movementEnabled) throw new ApiError("LOCKED", "Mandos remotos bloqueados");
    if (!Number.isSafeInteger(code) || code < 1 || (stop !== (code === 11))) {
      throw new ApiError("CONTRACT", "Código de movimiento inválido");
    }
    if (stop) this.cancelMovement();
    else if (this.#moves.size) throw new ApiError("BUSY", "Hay un movimiento pendiente");
    return this.#request(ROUTES.move(this.config.vehicleId), {
      token: this.#token(),
      body: { comando: code, origen: "Frontend" },
      pending: this.#moves,
      allowEmpty: true
    });
  }
}

