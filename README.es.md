# Pulso · Botonera portátil

[English](README.md) · [Descargas](https://github.com/invrnt/Pulso/releases/latest) · [Guía de Omarchy](OMARCHY.es.md) · [Licencia MIT](LICENSE)

La interfaz se abre en inglés. Elige **Español** en la parte superior. Cada navegador guarda su preferencia.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/invrnt/Pulso/main/docs/dark.png">
  <img src="https://raw.githubusercontent.com/invrnt/Pulso/main/docs/desktop.png" alt="Pulso con cuatro botones de sonido, modos de reproducción y controles de volumen">
</picture>

[Vista móvil](https://raw.githubusercontent.com/invrnt/Pulso/main/docs/mobile.png) · [Editor](https://raw.githubusercontent.com/invrnt/Pulso/main/docs/editor.png)

Cambia de tema con el sol o la luna. **Mostrar más botones** revela las posiciones vacías. **Editar** muestra la paleta completa. Abre **…** junto a Editar para administrar paletas y descargar una copia sin conexión. La barra inferior muestra el sonido activo, el volumen, el silencio y la parada general.

## Instalación en Linux x86_64

Ejecuta el comando en Bash con Python 3.9 o superior, curl y sha256sum. No requiere sudo. Puedes [revisar el instalador](https://github.com/invrnt/Pulso/blob/v2.3.0/scripts/install.py) antes de usarlo.

```bash
(set -eu; f=$(mktemp); trap 'rm -f "$f"' EXIT; curl -fsSL --proto '=https' --proto-redir '=https' https://raw.githubusercontent.com/invrnt/Pulso/v2.3.0/scripts/install.py -o "$f"; echo "53c0b1a26c5ac1f520c2d6f929b1395b514b823f7276f1408c5554b40931223c  $f" | sha256sum -c - && python3 -I "$f")
```

Se verifica el SHA-256 del script antes de ejecutarlo y la huella del paquete publicada por GitHub antes de instalar. Esto depende de la confianza en el repositorio y en GitHub. Inicia con `~/.local/bin/pulso`. Para actualizar, cierra Pulso y ejecuta `~/.local/bin/pulso update`.

La instalación en `~/.local/share/pulso` es independiente de tu carpeta portátil. Si ya usas Pulso 2.2 o posterior y quieres mantener esa carpeta, utiliza el comando siguiente en ella.


## Linux y Omarchy x86_64

Extrae Pulso-Omarchy-x86_64.tar.gz y ejecuta `./pulso` en la carpeta Pulso. Para actualizar desde v2.5.0 cierra la aplicación y ejecuta:

    ./pulso update

Consulta la versión con `./pulso --version`. Pulso verifica el SHA-256 de GitHub Releases y sustituye solo el binario que incluye el panel. Conserva Pulso.json, Audios, documentos y scripts. En versiones anteriores sustituye una vez el archivo pulso por el del paquete nuevo. No uses sudo.

Si tienes una versión entre 2.2 y 2.4, ejecuta una vez `pulso --update`. Desde 2.5 usa `pulso update`. En una carpeta portable añade `./` al comando. Solo la descarga de actualizaciones requiere internet.

## Mando sin internet

Conecta el PC al punto de acceso del móvil o usa la misma red Wi-Fi. Pulsa **Vincular celular** en el PC y abre el QR en el navegador del teléfono. Si pide un PIN, usa el que aparece bajo el QR. El mando sigue la paleta del PC sin descargar las pistas. Mantén abierta la pestaña del PC. Para tocar sin conexión al PC, exporta el HTML con los audios antes de desconectar.

En una pantalla táctil, mantén un dedo en el volumen y toca las pistas con otro.

En **Mezclar**, vuelve a tocar una pista para detener solo esa grabación, incluso desde otro botón con el mismo audio. Si vuelves a tocarla, empieza desde el principio. Se respeta el fundido de salida configurado.

## Compilaciones

Desde Linux x86_64 con Go 1.20.14, zip y tar ejecuta `./build.sh`. Actions prueba y compila en main y en solicitudes de cambios. Para publicar una versión estable sube una etiqueta nueva como `v2.2.1`. El flujo publica Linux, Windows, Android (HTML), el binario del actualizador y SHA256SUMS.


## Inicio en Windows

Extrae el ZIP en una carpeta con permiso de escritura. Ejecuta Pulso.exe, permite acceso solo a redes privadas y conserva la consola abierta. Si el navegador no se abre, copia la dirección completa de la línea PC. Pulsa Activar audio en Windows. Usa una sola pestaña de escritorio, visible mientras controlas desde el móvil, para evitar que el navegador retrase las órdenes en segundo plano.

Pulsa Vincular celular y escanea el QR desde la misma red. Cambiar red muestra otra dirección disponible. También puedes abrir en el móvil la dirección Android de la consola e introducir el PIN. Cierra la consola para invalidar el QR y el PIN.

Cualquier persona vinculada puede editar, descargar y reproducir toda la colección. HTTP no cifra los datos. Usa una red de confianza, evita compartir capturas del QR y no expongas el puerto TCP 8765 a Internet.

## Uso

- Toca un espacio vacío para añadir un WAV o MP3. Para cambiar un botón, usa Editar, selecciona el botón, cambia los campos, guarda y pulsa Listo. También sirve el clic derecho.
- Elige color, nombre, icono (texto o emoji), volumen, atajo de una letra o cifra, bucle, entrada y salida en segundos. Global sigue el selector Mezclar o Reemplazar. Cada botón puede tener su propia regla.
- Toca otra vez un bucle para apagarlo con fundido. Detener todo o Escape corta inmediatamente los sonidos de la salida seleccionada. Hay hasta 12 voces simultáneas. Los atajos se aplican a la paleta visible con la página enfocada.
- Arrastra en modo edición o usa Mover a… para intercambiar dos botones. La sección Configurar paleta permite cambiar el tamaño de 1 a 120, renombrar, eliminar, exportar o importar JSON con los audios. Cada paleta comienza con 30 botones. Máximo 32 paletas.
- La selección de paleta es independiente por pantalla. Las ediciones, el modo global y el volumen maestro se comparten en la sesión. Espera a que aparezca Guardado en Windows antes de cerrar.
- Al inicio se leen los WAV y MP3 de Audios si todavía no existe Pulso.json. Tras editar, Pulso.json contiene la colección completa. Copia toda la carpeta para trasladarla y guarda una copia de seguridad del JSON. Añade nuevos sonidos desde el editor. El límite es 64 MiB de JSON, aproximadamente 47 MiB de audios en total. Usa clips cortos. La primera reproducción requiere decodificación.

## Android

Desde el panel vinculado, Sonar en este móvil cambia la salida de las próximas pulsaciones. Detén los sonidos de Windows antes de cambiar si no quieres que sigan sonando allí. Las ediciones siguen sincronizadas mientras haya red.

Para usarlo sin PC, abre Configurar paleta y elige Descargar versión sin conexión antes de desconectarte. Abre Pulso-offline.html en un navegador con JavaScript y Web Audio. Pulso-Android.html incluye solo los ejemplos iniciales. Si el visor de archivos muestra código, elige Abrir con Chrome u otro navegador que permita HTML local. Algunos gestores Android lo restringen. Es un archivo web autónomo, no un APK.

El modo sin conexión intenta guardar cambios en IndexedDB si está disponible. Descarga otra copia HTML para conservarlos con seguridad. Puedes importar una paleta JSON de vuelta en Windows. El HTML contiene todos los audios y carece de credenciales de vinculación.

## Requisitos y verificación

Ejecutable x86 sin firma para Windows 7, 8, 8.1, 10 y 11 con navegador compatible con Chromium 109 o más reciente. Internet Explorer es incompatible. Windows antiguos y sus últimas versiones de navegador ya no reciben parches. Compatibilidad física pendiente de comprobar. El HTML no requiere instalación de dependencias.

Compilar desde Linux con Go 1.20.14, última serie compatible con Windows 7 y 8, ya fuera de soporte:

    go test ./...
    go vet ./...
    GOOS=windows GOARCH=386 go build -trimpath -ldflags="-s -w" -o Pulso.exe .

Para la prueba de integración con Chromium y Playwright para Python:

    go build -o /tmp/studioapp .
    python3 tests/smoke.py /tmp/studioapp

La prueba carga el contenido del archivo exportado en un navegador aislado sin red. No comprueba el gestor de archivos Android ni la salida física del altavoz.
