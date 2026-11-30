# Gestos y calibración

La correspondencia es una **propuesta pendiente de verificación** con usuarios y con el catálogo oficial de CONTROL. Las direcciones de inclinación se leen en la pantalla. Las etiquetas de mano son anatómicas.

| ID | Comando | Gesto |
| --: | --- | --- |
| 1 | AVANZAR | Palma derecha abierta |
| 2 | RETROCEDER | Pinza derecha de pulgar e índice |
| 3 | IZQUIERDA | Palma izquierda abierta |
| 4 | DERECHA | Pinza izquierda de pulgar e índice |
| 5 | SUBIR_BRAZO | Índice derecho inclinado a la derecha de la pantalla |
| 6 | BAJAR_BRAZO | Índice derecho inclinado a la izquierda de la pantalla |
| 7 | ABRIR_PALA | Índice izquierdo inclinado a la izquierda de la pantalla |
| 8 | CERRAR_PALA | Índice izquierdo inclinado a la derecha de la pantalla |
| 9 | LUZ | V con la mano derecha |
| 10 | SONIDO | V con la mano izquierda |
| 11 | DETENER | Ambos puños o botón STOP. Un puño también activa el STOP preventivo. |

En la pinza, deja los otros dedos suficientemente extendidos para distinguirla del puño. Para la V extiende índice y medio y flexiona anular y meñique. Para inclinar el índice, rota toda la mano desde la muñeca y mantén flexionados los demás dedos.

Se validan exactamente 21 landmarks finitos por mano. El vector de la muñeca (0) al MCP medio (9) usa coordenadas de imagen con corrección de aspecto y signo horizontal según la vista. Su inclinación se mide respecto de la vertical hacia arriba. Las métricas articulares y la distancia euclidiana 4–8 dividida por la escala de palma 0–9 se calculan con landmarks 3D mundiales cuando están disponibles y, como alternativa, con coordenadas de imagen corregidas por aspecto.

La calibración captura la media por mano de al menos cinco muestras durante 500 ms. Requiere ambos índices extendidos, a no más de 35° de la vertical, y una variación máxima de 8° respecto de la primera muestra. La ausencia, ambigüedad o variación excesiva reinicia la ventana. STOP cancela una captura en curso. La referencia se conserva en memoria mientras la cámara sigue abierta.

La inclinación entra en acción a partir de ±22° respecto de su neutral y se libera al volver a ±12°. Las inclinaciones absolutas de más de 75° se tratan como pose ambigua. La pinza entra con una razón 4–8/0–9 ≤ 0,28 y se conserva hasta 0,36. Un índice centrado es neutral. Si otro gesto sigue activo, mantén visible la mano que lo originó mientras cambias de pose. Dos órdenes candidatas en el mismo fotograma se consideran ambiguas.

## Revisión de diagnóstico con webcam

El usuario confirmó el funcionamiento de los once comandos con webcam física en el laboratorio local el 30 de noviembre de 2026. La guía permite repetir los casos y registrar condiciones de recuperación en el dominio publicado.

1. Abre [el laboratorio local](http://localhost:5500/), recarga la página y despliega **Diagnóstico de gestos**. Pulsa **Iniciar cámara**. Comprueba izquierda y derecha por separado. La vista está reflejada y las etiquetas corresponden a tus manos anatómicas.
2. Pulsa **Calibrar ambas manos**. Sostén las dos palmas con su eje muñeca–dedo medio hacia arriba, solo el índice extendido y los demás dedos flexionados. Mantén la pose quieta alrededor de un segundo hasta ver **Calibrada · ambas manos** y **Neutral** para ambas. Si falla, copia en ese momento el diagnóstico para conservar el motivo de la calibración.
3. Pulsa **Rearmar simulación** mientras la pose neutral sigue visible. Mantén la izquierda fuera del cuadro y prueba con la derecha, en casos separados, palma abierta, pinza de pulgar e índice con los otros dedos extendidos y V. Esperadas AVANZAR, RETROCEDER y LUZ. Sostén cada gesto alrededor de medio segundo. Vuelve al índice centrado y rearma manualmente cuando aparezca STOP. Repite con la mano izquierda y la derecha fuera del cuadro. Esperadas IZQUIERDA, DERECHA y SONIDO.
4. Repite **palma derecha abierta** con el índice izquierdo en **Neutral**. Después, mantén el índice izquierdo neutral mientras inclinas la mano derecha con el índice extendido hacia cada lado de la pantalla. Esperadas SUBIR_BRAZO y BAJAR_BRAZO. Con el índice derecho neutral, inclina el índice izquierdo hacia la izquierda y luego hacia la derecha en intentos separados. Esperadas ABRIR_PALA y CERRAR_PALA.
5. En intentos separados, muestra dos palmas abiertas durante más de 200 ms, cierra un puño y pulsa el botón STOP. Esperadas ambigüedad por dos órdenes, STOP preventivo inmediato y STOP por botón, respectivamente. Las dos manos neutrales son una postura de reposo válida; después de una orden activa puede aparecer el STOP previsto por 200 ms sin orden.
6. Al reproducir el primer fallo, pulsa **Copiar diagnóstico** y pega el bloque completo junto con el gesto intentado, la mano que debía estar neutral o fuera de cuadro y el paso de la guía. El bloque incluye el fotograma actual, el último STOP y cambios recientes. Para otro intento puedes limpiar el historial. El texto contiene ángulos y conteos, sin fotogramas, coordenadas crudas, identificadores de cámara ni tokens.

Un índice detectado antes de la calibración se identifica como pose de índice y todavía carece de una zona neutral de control. Una vez calibrado, el índice centrado no participa en el arbitraje. Una segunda mano desconocida o con lateralidad ambigua sigue bloqueando el mando. La falta de una mano que ya estaba activa conserva su parada preventiva.

En la verificación local con imágenes públicas, el índice vertical, la V y el puño se clasificaron en CPU. La foto de dos manos en postura natural dio dedos inciertos. La muestra de dos manos derechas dio lateralidad duplicada con puntuaciones altas. Son casos distintos que la interfaz anterior agrupaba. Las fotos no identifican la causa concreta de un vídeo de webcam. [Muestras de gestos de MediaPipe](https://github.com/google-ai-edge/mediapipe-samples/blob/main/examples/gesture_recognizer/python/gesture_recognizer.ipynb) · [Coordenadas y lateralidad en Hand Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker)

Edita las reglas, lados y etiquetas en `CATALOG` dentro de `assets/js/gesture-command-mapper.js`. Los umbrales están en `assets/js/config.js`. DETENER se arbitra por una vía prioritaria independiente del catálogo.

## Correspondencia para AWS

La enumeración de la copia local de FastAPI conserva los códigos 1–11 de la tabla. Sus nombres para 3 y 4 son `GIRAR_IZQUIERDA` y `GIRAR_DERECHA`; el laboratorio conserva `IZQUIERDA` y `DERECHA` como etiquetas locales. Una descripción de campo en esa copia menciona 9 como DETENER, pero el enum y CONTROL asignan 9 a LUZ y 11 a DETENER. La discrepancia queda pendiente de verificar en el catálogo desplegado.

Antes de armar REMOTO, el laboratorio exige una fila activa inequívoca para cada código con `id_comando`, `nombre` y `codigo` verificables. Envía `codigo` a la ruta de movimiento. Los IDs de fila se conservan como evidencia y los IDs de la tabla local no autorizan una orden.

