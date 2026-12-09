# Publicación

* [Política de privacidad](privacidad.md): lo que se publica para los usuarios y las tiendas.
* [Ficha de la tienda](tienda.md): textos, formularios de seguridad de datos, clasificación y capturas.

## Versión mínima

La app lee [version-minima.json](version-minima.json) desde la rama `main` antes de emitir. Una versión instalada por debajo de `versionMinima` no emite comprobantes y le pide al usuario que actualice; ver comprobantes, compartirlos y hacer respaldos sigue andando.

Cuando una versión publicada tiene una falla grave:

1. Publicar en las tiendas la versión que la corrige.
2. Esperar a que esté disponible para todos.
3. Subir `versionMinima` a esa versión con un PR.

Mientras la app no esté en las tiendas y se reparta como APK, el paso 1 es subir `version` en `apps/mobile/app.json`, compilar el perfil `prueba` con EAS y mandar el enlace a cada usuario. El APK nuevo se instala encima del anterior sin perder datos.

El cambio llega a las apps en minutos. Sin conexión, cada app aplica el último mínimo que conoció. Bajar el mínimo deshace el bloqueo.
