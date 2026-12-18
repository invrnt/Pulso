# Pulso 2 para Omarchy · Linux x86_64

Extrae el archivo tar.gz en una carpeta donde puedas escribir. Desde una terminal abierta dentro de la carpeta Pulso ejecuta:

    ./pulso

Si perdiste los permisos de ejecución, usa chmod +x pulso. No necesitas sudo. El programa utiliza xdg-open para abrir el navegador predeterminado en Wayland. También puedes copiar la dirección completa de la línea PC en Chromium.

1. Pulsa Activar audio en Linux. Comprueba el volumen de la pestaña y la salida de audio seleccionada en Omarchy.
2. Mantén abiertas la terminal y una sola pestaña del panel del PC, preferiblemente visible. Para finalizar pulsa Ctrl+C en la terminal.
3. En Vincular celular, escanea el QR desde la misma red privada. Si no conecta, comprueba la dirección elegida y el acceso a TCP 8765 desde tu red local. No expongas el puerto a Internet. Las personas vinculadas pueden editar y descargar tus sonidos. HTTP no cifra la conexión.
4. Usa Editar para cambiar los botones. Para trasladar tus paletas desde Windows, con Pulso cerrado copia tu Pulso.json junto al ejecutable en una carpeta nueva, o importa las paletas JSON desde el panel.

## Acceso opcional en el menú de Omarchy

Ejecuta ./menu-omarchy.sh desde la carpeta extraída. Requiere Python 3 únicamente para crear el acceso. Busca Pulso en el lanzador de aplicaciones. Si mueves la carpeta, repite el comando. Para quitar el acceso ejecuta ./menu-omarchy.sh --quitar.

Consulta README.es.md para el uso de las paletas y el modo sin conexión del móvil. Las menciones a Windows en los controles equivalen a Linux en esta edición.

## Android agota el tiempo de espera

En Vincular celular abre ¿Se agota el tiempo de espera?, escribe la IP del teléfono que figura en los detalles de su Wi-Fi y pulsa Buscar red. Escanea el nuevo QR y abre el enlace HTTP en Chrome. Si no carga, mantén Pulso abierto y ejecuta ./diagnostico.sh en otra terminal dentro de esta carpeta. Solo consulta la ruta y el servidor local. No modifica el cortafuegos. Si usas UFW y autorizas el teléfono, retira la regla al terminar, especialmente si cambia la IP. No abras el puerto en el router.

## Punto de acceso de Android

Conecta el PC al punto de acceso y abre un QR nuevo. Si caduca la conexión, consulta `ip -4 route show default` en el PC. En un punto de acceso, la dirección que sigue a `via` en la ruta Wi-Fi suele ser la del teléfono. Verifícala antes de introducirla en la ayuda del QR. Si UFW está activo, el panel muestra dos comandos para la IP indicada. El primero permite el acceso y el segundo revoca el permiso. Pulso nunca los ejecuta. Si el router aísla dispositivos, cambia a una red que permita tráfico local.
