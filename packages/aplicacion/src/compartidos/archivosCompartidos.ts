/**
 * Los PDF y respaldos que se comparten quedan en una carpeta de la caché, y los PDF llevan datos
 * de clientes sin cifrar. No se puede saber cuándo terminó de leerlos la app que los recibió (un
 * envío por correo o una subida a la nube pueden tardar), así que se borran los que ya tienen un
 * rato: alcanza para que la otra app los lea y evita que se acumulen.
 */
export const ESPERA_PARA_BORRAR_COMPARTIDOS_MS = 60 * 60 * 1000;

export interface ArchivoCompartido<T> {
  readonly archivo: T;
  /** Última modificación en milisegundos desde 1970; `null` si el sistema no la sabe. */
  readonly modificado: number | null;
}

/** Los que ya se pueden borrar. Sin fecha conocida, se borra: es preferible a dejarlo para siempre. */
export function compartidosParaBorrar<T>(
  archivos: readonly ArchivoCompartido<T>[],
  ahora: number,
): T[] {
  return archivos
    .filter(
      ({ modificado }) =>
        modificado === null || ahora - modificado >= ESPERA_PARA_BORRAR_COMPARTIDOS_MS,
    )
    .map(({ archivo }) => archivo);
}
