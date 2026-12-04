# Flashforge

Siga su impresora 3D Flashforge desde Gladys: estado, progreso de la impresión, temperaturas de la boquilla y de la cama, y tiempo restante estimado. Todo queda en su red local: sin nube ni cuenta.

## Configuración

1. Asigne una dirección IP fija a la impresora (ajustes del router) y anótela.
2. Abra la configuración de la integración en Gladys e introduzca la **dirección IP de la impresora** (puerto 8899 por defecto).
3. Pulse **Probar la conexión** y añada la impresora desde la pantalla de descubrimiento.

La impresora se lee en el intervalo elegido (mínimo un minuto). Compatible con impresoras que usan el protocolo de red FlashPrint (Adventurer, Finder, Guider...).

## Dispositivos

Un dispositivo por impresora: estado (lista, imprimiendo, en pausa, calentando, terminada, sin conexión), progreso (%), temperatura de la boquilla, temperatura de la cama y tiempo restante (minutos, estimado según el ritmo de la impresión).

## Escenas y paneles

- Disparadores: **Impresión iniciada**, **Impresión terminada** (variable: nombre del archivo) e **Impresora inaccesible**.
- Acción: **Leer la impresora ahora**, con estado, progreso y temperaturas como salidas.
- Widget: **Impresora 3D**, con mosaicos en directo y un botón de actualización.
