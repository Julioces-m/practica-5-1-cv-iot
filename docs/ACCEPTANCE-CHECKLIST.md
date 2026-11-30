# Lista de aceptación

La [matriz de evidencias de la práctica 5.1](../evidencias/MATRIZ-ACEPTACION.md) contiene un estado explícito por criterio y su prueba o condición de cierre. Verifica que las observaciones del navegador en localhost queden separadas de las pruebas de cámara en HTTPS y de la integración de AWS.

## Publicación verificada

- Se verificaron GitHub público y Vercel Hobby en las URLs de la [guía de publicación](PUBLICACION.md).
- En producción se comprobaron HTTPS, JS, WASM, modelo, política de cámara y STOP por teclado. El usuario confirmó los once comandos con webcam física en el laboratorio local. El permiso y la calibración en el dominio publicado quedan pendientes.
- El estado inicial DESARMADO y el mando remoto deshabilitado se verificaron en el dominio público. El CORS de la API para ese origen queda pendiente de validación independiente.
- Mantener capturas, registros e informe institucional fuera del repositorio y del sitio estático.

## Condiciones para cerrar la práctica

- Medir la estabilidad y la pérdida de seguimiento con webcam, verificar el rearme y probar los permisos de cámara en producción.
- Confirmar transporte cifrado, destino WSS y efectos del router de panel con el administrador, según la [auditoría del contrato](API-CONTRACTS.md).
- Verificar REST autenticado, catálogo, vehículo y autorización, y observar la sesión WSS de panel y eventos válidos en una prueba independiente.
- Confirmar un mecanismo autorizado para validar ACK y eventos con el hardware desconectado. Cualquier prueba de movimiento exige autorización separada.
- Dejar evidencia de exclusividad entre joystick y visión si se integra con CONTROL.

