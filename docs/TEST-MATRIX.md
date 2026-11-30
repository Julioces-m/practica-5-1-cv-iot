# Matriz de pruebas

Ejecuta `npm.cmd test`. La fase 7 registró 80 aprobadas y 0 fallidas. Conserva las 68 pruebas previas y agrega 12 casos de regresión. La cobertura incluye geometría, calibración, lateralidad, espejo, neutralidad, arbitraje, los once códigos locales, diagnóstico, estabilidad, histéresis, pérdida de seguimiento, STOP y rearme. Las pruebas de autenticación, catálogo, REST y WSS usan dobles de prueba.

## Validación manual con webcam en LOCAL

El 30 de noviembre de 2026, el usuario confirmó que probó con webcam física en el laboratorio local los códigos 1 AVANZAR, 2 RETROCEDER, 3 IZQUIERDA, 4 DERECHA, 5 SUBIR_BRAZO, 6 BAJAR_BRAZO, 7 ABRIR_PALA, 8 CERRAR_PALA, 9 LUZ, 10 SONIDO y 11 DETENER. Informó que los once funcionan correctamente. La confirmación cubre el reconocimiento local. Las mediciones físicas de tiempos, los casos de recuperación y los permisos de cámara en producción siguen pendientes.

## Evidencia del navegador y de AWS

- Prueba de la fase 1 con Canvas vacío y la imagen pública de dos manos. Se observaron cero detecciones en el vacío y una mano izquierda y una derecha con 21 puntos cada una en la imagen. [Imagen de muestra](https://storage.googleapis.com/mediapipe-tasks/hand_landmarker/woman_hands.jpg)
- Tras encender AWS, el 30 de noviembre de 2026, el navegador verificó «HTTP 200 · /health» y «CONECTADO · /health» para RDS. Siguió DESARMADO en modo LOCAL, sin sesión y sin solicitudes de movimiento. WSS permaneció sin verificar.
- Desde terminal se verificaron HTTP 200 en Swagger/OpenAPI de EC2, CORS de login y catálogo, HTTP 401 en las consultas protegidas sin JWT válido y HTTP 422 en login sin campos. REST con credenciales, catálogo devuelto, vehículo, WSS y ejecución física siguen pendientes. Consulta [la auditoría](API-CONTRACTS.md).

## Validación de movimientos por observar

Rutas y códigos según el contrato de código fuente. Cada celda numérica en Solicitud REST corresponde al campo JSON `comando` de `POST /api/v1/estado/vehiculos/1/movimiento`. El catálogo remoto y los identificadores de filas siguen pendientes.

| Gesto | Comando | Solicitud REST | HTTP | Evento WSS | Resultado | Evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| Palma derecha | AVANZAR | Código 1 | No ejecutado | No observado | Pendiente | — |
| Pinza derecha | RETROCEDER | Código 2 | No ejecutado | No observado | Pendiente | — |
| Palma izquierda | GIRAR_IZQUIERDA | Código 3 | No ejecutado | No observado | Pendiente | — |
| Pinza izquierda | GIRAR_DERECHA | Código 4 | No ejecutado | No observado | Pendiente | — |
| Índice derecho hacia la derecha | SUBIR_BRAZO | Código 5 | No ejecutado | No observado | Pendiente | — |
| Índice derecho hacia la izquierda | BAJAR_BRAZO | Código 6 | No ejecutado | No observado | Pendiente | — |
| Índice izquierdo hacia la izquierda | ABRIR_PALA | Código 7 | No ejecutado | No observado | Pendiente | — |
| Índice izquierdo hacia la derecha | CERRAR_PALA | Código 8 | No ejecutado | No observado | Pendiente | — |
| V derecha | LUZ | Código 9 | No ejecutado | No observado | Pendiente | — |
| V izquierda | SONIDO | Código 10 | No ejecutado | No observado | Pendiente | — |
| Botón STOP | DETENER | Código 11 | No ejecutado | No observado | Pendiente | — |
| Ambos puños | DETENER | Código 11 | No ejecutado | No observado | Pendiente | — |

