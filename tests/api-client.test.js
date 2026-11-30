import test from "node:test";
import assert from "node:assert/strict";
import { ApiClient } from "../assets/js/api-client.js";
import { REMOTE_CONFIG } from "../assets/js/remote-config.js";

const config = { ...REMOTE_CONFIG, authenticationEnabled: true, movementEnabled: true };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status });
const credentials = { access_token: "access-prueba", refresh_token: "refresh-prueba" };

test("autentica y consulta perfil, vehículo y catálogo por las rutas documentadas", async () => {
  const calls = [];
  const api = new ApiClient({ config, fetcher: async (url, options) => {
    calls.push([url.pathname, options]);
    return json(url.pathname.endsWith("/login") ? credentials : []);
  } });
  await api.login("operador@example.test", "secreto-ficticio");
  await Promise.all([api.me(), api.vehicle(), api.catalog()]);
  assert.deepEqual(calls.map(([path]) => path), [
    "/api/v1/auth/login", "/api/v1/auth/me", "/api/v1/vehiculos/1", "/api/v1/comandos/vehiculo/1"
  ]);
  assert.deepEqual(JSON.parse(calls[0][1].body), { correo: "operador@example.test", password: "secreto-ficticio" });
  assert.ok(calls.slice(1).every(([, options]) => options.headers.Authorization === "Bearer access-prueba"));
  assert.ok(calls.every(([, options]) => options.redirect === "error" && options.credentials === "omit"));
});

test("produccion permite autenticacion pero bloquea movimientos remotos", async () => {
  const calls = [];

  assert.equal(REMOTE_CONFIG.authenticationEnabled, true);
  assert.equal(REMOTE_CONFIG.movementEnabled, false);

  const api = new ApiClient({
    fetcher: async (url) => {
      calls.push(url.pathname);
      return json(credentials);
    }
  });

  await api.login("operador@example.test", "ficticio");

  await assert.rejects(api.move(1), { code: "LOCKED" });
  await assert.rejects(api.move(11, { stop: true }), { code: "LOCKED" });

  assert.deepEqual(calls, ["/api/v1/auth/login"]);
});

test("autenticacion deshabilitada bloquea solicitudes de red", async () => {
  const api = new ApiClient({
    config: {
      ...REMOTE_CONFIG,
      authenticationEnabled: false,
      movementEnabled: false
    },
    fetcher: () => assert.fail("No debe salir una solicitud")
  });

  await assert.rejects(
    api.login("operador@example.test", "ficticio"),
    { code: "LOCKED" }
  );
});

test("centraliza la renovación y reintenta solo una vez la consulta protegida", async () => {
  let renewals = 0;
  let rejected = 0;
  const api = new ApiClient({ config, fetcher: async (url, options) => {
    if (url.pathname.endsWith("/login")) return json(credentials);
    if (url.pathname.endsWith("/refresh")) {
      renewals++;
      assert.equal(JSON.parse(options.body).refresh_token, "refresh-prueba");
      return json({ access_token: "renovado", refresh_token: "rotado" });
    }
    if (options.headers.Authorization === "Bearer access-prueba") {
      rejected++;
      return json({}, 401);
    }
    assert.equal(options.headers.Authorization, "Bearer renovado");
    return json([]);
  } });
  await api.login("operador@example.test", "ficticio");
  await Promise.all([api.vehicle(), api.catalog()]);
  assert.equal(renewals, 1);
  assert.equal(rejected, 2);
});

test("los HTTP de movimiento se informan sin renovar ni reenviar automáticamente", async () => {
  for (const status of [401, 403, 404, 422, 503, 504]) {
    let count = 0;
    const api = new ApiClient({ config, fetcher: async (url, options) => {
      if (url.pathname.endsWith("/login")) return json(credentials);
      assert.equal(url.pathname, "/api/v1/estado/vehiculos/1/movimiento");
      assert.deepEqual(JSON.parse(options.body), { comando: 1, origen: "Frontend" });
      count++;
      return json({ detail: "texto del servidor" }, status);
    } });
    await api.login("operador@example.test", "ficticio");
    const error = await api.move(1).catch(error => error);
    assert.equal(error.status, status);
    assert.equal(error.code, "HTTP");
    assert.notEqual(error.message, "texto del servidor");
    assert.equal(count, 1);
  }
});

test("separa JSON inválido, timeout de cliente y pérdida de red", async () => {
  const malformed = new ApiClient({ config, fetcher: async () => new Response("<html>") });
  await assert.rejects(malformed.health(), { code: "JSON", status: 200 });

  const timed = new ApiClient({ config: { ...config, timeoutMs: 5 },
    fetcher: (_, { signal }) => new Promise((_, reject) =>
      signal.addEventListener("abort", () => reject(signal.reason))) });
  await assert.rejects(timed.health(), { code: "TIMEOUT", status: null });

  const offline = new ApiClient({ config, fetcher: async () => { throw new TypeError("failed to fetch"); } });
  await assert.rejects(offline.health(), { code: "NETWORK", status: null });
});

test("STOP previo a una respuesta cancela el pendiente y descarta la respuesta tardía", async () => {
  let resolveMove;
  const calls = [];
  const api = new ApiClient({ config, fetcher: async (url, { body, signal }) => {
    if (url.pathname.endsWith("/login")) return json(credentials);
    const code = JSON.parse(body).comando;
    calls.push({ code, signal });
    if (code === 1) return new Promise(resolve => { resolveMove = resolve; });
    return json({ status: "ok" });
  } });
  await api.login("operador@example.test", "ficticio");
  const pending = api.move(1);
  await assert.rejects(api.move(1), { code: "BUSY" });
  assert.equal((await api.move(11, { stop: true })).status, 200);
  assert.equal(calls[0].signal.aborted, true);
  resolveMove(json({ status: "ok" }));
  await assert.rejects(pending, { code: "CANCELLED" });
  assert.deepEqual(calls.map(call => call.code), [1, 11]);
});

test("cerrar sesión invalida las consultas y una respuesta de autenticación tardía", async () => {
  let resolveLogin;
  const api = new ApiClient({ config, fetcher: async () => new Promise(resolve => { resolveLogin = resolve; }) });
  const login = api.login("operador@example.test", "ficticio");
  api.clearSession();
  resolveLogin(json(credentials));
  await assert.rejects(login, { code: "CANCELLED" });
  await assert.rejects(api.me(), { code: "SESSION" });
});


