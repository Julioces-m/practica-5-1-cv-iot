import { copyFile, lstat, mkdir, realpath, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = await realpath(path.dirname(fileURLToPath(import.meta.url)));
const output = path.join(root, "dist");
const appFiles = [
  "index.html", "assets/favicon.svg", "assets/css/styles.css", "assets/css/camera.css", "assets/css/responsive.css",
  "assets/js/app.js", "assets/js/main.js", "assets/js/api-client.js", "assets/js/calibration.js", "assets/js/camera.js",
  "assets/js/command-controller.js", "assets/js/config.js", "assets/js/gesture-command-mapper.js", "assets/js/gesture-diagnostics.js", "assets/js/gesture-engine.js",
  "assets/js/hand-geometry.js", "assets/js/hand-observation.js", "assets/js/hand-tracker.js", "assets/js/lab-session.js",
  "assets/js/pose-tracking.js", "assets/js/remote-config.js", "assets/js/remote-control.js", "assets/js/ui.js", "assets/js/ws-client.js"
];
const mediaPipeFiles = [
  "vision_bundle.mjs", "wasm/vision_wasm_internal.js", "wasm/vision_wasm_internal.wasm",
  "wasm/vision_wasm_module_internal.js", "wasm/vision_wasm_module_internal.wasm"
];
const copies = [
  ...appFiles.map(file => [file, file]),
  ...mediaPipeFiles.map(file => ["node_modules/@mediapipe/tasks-vision/" + file, "vendor/mediapipe/" + file]),
  ["licenses/mediapipe-apache-2.0.txt", "vendor/mediapipe/LICENSE.txt"],
  ["licenses/mediapipe-notice.txt", "vendor/mediapipe/NOTICE.txt"]
];

for (const [source] of copies) {
  if (!(await lstat(path.join(root, source))).isFile()) {
    throw new Error("El insumo de compilación no es un archivo regular: " + source);
  }
}

const current = await lstat(output).catch(error => {
  if (error.code !== "ENOENT") throw error;
  return null;
});
if (current) {
  if (!current.isDirectory() || current.isSymbolicLink() || await realpath(output) !== output) {
    throw new Error("La salida dist debe ser un directorio real dentro del proyecto");
  }
  await rm(output, { recursive: true });
}

for (const [source, target] of copies) {
  const destination = path.join(output, target);
  await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(path.join(root, source), destination);
}

console.log("Salida estática: dist (" + copies.length + " archivos)");

