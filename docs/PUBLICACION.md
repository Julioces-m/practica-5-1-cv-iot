# Publicación independiente

El [repositorio público en GitHub](https://github.com/Julioces-m/practica-5-1-cv-iot) usa la rama `main`. La [aplicación de producción en Vercel Hobby](https://practica-5-1-cv-iot-peach.vercel.app/) es independiente de CONTROL. Ambas URLs se verificaron sin autenticación. El despliegue estático usa `npm run build` y publica `dist/`.

El navegador inició DESARMADO en modo LOCAL. Se verificaron estilos, favicon, bundle JS, cargadores WASM y sus binarios. El modelo de Google respondió por HTTPS y con CORS. La respuesta del sitio declara `camera=(self)` y `microphone=()`. En la comprobación del arranque no se observaron advertencias de contenido mixto. La inferencia controlada con los recursos publicados detectó 21 puntos por mano en una imagen de prueba y cero en un Canvas vacío. La prueba con webcam física en el dominio definitivo queda pendiente.

## Instalación y verificación local

Usa Node.js 24 y npm. Ejecuta los siguientes comandos desde la raíz.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run dev
```

El servidor reconstruye `dist/` al iniciar y sirve esa carpeta en [localhost:5500](http://localhost:5500). Si el puerto está ocupado, usa `$env:LAB_CV_PORT = '5510'` antes de ejecutar `npm.cmd run dev`. Para reflejar cambios en archivos fuente, ejecuta nuevamente `npm.cmd run build` o reinicia el servidor. Para diagnosticar AWS desde el navegador usa el origen `http://localhost:5500`, que es el origen CORS comprobado.

## Alcance de publicación

| Destino | Contenido |
| --- | --- |
| GitHub | Aplicación `index.html` y recursos de `assets/` (favicon, CSS y módulos JavaScript); `build-static.mjs`, `dev-server.mjs`, manifiestos npm, `vercel.json`, archivos de exclusión, `tests/`, `licenses/`, README, documentación técnica y guías públicas de evidencias. Se conserva el puente público necesario para el diagnóstico. |
| Vercel | Solo los 30 archivos generados en `dist/`. Incluyen HTML, CSS, JS del cliente, favicon, bundle de MediaPipe, dos cargadores y dos binarios WASM, licencia y avisos de terceros. |
| Archivos locales | Respaldo `js/main.js.bak`, dependencias instaladas, `dist/` en Git, archivos de entorno, claves, registros, capturas e informe institucional dentro de `evidencias/informe/`. |

El proyecto no concede una licencia general por el momento. La metadata queda como `UNLICENSED` hasta que el titular autorice una licencia. La copia de MediaPipe conserva Apache 2.0 y sus avisos. El modelo se descarga desde el origen HTTPS de Google ya configurado. El servidor recibe solicitudes de archivos del modelo, mientras los fotogramas se procesan en el navegador.

## GitHub

1. Tras la autorización, crea un repositorio vacío llamado **practica-5-1-cv-iot** en el propietario y con la visibilidad acordados. Omite el README, la licencia y el .gitignore generados por GitHub para conservar la raíz local.
2. Desde la raíz, inicializa Git y revisa los archivos propuestos antes de prepararlos. [Guía de GitHub](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)

```powershell
git init -b main
git status --short --ignored
git add --dry-run .
```

3. Cuando el listado coincida con el alcance aprobado, prepara los archivos y revisa el índice. Agrega el remoto solo con la URL real copiada del repositorio creado.

```powershell
git add -- .
git diff --cached --name-only
git commit -m "Preparar laboratorio CV de la práctica 5.1"
git remote add origin <URL-del-repositorio-aprobado>
git push -u origin main
```

## Vercel

1. Después de aprobar el despliegue, crea un proyecto nuevo e importa exclusivamente **practica-5-1-cv-iot**. Selecciona la raíz del repositorio y el preset **Other**.
2. Conserva la configuración de `vercel.json`. Instala con `npm ci`, compila con `npm run build` y publica `dist`. Mantén Node.js 24 para reproducir la versión comprobada. No se necesitan variables, Functions, rewrites, proxy propio ni backend adicional. [Configuración estática de Vercel](https://vercel.com/docs/project-configuration/vercel-json)
3. Abre el dominio HTTPS asignado. Comprueba inicio **DESARMADO**, modo **LOCAL** y envío remoto bloqueado. Revisa favicon, licencia, STOP con teclado y vista móvil.
4. Verifica desde el navegador el bundle `/vendor/mediapipe/vision_bundle.mjs`, los cargadores y ambos WASM en `/vendor/mediapipe/wasm/`. Los WASM deben responder con `application/wasm`. Confirma que el modelo se descarga por HTTPS.
5. Con autorización para el uso de webcam, habilítala durante la prueba, ejecuta la calibración y verifica la simulación. Registra imágenes solo con autorización de sus titulares.
6. Registra las URLs reales en el informe de evidencias después de comprobarlas. Si el diagnóstico AWS falla en el dominio nuevo, documenta CORS aparte. El modo LOCAL permanece disponible sin AWS.

La autorización de publicación solo cubre la aplicación estática y los archivos acordados. Activar autenticación o movimiento requeriría una verificación y aprobación separadas.

