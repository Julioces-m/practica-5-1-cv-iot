# Contratos REST y WebSocket

Auditoría de las fases 3 y 4 del 30 de noviembre de 2026. En la fase 4 se volvieron a consultar OpenAPI y salud, se revisó la configuración del puente y se contrastó el código de la copia local, el ZIP de respaldo y GitHub. Las respuestas HTTP acreditan el servicio consultado. El código de repositorio describe su revisión y requiere una correspondencia de despliegue para atribuirlo a EC2.

## Evidencia de despliegue

| Destino | Evidencia |
| --- | --- |
| Frontend de referencia CONTROL | HTTP 200. Su configuración pública declara vehículo 1, el puente Vercel y la ruta WSS `/api/ws`. |
| [Puente Vercel](https://excavadora-iot-backend-bridge.vercel.app/) | HTTP 200 con HTML. El puente también devuelve respuestas de FastAPI en salud y rutas protegidas. |
| FastAPI en EC2 | HTTP 200 en el servidor de referencia durante la revisión. Su dirección directa no se necesita para usar el laboratorio. |
| Swagger y OpenAPI en EC2 | HTTP 200. FastAPI «API IoT - Control de Vehículo» versión 1.2.0, OpenAPI 3.1.0. En Vercel, `/docs` y `/openapi.json` responden HTTP 404 con `NOT_FOUND`. Los rewrites de referencia cubren `/health` y `/api/v1/:path*`. |
| [Diagnóstico del puente](https://excavadora-iot-backend-bridge.vercel.app/health) | HTTP 200 con `status: "ok"` y `database: "conectado"` tanto por Vercel como directo en EC2. Verificado además desde la interfaz local. |
| `GET /api/v1/auth/me`, `GET /api/v1/vehiculos/1` y `GET /api/v1/comandos/vehiculo/1` | HTTP 401 sin credenciales. `/auth/me` también devuelve 401 y `WWW-Authenticate: Bearer` con un token de prueba inválido. Vehículo y catálogo protegidos; contenido pendiente de sesión válida. |
| `POST /api/v1/auth/login` con JSON vacío | HTTP 422. La API exige `correo` y `password`. No se enviaron credenciales. |
| Preflight desde `http://localhost:5500` | HTTP 200 para POST del login con `Content-Type` y para GET del catálogo con `Authorization`. El puente permite explícitamente el origen y el encabezado solicitado en cada respuesta. |
| `wss://excavadora-iot-backend-bridge.vercel.app/api/ws` | URL publicada por CONTROL. El GET sin upgrade agotó 35 s sin recibir estado HTTP. El handshake y la autenticación de panel quedan pendientes. |

La configuración de referencia de CONTROL declara un rewrite HTTP hacia FastAPI y un upstream WebSocket por defecto con `ws://`. La prueba TLS directa en el puerto 8000 no completó el handshake y devolvió `ERR_SSL_PACKET_LENGTH_TOO_LONG`. En 443 se agotó el plazo de conexión. El certificado HTTPS de Vercel verifica el tramo público hasta el puente. La configuración efectiva del segundo tramo y el valor desplegado de `UPSTREAM_WS_URL` siguen sin confirmar. El formulario local permanece bloqueado.

## Contrato REST desplegado

| Método y ruta | Autenticación y entrada declaradas | Respuestas OpenAPI y evidencia |
| --- | --- | --- |
| `GET /health` | Pública, sin cuerpo | 200 sin esquema tipado. Observado en EC2 y Vercel con `status: "ok"` y `database: "conectado"`. |
| `POST /api/v1/auth/login` | JSON `correo` de 5 a 150 caracteres y `password` de 1 a 128, ambos requeridos | 200 con `access_token`, `refresh_token` y `expires_in` entero. `token_type` tiene valor por defecto `bearer`. 422 con `HTTPValidationError`; observado con JSON vacío en la fase 3. |
| `POST /api/v1/auth/refresh` | JSON con `refresh_token` requerido, de 50 a 200 caracteres | 200 con el mismo esquema de tokens de login, o 422 de validación. |
| `POST /api/v1/auth/logout` | El mismo esquema `RefreshRequest` | 200 sin esquema tipado, o 422 de validación. |
| `GET /api/v1/auth/me` | `Authorization: Bearer <access_token>` | 200 sin esquema tipado. Observado 401 en la fase 3 sin token y con token inválido. |
| `GET /api/v1/vehiculos` | Bearer, sin cuerpo | 200 sin esquema tipado. La copia local devuelve una lista. |
| `GET /api/v1/vehiculos/{vehiculo_id}` | Bearer, `vehiculo_id` entero requerido en la ruta | 200 sin esquema tipado, o 422 de validación. Observado 401 sin sesión para el vehículo 1 en la fase 3. La copia local adjunta comandos, estado y demos al detalle. |
| `GET /api/v1/comandos/vehiculo/{vehiculo_id}` | Bearer, `vehiculo_id` entero requerido en la ruta | 200 sin esquema tipado, o 422 de validación. Observado 401 sin sesión para el vehículo 1 en la fase 3. CONTROL espera un arreglo y usa `nombre`, `codigo` y `activo`. |
| `POST /api/v1/estado/vehiculos/{vehiculo_id}/movimiento` | Bearer, `vehiculo_id` entero requerido, cabecera opcional `X-Empresa-ID` como entero, JSON con `comando` del enum 1–11 y `origen` opcional como texto o nulo, por defecto `ThunderClient` | 200 sin esquema tipado, o 422 de validación. El POST de movimiento quedó sin ejecutar. |

La cabecera opcional `X-Empresa-ID` aparece en el OpenAPI desplegado de movimiento. El router de la revisión inspeccionada carece de esa cabecera y de la dependencia Bearer que publica EC2. El número 1.2.0 por sí solo no identifica el código desplegado. La descripción del esquema de movimiento sigue indicando «9: DETENER», mientras el enum solo enumera enteros y el código de referencia asigna 9 a LUZ y 11 a DETENER. El catálogo autenticado y la semántica de empresa siguen pendientes. No se configuró un valor para esa cabecera.

## Panel, dispositivo y handshake WSS

| Evidencia | Comportamiento comprobado en código |
| --- | --- |
| `api/ws.ts` en CONTROL local y GitHub | Al aceptar la conexión del cliente en `/api/ws`, crea de inmediato el socket hacia `UPSTREAM_WS_URL` o la ruta histórica por `ws://` del vehículo 1. Reenvía tramas en ambas direcciones. Puede encolar el primer mensaje durante la apertura del upstream. No autentica al panel ni distingue roles en el puente. |
| `websocket.js` publicado por GitHub Pages y Vercel | Usa el constructor `WebSocket` y marca la conexión abierta en `onopen`, sin un mensaje JWT en ese módulo. |
| `websocket.js` de CONTROL local | Abre el transporte, envía JSON con `tipo_evento: "autenticacion_panel"` y `token`, y espera `autenticacion_exitosa` con `rol_conexion: "panel"`. El cliente deja de reintentar por cierre 1008. Es una implementación de cliente, no evidencia de que EC2 acepte el protocolo. |
| Router FastAPI local y revisión inspeccionada de GitHub | Acepta `/ws/vehiculos/{vehiculo_id}`, registra el socket en el grupo del vehículo, escribe `conectado=True` en RDS y confirma la transacción **antes de leer el primer mensaje**. Puede emitir `conexion_inicial`. Al cerrar, también escribe `conectado=False`. No hay separación de panel/dispositivo ni handshake JWT en esas revisiones del router. En GitHub, los mensajes numéricos pueden escribir estado e historial y generar un broadcast. Ese flujo no es un ACK correlacionado. |
| ZIP local de respaldo | Tiene un router más simple: consulta el último estado al conectar y mantiene el socket abierto. No autentica al panel y no corresponde al OpenAPI desplegado, que sí declara rutas JWT. |

**Handshake real no ejecutado.** En el código revisado, un upgrade de Vercel puede abrir el upstream antes del primer mensaje del cliente. El router observado escribe estado al conectar. Falta confirmar el destino desplegado, el cifrado del trayecto y el comportamiento del router de panel de EC2. El timeout del GET anterior queda como evidencia HTTP, sin inferencia sobre el upgrade.

## Secuencia de movimiento y validación sin hardware

| Operación solicitada | Copia local y servicio REST en GitHub | Qué acredita EC2 |
| --- | --- | --- |
| 1. Recepción REST | El router llama al servicio con vehículo, código y origen. | OpenAPI confirma método, parámetros y esquema. |
| 2. Permisos | La ruta revisada valida vehículo y comando activo en el servicio, sin dependencia de identidad en ese POST. | OpenAPI declara Bearer y `X-Empresa-ID` opcional. No establece cómo se resuelve la empresa ni cuándo se comprueba el permiso. |
| 3. Registro | Actualiza el estado, incluso `conectado=True`, registra historial y confirma la transacción. | Código y orden desplegados pendientes. |
| 4. Evento WSS | Tras el commit crea `movimiento_individual` con vehículo, nombre, código, origen y hora; luego llama a `broadcast_to_vehicle`. | OpenAPI no describe los eventos WSS. |
| 5. Envío al dispositivo | El broadcast intenta enviar el mismo JSON a todos los sockets del vehículo. No hay etapa separada dirigida al dispositivo. | Destinatarios, orden y política sin dispositivo pendientes. |
| 6. Espera de ACK | No hay espera de ACK correlacionado en el servicio consultado. | HTTP 503 y 504 siguen como referencias históricas, sin contrato ni reproducción en esta fase. |
| 7. Respuesta HTTP | Tras el broadcast devuelve `status`, `mensaje` y `data`. El manager omite el envío si no hay sockets y continúa si uno falla. | OpenAPI declara 200 sin esquema de salida y 422 de validación. |

El código de referencia puede construir el evento sin hardware y entregarlo si existe un socket del grupo. Esa variante registra una orden y escribe RDS antes de emitir. En EC2 sigue sin conocerse si la emisión ocurre antes de verificar un dispositivo, después del ACK o si se omite cuando falta el dispositivo. No se confirmó un modo sin hardware ni se envió ninguna orden.

## Alternativas de transporte para aprobación

- **Reutilizar una entrada segura existente.** El administrador debe identificar el nombre HTTPS/WSS, su certificado y el destino del segundo tramo. Si Vercel ya tiene un upstream protegido, confirmar el rewrite de REST y el valor efectivo de `UPSTREAM_WS_URL` sin compartir secretos. Las rutas conocidas esta fase no acreditan esa alternativa.
- **Acceso privado de prueba.** El administrador puede verificar si Session Manager o un túnel SSH aprobado ya están habilitados. Hace falta permiso sobre la instancia y verificar el destino. Un túnel por sí solo no habilita los formularios del laboratorio; las solicitudes con credenciales en esta práctica deben usar un endpoint HTTPS aprobado, incluso para Postman. [Reenvío de puertos en AWS Session Manager](https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager-working-with-sessions-start.html#sessions-start-port-forwarding)
- **Si hace falta infraestructura.** Un proxy TLS administrado o un balanceador con trayecto HTTPS protegido hacia el servicio puede resolver el tramo público sin modificar el código de FastAPI. Requiere aprobación para certificados, destino, red y costes, además de verificar CORS y el comportamiento de panel. [Configuración de destinos HTTPS en AWS](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-target-groups.html)

