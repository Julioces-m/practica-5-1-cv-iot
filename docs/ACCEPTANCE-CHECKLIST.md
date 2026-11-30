# Lista de aceptación

La [matriz de evidencias de la práctica 5.1](../evidencias/MATRIZ-ACEPTACION.md) contiene un estado explícito por criterio y su prueba o condición de cierre. Verifica que las observaciones del navegador en localhost queden separadas de las pruebas de cámara en HTTPS y de la integración de AWS.

## Condiciones para publicación

- Confirmar destinatario, visibilidad y aprobación del alcance indicado en la [guía de publicación](PUBLICACION.md).
- Publicar exclusivamente la compilación estática en Vercel. Comprobar JS y WASM, HTTPS, permisos de cámara, neutral y STOP.
- Mantener el inicio DESARMADO y el mando remoto deshabilitado. Validar el origen final de CORS únicamente cuando se requiera diagnóstico o integración de servicios.
- Mantener capturas, registros e informe institucional fuera del repositorio y del sitio estático.

## Condiciones para cerrar la práctica

- Completar las pruebas de webcam, gestos, pérdida de seguimiento y rearme documentadas como pendientes.
- Confirmar transporte cifrado, destino WSS y efectos del router de panel con el administrador, según la [auditoría del contrato](API-CONTRACTS.md).
- Verificar REST autenticado, catálogo, vehículo y autorización, y observar la sesión WSS de panel y eventos válidos en una prueba independiente.
- Confirmar un mecanismo autorizado para validar ACK y eventos con el hardware desconectado. Cualquier prueba de movimiento exige autorización separada.
- Dejar evidencia de exclusividad entre joystick y visión si se integra con CONTROL.

