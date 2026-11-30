# Laboratorio CV para vehículo IoT

Laboratorio de control por gestos en español. El navegador procesa los fotogramas con MediaPipe Hand Landmarker y visualiza hasta dos manos. El modo LOCAL funciona sin conexión a AWS. Los mandos remotos permanecen bloqueados.

## Publicación

- [Aplicación HTTPS en Vercel Hobby](https://practica-5-1-cv-iot-peach.vercel.app/)
- [Repositorio público en GitHub, rama main](https://github.com/Julioces-m/practica-5-1-cv-iot)

Se verificaron el inicio DESARMADO, STOP por teclado, la carga HTTPS de los recursos y una inferencia con el bundle y WASM de producción. La calibración con webcam física, REST autenticado y WSS real siguen pendientes.

## Ejecución

Ejecuta estos comandos desde la raíz con Node.js 24 y npm.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run dev
```

Abre [el laboratorio local](http://localhost:5500). El servidor escucha únicamente en el equipo local y sirve la misma salida `dist/` prevista para Vercel. La compilación copia el JS y WASM de MediaPipe a `dist/vendor/mediapipe/`. Al iniciar la cámara, el navegador obtiene el modelo desde el origen HTTPS de Google configurado en `js/config.js`. Para volver a comprobar los archivos después de editar, ejecuta `npm.cmd run build`.

1. Pulsa **Iniciar cámara** y concede acceso a la cámara en el navegador.
2. Pulsa **Calibrar ambas manos**. Sostén ambos índices orientados hacia arriba, con los otros dedos flexionados, durante al menos 500 ms.
3. Con uno o ambos índices en posición neutral y seguimiento reciente, pulsa **Rearmar simulación**. Mantén durante 250 ms el gesto elegido de la leyenda.
4. Usa **STOP** o muestra ambos puños para detener el simulador de inmediato. El puño individual conserva la parada preventiva. Tras un STOP, vuelve a neutral y rearma manualmente.

En **Integración AWS**, el botón **Consultar diagnóstico** envía un GET real a `/health` del puente declarado por CONTROL. Con EC2 encendido, el navegador mostró **HTTP 200** y **RDS CONECTADO** según el diagnóstico de la API. WSS sigue **SIN VERIFICAR**. La aceptación HTTP de una orden, el último evento WSS y la ejecución física se muestran por separado.

Los clientes REST y WSS están implementados. La configuración mantiene cerrado el inicio de sesión hasta confirmar el transporte hacia FastAPI y el protocolo WSS desplegado. El catálogo local 1–11 sigue siendo una propuesta para AWS. Consulta [los contratos identificados y su evidencia](docs/API-CONTRACTS.md) y [las instrucciones condicionales de Postman](docs/POSTMAN-WSS.md).

## Documentación

- [Instalación y publicación en GitHub y Vercel](docs/PUBLICACION.md)
- [Guía de capturas y evidencias](evidencias/README.md)
- [Matriz de aceptación de la práctica 5.1](evidencias/MATRIZ-ACEPTACION.md)
- [Arquitectura](docs/ARCHITECTURE.md)
- [Gestos y calibración](docs/GESTURES.md)
- [Contratos de API](docs/API-CONTRACTS.md)
- [Seguridad](docs/SECURITY.md)
- [Integración futura con CONTROL](docs/INTEGRATION-CONTROL.md)
- [Matriz de pruebas](docs/TEST-MATRIX.md)
- [Validación independiente WSS](docs/POSTMAN-WSS.md)
- [Lista de aceptación](docs/ACCEPTANCE-CHECKLIST.md)

Seguimiento de manos con [MediaPipe Hand Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker), de Google AI Edge.

Los [avisos y la licencia de MediaPipe](licenses/mediapipe-notice.txt) acompañan la distribución estática. La licencia general del proyecto está pendiente de decisión del titular.

