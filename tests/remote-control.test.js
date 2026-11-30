import test from "node:test";
import assert from "node:assert/strict";
import { CATALOG } from "../assets/js/gesture-command-mapper.js";
import { LabSession, MODES } from "../assets/js/lab-session.js";
import { GESTURES } from "../assets/js/gesture-engine.js";
import { RemoteControl, verifiedCatalog } from "../assets/js/remote-control.js";
import { ApiClient } from "../assets/js/api-client.js";
import { REMOTE_CONFIG } from "../assets/js/remote-config.js";

test("valida el ID de servidor, código activo, nombre y vehículo del catálogo", () => {
  const rows = CATALOG.map(({ id, command }) => ({
    id_comando: 100 + id, id_vehiculo: 1, codigo: String(id),
    nombre: [3, 4].includes(id) ? "GIRAR_" + command : command, activo: 1
  }));
  assert.equal(verifiedCatalog(rows, 1).size, 11);
  assert.deepEqual(verifiedCatalog(rows, 1).get("IZQUIERDA"), { code: 3, serverId: 103, name: "GIRAR_IZQUIERDA" });
  rows[0].activo = 0;
  rows[1].id_vehiculo = 2;
  rows[2].nombre = "IZQUIERDA";
  rows.push({ ...rows[3] });
  const sanitized = verifiedCatalog(rows, 1);
  for (const name of ["AVANZAR", "RETROCEDER", "IZQUIERDA", "DERECHA"]) assert.equal(sanitized.has(name), false);
  assert.throws(() => verifiedCatalog({}, 1), { code: "CONTRACT" });
});

test("solo diagnostica RDS con respuesta del endpoint de salud que acredita conexión", async () => {
  let data = { status: "ok" };
  const remote = new RemoteControl({ api: { health: async () => ({ status: 200, data }) },
    render: () => {}, onFault: () => {} });
  await remote.diagnose();
  assert.equal(remote.view.rds, "SIN VERIFICAR");
  data = { status: "ok", database: "conectado" };
  await remote.diagnose();
  assert.equal(remote.view.rds, "CONECTADO · /health");
  assert.equal(remote.canArm, false);
});

const neutral = { Right: { gesture: GESTURES.INDEX, tilt: 0 } };
const move = { Right: { gesture: GESTURES.OPEN_PALM } };
const fists = {
  Left: { gesture: GESTURES.FIST }, Right: { gesture: GESTURES.FIST }
};
const ref = { Left: 0, Right: 0 };

test("reconectar exige rearme manual y la respuesta HTTP tardía no reanima el estado", async () => {
  const events = [];
  let resolveMove;
  let sent = 0;
  let stopped = 0;
  const transport = {
    canArm: false,
    dispatch: () => {
      sent++;
      return new Promise(resolve => { resolveMove = resolve; });
    },
    stop: () => { stopped++; }
  };
  const session = new LabSession(event => events.push(event), transport);
  session.open();
  assert.equal(session.selectControlMode("REMOTO"), false);
  transport.canArm = true;
  assert.equal(session.selectControlMode("REMOTO"), true);
  session.frame(neutral, false, 0);
  assert.equal(session.arm(0, ref), true);
  for (const now of [1, 125, 251, 260]) session.frame(move, false, now);
  assert.equal(sent, 1);
  assert.equal(session.mode, MODES.ENVIANDO);
  session.transportFault("WSS desconectado");
  assert.equal(stopped, 1);
  transport.canArm = false;
  resolveMove();
  await Promise.resolve();
  assert.equal(events.some(event => event.type === "HTTP_ACCEPTED"), false);
  session.frame(neutral, false, 265);
  assert.equal(session.arm(265, ref), false);
  transport.canArm = true;
  assert.equal(session.mode, MODES.LOCAL);
  assert.equal(session.arm(270, ref), true);
});

test("dos puños interrumpen un envío remoto, con un solo STOP y ningún reenvío", async () => {
  let stopCount = 0;
  let accept;
  const transport = {
    canArm: true,
    dispatch: () => new Promise(resolve => { accept = resolve; }),
    stop: () => { stopCount++; }
  };
  const session = new LabSession(() => {}, transport);
  session.open();
  session.selectControlMode("REMOTO");
  session.frame(neutral, false, 0);
  session.arm(0, ref);
  for (const now of [1, 125, 251]) session.frame(move, false, now);
  session.frame(fists, false, 255);
  session.frame(fists, false, 256);
  accept();
  await Promise.resolve();
  assert.equal(stopCount, 1);
  assert.equal(session.mode, MODES.LOCAL);
});

test("la integración exige vehículo y WSS autenticado y envía STOP por REST si falla el canal", async () => {
  const config = { ...REMOTE_CONFIG, authenticationEnabled: true, movementEnabled: true, reconnectDelays: [] };
  const tokens = { access_token: "access-ficticio", refresh_token: "refresh-ficticio" };
  const commands = CATALOG.map(({ id, command }) => ({
    id_comando: id + 100, codigo: id, activo: 1,
    nombre: [3, 4].includes(id) ? "GIRAR_" + command : command
  }));
  const responses = new Map([
    ["/api/v1/auth/login", tokens], ["/api/v1/auth/refresh", tokens],
    ["/api/v1/auth/me", { id_usuario: 1 }], ["/api/v1/vehiculos/1", { id_vehiculo: 1, activo: 1 }],
    ["/api/v1/comandos/vehiculo/1", commands]
  ]);
  const posted = [];
  const api = new ApiClient({ config, fetcher: async (url, options) => {
    if (url.pathname.endsWith("/movimiento")) {
      posted.push(JSON.parse(options.body).comando);
      return Response.json({ status: "ok" });
    }
    return Response.json(responses.get(url.pathname));
  } });
  const socket = { send: () => {}, close: () => {} };
  const remote = new RemoteControl({ config, api, createSocket: () => socket, render: () => {},
    onFault: reason => session.transportFault(reason) });
  const session = new LabSession(() => {}, remote);
  session.open();
  await remote.login("operador@example.test", "ficticio");
  await new Promise(setImmediate);
  socket.onopen();
  assert.equal(remote.canArm, false);
  const receive = data => socket.onmessage({ data: JSON.stringify(data) });
  receive({ tipo_evento: "autenticacion_exitosa", rol_conexion: "panel" });
  assert.equal(remote.canArm, false);
  receive({ tipo_evento: "conexion_inicial", vehiculo_id: 1, estado: {} });
  assert.equal(remote.canArm, true);
  assert.equal(session.selectControlMode("REMOTO"), true);
  session.frame(neutral, false, 0);
  assert.equal(session.arm(0, ref), true);
  const turn = { Left: { gesture: GESTURES.OPEN_PALM } };
  for (const now of [1, 125, 251]) session.frame(turn, false, now);
  await new Promise(setImmediate);
  assert.deepEqual(posted, [3]);
  socket.onclose({ code: 1006 });
  await new Promise(setImmediate);
  assert.deepEqual(posted, [3, 11]);
  assert.equal(session.mode, MODES.LOCAL);
  assert.equal(remote.canArm, false);
  assert.match(remote.view.acceptance, /ejecución sin verificar/);
});

