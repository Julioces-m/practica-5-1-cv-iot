# Evidencias de la práctica 5.1

La [matriz de aceptación](MATRIZ-ACEPTACION.md) identifica qué se verificó y qué queda por comprobar. Los números siguientes corresponden al informe. Esta guía no incluye capturas que no existan. Guarda las imágenes reales de tu sesión en `evidencias/capturas/` y los resultados crudos en `evidencias/registros/`. El informe editable y las exportaciones se guardan en `evidencias/informe/`. Estos tres directorios son locales.

| Evidencia | Captura o registro | Qué debe verse |
| --- | --- | --- |
| E01 | `E01-pruebas.txt` o captura de terminal | Comando `npm test`, fecha y total de aprobadas y fallidas. |
| E02 | `E02-build.txt` y panel Network | Compilación, archivos WASM con HTTP 200 y MIME `application/wasm`, favicon SVG y ausencia de archivos ajenos a `dist`. |
| E03 | `E03-escritorio.png` y `E03-movil.png` | Aplicación a pantalla completa y a 360 px. Inicio desarmado y STOP operable con Enter. |
| E04 | `E04-mediapipe.txt` | Resultado de inferencia controlada con Canvas vacío y muestra pública. La prueba no usa webcam. |
| E05 | `E05-salud.png` | Resultado de **Consultar diagnóstico**, forma de acceso y leyenda RDS. Evita anotar credenciales, encabezados Bearer y datos de cuenta. |
| E06 | `E06-openapi.png` | Swagger/OpenAPI, rutas y esquema de autenticación. Captura solo resultados públicos. |
| E07 | `E07-calibracion.png` y `E07-stop.png` | Webcam autorizada, dos manos y referencias neutrales. Registra permiso denegado, pérdida de seguimiento y rearme manual. Pendiente de sesión física autorizada. |
| E08 | `E08-rest-wss.txt` y capturas redactadas | HTTPS verificado hasta FastAPI, REST autenticado y sesión WSS de panel por separado. Requiere cuenta autorizada y ruta aprobada. Deja pendientes los eventos ausentes y las pruebas de mando. |
| E09 | `E09-github.png` y `E09-vercel.png` | Repositorio independiente y despliegue real tras la aprobación. Registra las URLs verificadas y la prueba de cámara en HTTPS. |

Añade a cada evidencia fecha, versión, origen, dispositivo o herramienta y resultado. Distingue prueba automatizada, observación de navegador, documento de contrato y prueba pendiente. Redacta IDs personales, contraseñas, tokens, cookies, cabeceras de sesión y datos institucionales antes de adjuntar o compartir.

El informe se puede editar en Word a partir de `evidencias/informe/Informe-practica-5-1.docx`. Tras revisar la portada y los anexos, vuelve a exportarlo con **Archivo → Exportar → Crear documento PDF/XPS → Publicar**. La fuente Markdown y el PDF se guardan junto al Word. Revisa las páginas del PDF antes de entregarlo.

