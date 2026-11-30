# Arquitectura

| Módulo | Responsabilidad |
| --- | --- |
| `app.js` | Entrada de la página, ciclo de cámara, calibración, eventos de visibilidad y vigilancia de fotogramas. `main.js` importa esa misma entrada por compatibilidad. |
| `camera.js` | Cámara local, liberación de pistas y muestreo objetivo a 20 FPS con marcas monotónicas. |
| `hand-tracker.js` | Inicialización de Hand Landmarker, intento con GPU y alternativa CPU, detección en modo VIDEO de hasta dos manos. |
| `hand-observation.js` | Lateralidad con umbral de confianza, detección de duplicados anatómicos y coordenadas de vista espejo. |
| `hand-geometry.js`, `gesture-engine.js`, `pose-tracking.js` | Validación, métricas 3D, clasificación y memoria de histéresis por mano. |
| `calibration.js` | Referencia neutral por mano, vector 0–9, zona muerta e histéresis angular. |
| `gesture-command-mapper.js` | Catálogo preliminar y arbitraje de propuestas entre manos. |
| `gesture-diagnostics.js` | Toma una instantánea del reconocimiento por mano, la estabilidad y el motivo de STOP. Conserva cambios recientes en memoria y exporta texto sin fotogramas ni coordenadas crudas. |
| `command-controller.js`, `lab-session.js` | Estabilidad, tolerancia a pérdidas, prioridad STOP, modos e invalidación. Despacho local disponible y entrada remota condicionada. |
| `remote-config.js`, `api-client.js`, `ws-client.js`, `remote-control.js` | Configuración, transporte REST, sesión de panel WSS y validación del vehículo y su catálogo. |
| `ui.js` | Canvas y etiquetas, geometría, controles, estados, leyenda y consola en memoria. |

`HandLandmarker` recibe la imagen original. Las etiquetas anatómicas de MediaPipe Tasks se conservan en esa entrada. Video y Canvas reflejan la vista de forma coordinada y usan el mismo ajuste de aspecto. [Código oficial de MediaPipe Tasks](https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/tasks/python/vision/hand_landmarker.py)

## Estados

| Estado | Transición |
| --- | --- |
| DESARMADO | Estado inicial y al cerrar la cámara. Una apertura correcta pasa a LOCAL. |
| LOCAL | Vista y calibración. Un gesto neutral reciente, referencias para ambas manos y clic en Rearmar permiten ARMADO. Un STOP de una sesión armada vuelve a LOCAL. |
| ARMADO | Evalúa gestos. Una candidatura continua de al menos 250 ms pasa a ENVIANDO. |
| ENVIANDO | Emisión simulada diferida una microtarea o solicitud REST pendiente en REMOTO autorizado. STOP invalida la espera local. Un despacho completado vuelve a ARMADO si la orden sigue vigente. |
| ERROR | Fallo de apertura, pista o inferencia. Limpia la sesión y permite intentar abrir la cámara de nuevo. |

La escalada por pérdida o ambigüedad usa 200 ms. El vigilante de fotogramas cubre video congelado. El navegador también aplica STOP al ocultar la pestaña. Al cambiar de gesto se desactiva la orden local anterior y se mide una ventana nueva. Al cambiar de fuente en la futura integración se requiere un STOP, como se especifica en el documento de CONTROL.

El arbitraje excluye el índice centrado una vez calibrada su mano. Un gesto válido de la otra mano puede proponer un comando. Dos propuestas incompatibles o una lateralidad ambigua conservan el tratamiento de conflicto. El panel muestra el motivo informado por el seguimiento, la calibración o el controlador.

## Integración de transporte

La vista de AWS puede consultar `/health` sin autenticación. Cuando el contrato y el transporte estén autorizados, el cliente autentica, consulta perfil, vehículo y catálogo, y conecta el panel WSS. El rearme remoto exige una sesión REST activa, catálogo verificado, identidad activa del vehículo, ACK de autenticación de panel y evidencia WSS asociada al vehículo. La apertura del socket solo confirma el transporte. La reconexión aplica espera acotada y requiere rearme manual.

El cliente de movimiento emite una solicitud por transición estable. Si hay una solicitud pendiente cuando se consolida otra orden, el coordinador desarma. Las respuestas invalidadas se descartan. El STOP por REST se intenta solo si la sesión, el vehículo, el código y el permiso de movimiento lo permiten. Un HTTP favorable nunca activa un indicador de ejecución física.

## Compilación estática

`npm run build` crea `dist/` con una lista explícita de recursos. El mapa de importación apunta al bundle local de MediaPipe y el clasificador resuelve los WASM desde ese mismo directorio de distribución. El modelo se conserva en su origen HTTPS. Vercel sirve esta salida estática con encabezados de seguridad. El servidor de desarrollo usa la misma salida para las comprobaciones locales.

