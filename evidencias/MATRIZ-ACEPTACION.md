# Matriz de aceptación de la práctica 5.1

Estados permitidos **Cumplido y verificado**, **Implementado, pendiente de validación**, **Bloqueado por infraestructura** y **Pendiente**. Las comprobaciones locales se identifican como tales.

| Criterio | Estado | Evidencia o condición de cierre |
| --- | --- | --- |
| Suite automatizada sin regresiones | Cumplido y verificado | E01 · 80 aprobadas, 0 fallidas, incluidas las 68 previas. |
| Inicio DESARMADO, modo LOCAL y mando remoto bloqueado | Cumplido y verificado | E01/E03 · Producción, sesión inicial y selector remoto deshabilitado en el navegador. |
| Modelo MediaPipe, JS y WASM en la aplicación estática | Cumplido y verificado | E02/E04 · Salida local, WASM con MIME correcto e inferencia controlada. |
| Lateralidad y 21 landmarks por mano | Cumplido y verificado | E01/E04 · Muestra pública con Left: 21 y Right: 21. |
| Geometría, histéresis, 250 ms, 200 ms, STOP y rearme | Cumplido y verificado | E01 · Casos automatizados con marcas sintéticas. |
| Reconocimiento de los once comandos con webcam en LOCAL | Cumplido y verificado | E07 · Confirmación manual del usuario en el laboratorio local, 30 de noviembre de 2026. |
| Medición de latencia y recuperación con webcam | Implementado, pendiente de validación | E07 · Medir estabilidad y pérdida de seguimiento. Verificar oclusión, pérdida de cámara y rearme físico. |
| Favicon, créditos, responsividad y STOP por teclado | Cumplido y verificado | E02/E03 · Favicon y avisos servidos, escritorio y 360 px sin desbordamiento, Enter activa STOP. |
| Cámara y permisos en el dominio HTTPS final | Implementado, pendiente de validación | E07/E09 · HTTPS y política `camera=(self)` verificados. Queda pendiente probar concesión y denegación de permisos, captura y liberación con webcam. |
| Diagnóstico público API y RDS | Cumplido y verificado | E05 · HTTP 200 en fase 4. RDS conectado según la API, sin acceso directo a la base. |
| Contrato REST público y CORS del origen local | Cumplido y verificado | E06 · OpenAPI 3.1 desplegado y preflights de login y Bearer observados en fases 3 y 4. |
| REST autenticado, perfil, vehículo y catálogo real | Bloqueado por infraestructura | E08 · Verificar el trayecto cifrado hasta FastAPI. 401 anónimo no acredita catálogo observado. |
| Upgrade WSS, autenticación de panel y eventos reales | Bloqueado por infraestructura | E08 · Confirmar upstream, cifrado y router desplegado sin escrituras de dispositivo por conexión de panel. |
| Ejecución física y ACK | Bloqueado por infraestructura | E08 · Sin mecanismo seguro de verificación sin hardware confirmado. Mantener los comandos bloqueados. |
| Exclusividad con joystick y STOP al cambiar de fuente | Pendiente | E08 · Integración futura con CONTROL y prueba autorizada del arbitraje. |
| Compilación y configuración de Vercel independiente | Cumplido y verificado | E02/E09 · La salida estática se verificó localmente y en Vercel Hobby. |
| Repo GitHub independiente y despliegue Vercel con URL verificada | Cumplido y verificado | E09 · [GitHub público en main](https://github.com/Julioces-m/practica-5-1-cv-iot) y [Vercel HTTPS](https://practica-5-1-cv-iot-peach.vercel.app/). |
| Portada institucional y anexos finales | Pendiente | Completar datos y agregar solo evidencias reales y revisadas. |

La práctica permanece abierta hasta validar REST autenticado y WSS real.

