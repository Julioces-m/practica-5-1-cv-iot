# Validación independiente con Postman

**Estado actual**. CONTROL publica `wss://excavadora-iot-backend-bridge.vercel.app/api/ws`. La fase 4 confirmó que el puente inspeccionado abre el upstream al conectar y que el router de referencia escribe estado del vehículo antes de recibir un mensaje. El upgrade real quedó sin ejecutar. Usa los pasos de conexión únicamente después de confirmar el destino efectivo, el transporte cifrado y una ruta de panel que carezca de esos efectos. [Auditoría de rutas y código](API-CONTRACTS.md)

## REST independiente

1. En Postman de escritorio, crea un **HTTP Request** con método **GET** a `https://excavadora-iot-backend-bridge.vercel.app/health` y **No Auth**. El resultado observado es HTTP 200 con `status: "ok"` y `database: "conectado"`. El OpenAPI público de EC2 se puede consultar sin credenciales por su URL HTTP.
2. Tras verificar el transporte cifrado hasta FastAPI, asigna el origen HTTPS aprobado a `base_https`. Selecciona **POST**, `{{base_https}}/api/v1/auth/login`, **No Auth**, y **Body → raw → JSON**. Usa JSON con los campos `correo` y `password` de la cuenta de prueba. Evita guardar el cuerpo con las credenciales. Mantén habilitada la validación de certificados TLS.
3. Para un HTTP 200, usa `access_token` como **Authorization → Bearer Token** en tres solicitudes **GET** a `{{base_https}}/api/v1/auth/me`, `{{base_https}}/api/v1/vehiculos/1` y `{{base_https}}/api/v1/comandos/vehiculo/1`. Registra los estados, identidad del vehículo y las filas de catálogo que devuelva la API. Si recibes 401 o 403, conserva esa evidencia sin registrar secretos.
4. Mantén los secretos en la sesión local o en Postman Local Vault. Exclúyelos de las capturas, colecciones y exportaciones. HTTP directo de EC2 se reserva para recursos públicos. [Postman Local Vault](https://learning.postman.com/latest-v-12/docs/use/postman-vault/manage-vault-secrets)

## Conexión y sesión de panel

1. Con el destino y los efectos del handshake confirmados por el administrador, elige **New → WebSocket**. Escribe la URL WSS de panel confirmada, sin tokens en la URL. Usa la ruta publicada del puente solo si fue la ruta aprobada. Pulsa **Connect** y anota por separado la apertura del transporte. Un 101, si la herramienta lo muestra, acredita el upgrade. [Crear una solicitud WebSocket](https://learning.postman.com/latest-v-12/docs/use/send-requests/protocols/websocket/create-a-websocket-request)
2. Si el código desplegado confirma la variante JWT de CONTROL local, usa el token de acceso obtenido por el canal HTTPS aprobado. Si declara otro mecanismo, utiliza el mecanismo documentado por el administrador.
3. Para la variante local confirmada, en **Message → JSON**, envía una sola vez el siguiente mensaje y evita guardarlo con el token. [Mensajes WebSocket en Postman](https://learning.postman.com/latest-v-12/docs/use/send-requests/protocols/websocket/work-with-websocket-messages)

```json
{"tipo_evento":"autenticacion_panel","token":"<access_token_temporal>"}
```

4. Para esa variante, exige `tipo_evento: "autenticacion_exitosa"` y `rol_conexion: "panel"`. Si el servidor incluye `vehiculo_id`, comprueba que es 1. Si la confirmación carece de ID, registra la asociación solo si llega un evento autenticado del vehículo. Si se cierra la conexión, registra código, motivo y hora. Un cierre 1008 se debe contrastar con la política del endpoint.
5. Mantén la sesión como observador. No envíes comandos, mensajes de dispositivo ni ACK. Al terminar pulsa **Disconnect**. Registra por separado disponibilidad de transporte, autenticación, asociación a vehículo y eventos observados.

## Verificación de los once comandos y STOP

Realiza esta parte únicamente con la desconexión física confirmada, autorización explícita y un mecanismo autorizado por el propietario para que el servidor pueda emitir eventos sin hardware. La auditoría no encontró ese mecanismo. Usa [la matriz de pruebas](TEST-MATRIX.md) para registrar el resultado.

1. Consulta primero el catálogo del vehículo 1. Registra `codigo`, `id_comando`, `nombre` y `activo`; resuelve cualquier diferencia antes de habilitar un gesto.
2. Deja Postman conectado como observador autenticado. Desde el laboratorio autorizado, ejecuta una vez cada gesto 1–10 y registra la solicitud REST, su estado HTTP y el último evento WSS. Entre casos vuelve a neutral.
3. Verifica DETENER por el botón y por ambos puños en casos separados. El código esperado en la copia local es 11. Registra la invalidación de pendientes, el rearme manual y cualquier ausencia de confirmación.
4. Compara vehículo, código numérico, `tipo_evento`, identificador cuando exista y horas de solicitud, recepción y servidor. Si no hay identificador, anota que la coincidencia temporal carece de correlación inequívoca.
5. Diferencia un evento de solicitud como `movimiento_individual` de un ACK que el contrato desplegado defina explícitamente. Si falta el ACK, deja ejecución **Sin verificar**. Anota timeout de cliente, HTTP 503/504, WSS vacío o cierre con su evidencia separada.

