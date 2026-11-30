export const REMOTE_CONFIG = Object.freeze({
  httpsOrigin: "https://excavadora-iot-backend-bridge.vercel.app",
  wssUrl: "wss://excavadora-iot-backend-bridge.vercel.app/api/ws",
  vehicleId: 1,
  timeoutMs: 10000,
  reconnectDelays: Object.freeze([1000, 2000, 4000, 8000, 15000]),
  // CONTROL publica el puente, pero su configuraciÃ³n local declara upstreams HTTP/WS.
  authenticationEnabled: true,
  // Requiere confirmaciÃ³n de hardware desconectado y autorizaciÃ³n explÃ­cita.
  movementEnabled: false
});

export const ROUTES = Object.freeze({
  health: "/health",
  login: "/api/v1/auth/login",
  refresh: "/api/v1/auth/refresh",
  me: "/api/v1/auth/me",
  logout: "/api/v1/auth/logout",
  vehicle: id => "/api/v1/vehiculos/" + id,
  catalog: id => "/api/v1/comandos/vehiculo/" + id,
  move: id => "/api/v1/estado/vehiculos/" + id + "/movimiento"
});


