import { compartidosParaBorrar } from '@facturador/aplicacion';
import { Directory, File, Paths } from 'expo-file-system';

/** La única carpeta que la app expone a otras apps, y solo por la hoja de compartir. */
export const carpetaDeCompartidos = new Directory(Paths.cache, 'compartidos');

/**
 * Borra los PDF y respaldos compartidos que ya tienen un rato. Corre al abrir la app y antes de
 * cada envío, así los datos de clientes no quedan sin cifrar en la caché.
 */
export function limpiarCompartidos(ahora = Date.now()): void {
  if (!carpetaDeCompartidos.exists) return;
  const archivos = carpetaDeCompartidos
    .list()
    .filter((entrada): entrada is File => entrada instanceof File)
    .map((archivo) => ({ archivo, modificado: archivo.lastModified ?? null }));
  for (const archivo of compartidosParaBorrar(archivos, ahora)) archivo.delete();
}

/** La carpeta lista para un archivo nuevo, sin los envíos viejos. */
export function prepararCompartidos(): Directory {
  limpiarCompartidos();
  carpetaDeCompartidos.create({ intermediates: true, idempotent: true });
  return carpetaDeCompartidos;
}
