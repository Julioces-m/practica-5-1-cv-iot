# Seguridad

- El laboratorio arranca en DESARMADO y se habilita localmente mediante calibración, pose neutral y clic explícito.
- El despacho habilitado registra simulaciones en memoria. El diagnóstico público hace un GET real. El navegador carece de acceso directo a RDS.
- La configuración de esta fase bloquea autenticación y movimiento. CONTROL local documenta upstreams HTTP y WS y falta confirmar el transporte desplegado y el protocolo de panel. El HTTPS público del puente acredita solo el tramo desde el navegador.
- El cliente conserva access y refresh tokens en memoria y borra la contraseña del formulario al enviar. No guarda secretos en archivos ni en almacenamiento web y no registra encabezados, cuerpos, tokens ni mensajes WSS crudos.
- STOP por botón o ambos puños tiene prioridad sobre cualquier movimiento. También se conserva el STOP preventivo por un puño. Los STOP repetidos se consolidan hasta el rearme.
- STOP limpia la orden activa y la candidatura. Invalida cualquier emisión simulada pendiente. Después se exige neutral y rearme manual.
- Tras 200 ms de pérdida, incertidumbre, ausencia de un gesto mientras hay una orden activa o falta de fotogramas, el simulador aplica STOP. Ocultar la pestaña, cerrar la cámara o un fallo de inferencia activan la parada por sus propias vías.
- La cámara se solicita sin audio. Los fotogramas y landmarks se procesan en el navegador. La calibración y la consola solo viven en memoria. Al cerrar la cámara se liberan sus pistas y se borra la calibración.
- El modelo se descarga desde el origen definido en la configuración. JavaScript, WASM, estilos e icono se sirven localmente.
- Abortar un POST o descartar una respuesta tardía solo cancela la espera local. El servidor pudo aceptar la orden. Ningún movimiento se reintenta automáticamente, ni siquiera ante 401. Una aceptación HTTP de STOP sigue separada de su ejecución.
- Los tiempos son umbrales de software observados por el navegador. La carga de CPU, la frecuencia de video y la programación de tareas afectan la latencia observada. El STOP del laboratorio detiene la simulación.

## Revisión previa a la publicación

Se revisó el inventario del proyecto, los literales asociados a credenciales y los formatos frecuentes de claves privadas, claves AWS, tokens de proveedores, JWT literales, URIs de base de datos y direcciones IPv4 privadas. No se detectaron coincidencias de esos patrones. Las cadenas halladas junto a `password`, `access_token` y `refresh_token` corresponden a campos de protocolo, documentación y valores ficticios de la suite. Esta revisión no sustituye el control de los archivos que se añadan después.

El respaldo `js/main.js.bak` queda excluido. Git excluye archivos de entorno, configuraciones locales, certificados y llaves, respaldos, temporales, registros e informes y capturas institucionales. La compilación estática usa una lista explícita de archivos y no copia documentación, pruebas, manifiestos npm, `node_modules/` completo ni material de evidencias. El servidor de verificación sirve exclusivamente `dist/`.

La documentación de publicación conserva la URL pública del puente necesaria para el diagnóstico y omite la IP directa de EC2. La aplicación utiliza el puente y la URL HTTPS del modelo. La [guía de publicación](PUBLICACION.md) detalla el alcance y las exclusiones por destino.

`vercel.json` restringe la cámara al propio sitio, deshabilita micrófono y geolocalización, impide el uso del sitio en marcos externos y establece `nosniff`. La revisión local comprobó estos encabezados en los recursos servidos desde `dist/`. La aplicación publicada deberá comprobarse nuevamente en su dominio HTTPS.

