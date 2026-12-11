# Publicación

* [Política de privacidad](privacidad.md): lo que se publica para los usuarios y las tiendas.
* [Ficha de la tienda](tienda.md): textos, formularios de seguridad de datos, clasificación y capturas.

## Versión mínima

La app lee [version-minima.json](version-minima.json) desde la rama `main` antes de emitir. Una versión instalada por debajo de `versionMinima` no emite comprobantes y le pide al usuario que actualice; ver comprobantes, compartirlos y hacer respaldos sigue andando.

Cuando una versión publicada tiene una falla grave:

1. Publicar en las tiendas la versión que la corrige.
2. Esperar a que esté disponible para todos.
3. Subir `versionMinima` a esa versión con un PR.

Mientras la app no esté en las tiendas y se reparta como APK, el paso 1 es subir `version` en `apps/mobile/app.json`, compilar el perfil `prueba` con EAS y mandar el enlace a cada usuario. El APK nuevo se instala encima del anterior sin perder datos. Ver [Releases con el APK](#releases-con-el-apk) para un enlace que no vence.

El cambio llega a las apps en minutos. Sin conexión, cada app aplica el último mínimo que conoció. Bajar el mínimo deshace el bloqueo.

## Releases con el APK

Los enlaces de EAS vencen a las pocas semanas. Para uno que no vence, el APK se sube como Release de GitHub:

1. Subir `version` en `apps/mobile/app.json` con un PR y mergearlo.
2. Desde `main` al día y sin cambios: `bash publicacion/publicar-apk.sh`.
3. El script compila el perfil `prueba` en EAS y comprueba el APK: paquete, versión y que tenga la firma de la app. Después crea un **borrador** de Release con el APK y su huella SHA-256.
4. Revisar el borrador en GitHub y publicarlo a mano.

El repo es público: una Release publicada la puede descargar cualquiera. El borrador solo lo ven quienes administran el repo.

Con la Release publicada, el enlace a la última versión es siempre el mismo:

```
https://github.com/MerAtim/facturador-facil/releases/latest/download/facturador-facil.apk
```

El APK de la Release bloquea las capturas de pantalla. Quien use el perfil `beta`, que las permite, pierde ese permiso si actualiza desde la Release.
