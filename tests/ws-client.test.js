import test from "node:test";
import assert from "node:assert/strict";
import { REMOTE_CONFIG } from "../assets/js/remote-config.js";
import { parsePanelMessage, VehicleSocket } from "../assets/js/ws-client.js";

const auth = { tipo_evento: "autenticacion_exitosa", rol_conexion: "panel", vehiculo_id: 1 };
const movement = { tipo_evento: "movimiento_individual", vehiculo_id: 1, comando: "DETENER", codigo: 11 };

function fixture(reconnectDelays = []) {
  const states = [];
  const events = [];
  const sockets = [];
  let invalid = 0;
  const client = new VehicleSocket({
    config: { ...REMOTE_CONFIG, authenticationEnabled: true, reconnectDelays },
    getAccessToken: async () => "token-ficticio",
    onState: state => states.push(state),
    onEvent: event => events.push(event),
    onInvalid: () => invalid++,
    createSocket: url => {
      const ws = {
        url, sent: [], send(data) { this.sent.push(JSON.parse(data)); },
        close() { this.closed = true; }, deliver(data) { this.onmessage({ data: JSON.stringify(data) }); }
      };
      sockets.push(ws);
      return ws;
    }
  });
  return { client, states, events, sockets, invalid: () => invalid };
}

test("apertura WSS y autenticación panel son estados distintos", async () => {
  const { client, states, events, sockets, invalid } = fixture();
  client.connect();
  await Promise.resolve();
  const [ws] = sockets;
  assert.equal(ws.url, REMOTE_CONFIG.wssUrl);
  ws.onopen();
  assert.equal(states.at(-1), "AUTHENTICATING");
  assert.deepEqual(ws.sent, [{ tipo_evento: "autenticacion_panel", token: "token-ficticio" }]);
  ws.deliver(movement);
  assert.equal(events.length, 0);
  ws.deliver(auth);
  assert.equal(states.at(-1), "AUTHENTICATED");
  ws.deliver({ ...movement, vehiculo_id: 2 });
  ws.deliver({ ...movement, codigo: "11x" });
  ws.deliver(movement);
  assert.deepEqual(events.map(event => event.type), ["autenticacion_exitosa", "movimiento_individual"]);
  assert.equal(events.at(-1).code, 11);
  assert.ok(Date.parse(events.at(-1).receivedAt));
  assert.equal(invalid(), 1);
  client.disconnect();
});

test("descarta eventos inválidos, roles no autorizados y ACK sin evidencia semántica", () => {
  assert.equal(parsePanelMessage("{", 1), null);
  assert.equal(parsePanelMessage(JSON.stringify({ tipo_evento: "evento" }), 1), null);
  assert.equal(parsePanelMessage(JSON.stringify({ ...auth, rol_conexion: "device" }), 1).authorized, false);
  assert.deepEqual(parsePanelMessage(JSON.stringify({ ...movement, vehiculo_id: "2" }), 1), { foreignVehicle: true });
  const reported = parsePanelMessage(JSON.stringify({ ...movement, estado: "ejecutado" }), 1);
  assert.equal(reported.type, "movimiento_individual");
  assert.equal("physicalExecution" in reported, false);
});

test("cierre por política no reconecta y descarta mensajes tardíos", async () => {
  const { client, sockets, states, events } = fixture([0]);
  client.connect();
  await Promise.resolve();
  const [ws] = sockets;
  ws.onopen();
  ws.onclose({ code: 1008 });
  ws.deliver(auth);
  assert.equal(states.at(-1), "UNAUTHORIZED");
  assert.equal(sockets.length, 1);
  assert.equal(events.length, 0);
});

test("una desconexión transitoria limita los reintentos y no reenvía movimientos", async () => {
  const { client, sockets, states } = fixture([0]);
  client.connect();
  await Promise.resolve();
  const [ws] = sockets;
  ws.onopen();
  ws.onerror();
  assert.equal(states.at(-1), "ERROR");
  ws.onclose({ code: 1006 });
  assert.equal(states.at(-1), "RETRYING");
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(sockets.length, 2);
  sockets[1].onopen();
  assert.equal(sockets[1].sent.length, 1);
  assert.equal(sockets[1].sent[0].tipo_evento, "autenticacion_panel");
  sockets[1].onclose({ code: 1006 });
  assert.equal(states.at(-1), "DISCONNECTED");
});

