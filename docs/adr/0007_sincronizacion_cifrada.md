# 0007 Sincronización cifrada entre dispositivos

**Estado:** propuesta

## Contexto

La ADR 0002 dejó todo en el teléfono y pidió una decisión nueva para usar la app en varios dispositivos. La historia #190 pide tener los mismos clientes, productos y datos del emisor en todos, con tres condiciones:

* Cifrado de punta a punta: quien guarde los datos no puede leerlos.
* Nada de lo sincronizado permite facturar.
* Dos dispositivos que editan a la vez no pierden datos.

La ADR 0006 ya resolvió un formato cifrado, la derivación de claves en código nativo y la validación de lo que entra. Esta decisión se apoya en eso.

Hoy la app la usa una sola persona en un solo teléfono. El diseño se deja escrito ahora y se implementa cuando haga falta, también como base de la app de computadora (#191).

## Decisión

### Dónde se guardan los datos

* En la carpeta de datos de la app del Google Drive del propio usuario (`appDataFolder`). No hay servidor propio ni un lugar donde se junten los datos de todos.
* La app pide solo el permiso `drive.appdata`. Con él no ve ni toca ningún otro archivo del Drive. Google lo clasifica como permiso no sensible: alcanza con la verificación básica de la app.
* Esa carpeta no aparece en la interfaz de Drive ni la ven otras apps. El usuario puede borrarla desde la configuración de Drive.
* A Drive llegan solo archivos cifrados. Google ve la cuenta, cuántos archivos hay, su tamaño y cuándo cambian; nada del contenido.
* Es opcional y se activa a mano. Sin activarla, la app funciona como hasta ahora.

### Qué se sincroniza y qué no

* Sí: los datos del emisor, el logo, los clientes, los productos y los comprobantes emitidos.
* No: la clave privada y el certificado, que no salen del dispositivo (ADR 0002). Cada dispositivo pide su propio certificado.
* No: el punto de venta ni el ambiente. Cada dispositivo factura con su propio punto de venta. ARCA numera los comprobantes por punto de venta y tipo, así que dos dispositivos con el mismo punto de venta pedirían el mismo número. Al sumar un dispositivo, la app rechaza un punto de venta que ya usa otro del grupo.
* No: el registro de errores, la sesión de Google ni nada propio del aparato.
* Todo el grupo factura con un mismo CUIT. Un dispositivo configurado con otro CUIT no se puede sumar, igual que al restaurar un respaldo.

### La clave

* El primer dispositivo genera una clave de sincronización de 32 bytes al azar. Cifra todo lo que sube.
* Cada dispositivo la guarda en su almacén seguro (Keystore o Keychain), como la clave de la base.
* Para sumar un dispositivo o recuperarse hace falta un código de recuperación de 24 caracteres. Lo genera la app y no lo elige el usuario: son 120 bits al azar.
* En Drive va la clave de sincronización cifrada con una clave que sale del código, con PBKDF2 nativo como en la ADR 0006.
* Por qué un código generado y no una contraseña elegida: el archivo con la clave cifrada queda en Drive. Con una contraseña, quien entre a la cuenta de Google podría probar contraseñas sin límite en su computadora. Con 120 bits al azar, eso no termina nunca.
* El código se muestra una sola vez, en una pantalla que no permite capturas. Se pide tipear una parte para confirmar que se anotó, y se sugiere guardarlo en papel o en un gestor de contraseñas.
* Si se pierde el código y queda un dispositivo, se genera uno nuevo sin volver a cifrar los datos: solo cambia el envoltorio de la clave.
* Si se pierden el código y todos los dispositivos, los datos sincronizados no se recuperan. Los comprobantes siguen en ARCA, y queda el respaldo de la ADR 0006 si se hizo.
* Para quitar un dispositivo, por ejemplo uno robado, se genera una clave nueva, se vuelve a cifrar todo y se borra lo viejo. El dispositivo quitado deja de leer lo que se sube después. La app recuerda además revocar el acceso desde la cuenta de Google.

### Formato y conflictos

* Cada dispositivo escribe solo sus propios archivos: un registro de cambios en partes numeradas que nunca se reescriben. Ningún dispositivo pisa los archivos de otro.
* Esto evita un problema de Drive: no ofrece escritura condicional, así que dos dispositivos que escriben el mismo archivo a la vez se pisarían sin enterarse.
* Cada cambio lleva la entidad, su identificador, los campos que cambiaron, una marca de tiempo y el dispositivo que lo hizo. Borrar se registra como un cambio más, una lápida.
* Al fusionar, gana el valor más reciente de cada campo, no de cada registro. Si en un teléfono se cambia el teléfono de un cliente y en otro su domicilio, quedan los dos cambios.
* Si los dos cambian el mismo campo, gana el más reciente. El otro valor queda en el registro y la app avisa qué datos chocaron, para que el usuario elija.
* La marca de tiempo es un reloj lógico híbrido: un reloj mal puesto en un teléfono no desordena los cambios. Una marca de más de un día en el futuro se rechaza.
* Los comprobantes no cambian una vez emitidos, así que fusionarlos es juntarlos. Se identifican por CUIT, ambiente, punto de venta, tipo y número. Si llegan dos distintos con la misma identidad, se queda el local y se avisa, porque es señal de un error.
* Cada dispositivo escribe cada tanto una foto de su estado. Borra sus partes viejas cuando todos los demás dispositivos avisaron que ya las leyeron.

### Cada archivo

* Un binario como el de la ADR 0006, pero sin derivar clave: firma `FFSINC`, versión, nonce de 24 bytes y contenido con XChaCha20-Poly1305 usando la clave de sincronización.
* El dato asociado incluye el encabezado, el dispositivo y el número de parte. Quien tenga acceso a Drive no puede cambiar un archivo de lugar ni hacerlo pasar por otro sin que la etiqueta falle.
* Cada dispositivo recuerda la última parte que leyó de los demás. Una parte con un número más bajo, o una que falta en el medio, se informa y no se aplica.
* Quien entre a la cuenta de Google sí puede borrar los archivos. La sincronización no reemplaza al respaldo: los datos del teléfono siguen siendo los que valen.
* Lo que llega se valida como en un respaldo: tamaño máximo por archivo antes de descifrar, la etiqueta antes de interpretar, y cada registro pasa las mismas validaciones que lo guardado en el teléfono. Lo que no pasa se descarta y se informa.

### La cuenta de Google

* Autorización OAuth para apps instaladas, con PKCE y sin secreto de cliente, pidiendo solo `drive.appdata`. No se pide el correo ni el perfil.
* La sesión se guarda en el almacén seguro y nunca va a los registros.
* El proyecto de Google Cloud queda a nombre del responsable de la app. El cliente de Android se registra con el paquete y la huella del certificado con que firma EAS.
* El proyecto tiene que estar publicado en producción. En modo de prueba, Google vence las autorizaciones a los 7 días y admite hasta 100 usuarios.
* La biblioteca se elige al implementar, con los mismos criterios de siempre: oficial de Google, por un módulo nativo propio como `derivacion-de-clave`, y con al menos 14 días de publicada.

### Cuándo sincroniza

* Al abrir la app, unos segundos después de guardar un cambio, y con un botón. Por ahora no hay tareas en segundo plano.
* Sin conexión todo sigue funcionando y los cambios esperan.

## Alternativas descartadas

* **Servidor propio.** Cuesta todos los meses, junta los datos de todos los usuarios aunque estén cifrados y contradice la ADR 0002.
* **Un solo archivo compartido.** Dos dispositivos que escriben a la vez se pisan, y Drive no ofrece escritura condicional para evitarlo.
* **Contraseña elegida por el usuario.** Permite probar contraseñas sin límite contra el archivo guardado en Drive.
* **Pasar la clave por QR sin código de recuperación.** Es más cómodo, pero si se pierden todos los dispositivos se pierde todo. Se puede sumar más adelante como forma rápida de agregar un dispositivo, además del código.
* **iCloud.** Solo existe en Apple. Drive funciona en Android, en iOS y en computadora.
* **Bibliotecas de CRDT como Automerge o Yjs.** Resuelven mucho más de lo que hace falta y suman dependencias grandes. Con registros simples, gana el campo más reciente alcanza.
* **Respaldo del sistema.** No sirve por lo mismo que en la ADR 0006: la base va cifrada con una clave que no viaja.

## Consecuencias

* La cuenta de Google del usuario pasa a ser parte de lo que hay que cuidar. Quien la controle puede borrar los datos sincronizados y ver cuántos archivos hay y cuándo cambian. No puede leerlos ni modificarlos sin que se note.
* El código de recuperación es una cosa más que guardar.
* Hay que actualizar el modelo de amenazas y la política de privacidad: por primera vez salen datos del teléfono, aunque cifrados y a la cuenta del propio usuario.
* Hay que crear el proyecto de Google Cloud y pasar la verificación básica.

## Plan de trabajo

1. Registro de cambios, reloj y fusión, sin red y con pruebas puras.
2. Formato de los archivos y envoltorio de la clave con el código de recuperación.
3. Proyecto de Google Cloud y verificación básica, a cargo del responsable con una guía paso a paso.
4. Módulo nativo de autorización de Google en Android y cliente de `appDataFolder`.
5. Pantallas: activar, mostrar el código, sumar y quitar dispositivos, avisar choques.
6. Un doble de Drive para las pruebas y un flujo de Maestro.
7. Modelo de amenazas y política de privacidad.
