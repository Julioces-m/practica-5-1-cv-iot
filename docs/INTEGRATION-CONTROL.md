# Integración futura con CONTROL

La integración queda pendiente de validación con el propietario de CONTROL. Antes de habilitarla, verifica los once IDs, incluidos STOP y los comandos de luz y sonido, así como autenticación, garantías de parada y confirmaciones.

El laboratorio cuenta con cliente de diagnóstico REST y clientes de sesión REST y WSS detrás de un bloqueo. La [auditoría de contratos](API-CONTRACTS.md) identifica discrepancias entre los clientes WSS publicados y la copia local de CONTROL. Para continuar hace falta la versión desplegada, el destino TLS efectivo del puente y una manera autorizada de observar eventos con hardware desconectado. La copia local de FastAPI escribe el estado del vehículo al abrir su ruta WSS histórica.

## Exclusividad con joystick

1. El futuro árbitro de CONTROL debe asignar **una sola fuente de mando** a la vez, joystick o visión. Cada entrada debe quedar vinculada a la fuente y a la sesión vigentes.
2. Al pedir un cambio, bloquear capturas nuevas de ambas fuentes, invalidar pendientes de la fuente saliente y emitir STOP con prioridad mediante la vía aprobada.
3. Mantener el arbitraje desarmado hasta obtener la evidencia de parada que exija el contrato. Ante fallo, tiempo de espera o pérdida de comunicación, el arbitraje permanece desarmado.
4. Habilitar únicamente la nueva fuente tras comprobar su neutral y solicitar rearme manual. Descartar entradas y confirmaciones tardías de la fuente o sesión anterior.

CONTROL deberá arbitrar la transición, de modo que una pestaña suspendida o cerrada carezca de autoridad para continuar el movimiento. La protección física y el comportamiento con pérdida de red deben validarse aparte antes de activar cualquier salida.

