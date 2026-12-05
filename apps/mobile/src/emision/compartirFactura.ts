import { conLimiteDeTiempo } from '@facturador/aplicacion';
import {
  htmlDelComprobante,
  nombreDelArchivo,
  type DatosDelDocumento,
} from '@facturador/documentos';
import { File } from 'expo-file-system';
import * as Print from 'expo-print';

import CompartirArchivo from '../../modules/compartir-archivo';
import { prepararCompartidos } from '../infraestructura/compartidos';
import { leerLogo } from '../logo/logoDelEmisor';

/**
 * Un PDF tarda uno o dos segundos. Si el motor web que lo arma se cierra, la promesa no termina
 * nunca y el botón quedaba cargando para siempre: pasado el plazo se avisa que no salió.
 */
const PLAZO_PARA_ARMAR_EL_PDF_MS = 30_000;

/**
 * Convierte el comprobante en PDF y abre la hoja de compartir del sistema con el mensaje para el
 * cliente. El PDF queda en la caché de la app hasta la próxima limpieza.
 */
export async function compartirFactura(
  documento: DatosDelDocumento,
  mensaje: string,
): Promise<void> {
  // Sin logo, o si no se puede leer, la factura sale igual.
  const logo = await leerLogo().catch(() => undefined);
  const { uri } = await conLimiteDeTiempo(
    Print.printToFileAsync({
      html: htmlDelComprobante(logo === undefined ? documento : { ...documento, logo }),
    }),
    PLAZO_PARA_ARMAR_EL_PDF_MS,
    'armar el PDF',
  );

  const destino = new File(
    prepararCompartidos(),
    nombreDelArchivo({
      tipo: documento.comprobante.datos.tipo,
      puntoDeVenta: documento.puntoDeVenta,
      numero: documento.numero,
      receptor: documento.receptor.nombre,
    }),
  );
  if (destino.exists) destino.delete();
  await new File(uri).move(destino);

  await CompartirArchivo.compartir(
    destino.uri,
    'application/pdf',
    mensaje,
    'Compartir comprobante',
  );
}
