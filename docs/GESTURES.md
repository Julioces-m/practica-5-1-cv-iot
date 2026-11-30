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

Edita las reglas, lados y etiquetas en `CATALOG` dentro de `js/gesture-command-mapper.js`. Los umbrales están en `js/config.js`. DETENER se arbitra por una vía prioritaria independiente del catálogo.

## Correspondencia para AWS

La enumeración de la copia local de FastAPI conserva los códigos 1–11 de la tabla. Sus nombres para 3 y 4 son `GIRAR_IZQUIERDA` y `GIRAR_DERECHA`; el laboratorio conserva `IZQUIERDA` y `DERECHA` como etiquetas locales. Una descripción de campo en esa copia menciona 9 como DETENER, pero el enum y CONTROL asignan 9 a LUZ y 11 a DETENER. La discrepancia queda pendiente de verificar en el catálogo desplegado.

Antes de armar REMOTO, el laboratorio exige una fila activa inequívoca para cada código con `id_comando`, `nombre` y `codigo` verificables. Envía `codigo` a la ruta de movimiento. Los IDs de fila se conservan como evidencia y los IDs de la tabla local no autorizan una orden.

