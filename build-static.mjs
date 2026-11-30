import { copyFile, lstat, mkdir, realpath, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = await realpath(path.dirname(fileURLToPath(import.meta.url)));
const output = path.join(root, "dist");
const appFiles = [
  "index.html", "assets/favicon.svg", "css/styles.css", "css/camera.css", "css/responsive.css",
  "js/app.js", "js/main.js", "js/api-client.js", "js/calibration.js", "js/camera.js",
  "js/command-controller.js", "js/config.js", "js/gesture-command-mapper.js", "js/gesture-diagnostics.js", "js/gesture-engine.js",
  "js/hand-geometry.js", "js/hand-observation.js", "js/hand-tracker.js", "js/lab-session.js",
  "js/pose-tracking.js", "js/remote-config.js", "js/remote-control.js", "js/ui.js", "js/ws-client.js"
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

