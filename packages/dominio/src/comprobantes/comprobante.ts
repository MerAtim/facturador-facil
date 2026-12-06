import type { FechaCalendario } from '../compartido/fechaCalendario';
import { exito, fallo, type Resultado } from '../compartido/resultado';
import type { IdentificacionReceptor } from '../contribuyente/identificacionReceptor';
import type { Cantidad } from '../importes/cantidad';
import { Dinero, siEntra } from '../importes/dinero';
import { UnidadDeMedida } from '../importes/unidadDeMedida';
import type { AlicuotaIva } from '../iva/alicuotaIva';
import { calcularDesdePrecioFinal, calcularDesdePrecioNeto } from '../iva/calculoIva';
import { incluyeServicios, type Concepto, type PeriodoDeServicio } from './concepto';
import type { CondicionIvaReceptor } from './condicionIvaReceptor';
import type { TipoComprobante } from './tipoComprobante';

export type ModoDePrecio = 'final' | 'neto';

export interface ItemComprobante {
  readonly descripcion: string;
  readonly cantidad: Cantidad;
  /** Sin unidad son unidades, como en el facturador de ARCA. */
  readonly unidad?: UnidadDeMedida;
  readonly precioUnitario: Dinero;
  /** Obligatoria en las clases que informan IVA. En la clase C se ignora. */
  readonly alicuota?: AlicuotaIva;
}

export interface TotalPorAlicuota {
  readonly alicuota: AlicuotaIva;
  readonly neto: Dinero;
  readonly iva: Dinero;
}

export interface Totales {
  readonly neto: Dinero;
  readonly iva: Dinero;
  readonly total: Dinero;
  readonly porAlicuota: readonly TotalPorAlicuota[];
}

export interface Autorizacion {
  readonly cae: string;
  readonly vencimiento: FechaCalendario;
}

/** La factura que ajusta una nota de crédito o de débito. Se informa a ARCA en CbtesAsoc. */
export interface ComprobanteAsociado {
  readonly tipo: TipoComprobante;
  readonly puntoDeVenta: number;
  readonly numero: number;
  readonly fechaDeEmision: FechaCalendario;
}

export interface DatosComprobante {
  readonly tipo: TipoComprobante;
  readonly receptor: CondicionIvaReceptor;
  readonly identificacionReceptor: IdentificacionReceptor;
  readonly modoDePrecio: ModoDePrecio;
  readonly items: readonly ItemComprobante[];
  readonly fechaDeEmision: FechaCalendario;
  readonly concepto: Concepto;
  readonly periodoDeServicio?: PeriodoDeServicio;
  /** Obligatorio en las notas de crédito y débito. Una factura no lleva. */
  readonly asociado?: ComprobanteAsociado;
}

export type MotivoComprobanteInvalido =
  | 'sin_items'
  | 'descripcion_vacia'
  | 'falta_alicuota'
  | 'receptor_no_admite_clase'
  | 'falta_periodo_de_servicio'
  | 'periodo_de_servicio_no_corresponde'
  | 'periodo_de_servicio_invertido'
  | 'vencimiento_de_pago_anterior_a_emision'
  | 'falta_comprobante_asociado'
  | 'asociado_no_corresponde'
  | 'asociado_de_otro_tipo'
  | 'anterior_al_asociado'
  | 'cae_invalido'
  | 'ya_autorizado'
  | 'importe_excedido';

export interface ComprobanteInvalido {
  readonly tipo: 'comprobante_invalido';
  readonly motivo: MotivoComprobanteInvalido;
}

const FORMATO_CAE = /^\d{14}$/;

export class Comprobante {
  private constructor(
    readonly datos: DatosComprobante,
    readonly totales: Totales,
    readonly autorizacion?: Autorizacion,
  ) {}

  static crear(datos: DatosComprobante): Resultado<Comprobante, ComprobanteInvalido> {
    const { tipo, receptor, items } = datos;

    if (items.length === 0) return invalido('sin_items');
    if (items.some((item) => item.descripcion.trim() === '')) return invalido('descripcion_vacia');
    if (tipo.informaIva() && items.some((item) => !item.alicuota)) {
      return invalido('falta_alicuota');
    }
    if (!receptor.admiteClase(tipo.clase)) return invalido('receptor_no_admite_clase');

    const errorDeFechas = validarFechas(datos);
    if (errorDeFechas) return invalido(errorDeFechas);

    const errorDelAsociado = validarAsociado(datos);
    if (errorDelAsociado) return invalido(errorDelAsociado);

    const totales = siEntra(() => calcularTotales(datos));
    if (!totales) return invalido('importe_excedido');

    return exito(new Comprobante(datos, totales));
  }

  estaAutorizado(): boolean {
    return this.autorizacion !== undefined;
  }

  /** Registra el CAE que otorgó ARCA. Un comprobante autorizado ya no cambia. */
  autorizar(
    cae: string,
    vencimiento: FechaCalendario,
  ): Resultado<Comprobante, ComprobanteInvalido> {
    if (this.estaAutorizado()) return invalido('ya_autorizado');
    if (!FORMATO_CAE.test(cae)) return invalido('cae_invalido');

    return exito(new Comprobante(this.datos, this.totales, { cae, vencimiento }));
  }
}

const invalido = (motivo: MotivoComprobanteInvalido) =>
  fallo<ComprobanteInvalido>({ tipo: 'comprobante_invalido', motivo });

function validarFechas({
  concepto,
  periodoDeServicio: periodo,
  fechaDeEmision,
}: DatosComprobante): MotivoComprobanteInvalido | undefined {
  if (!incluyeServicios(concepto)) {
    return periodo ? 'periodo_de_servicio_no_corresponde' : undefined;
  }
  if (!periodo) return 'falta_periodo_de_servicio';
  if (periodo.hasta.esAnteriorA(periodo.desde)) return 'periodo_de_servicio_invertido';
  if (periodo.vencimientoDePago.esAnteriorA(fechaDeEmision)) {
    return 'vencimiento_de_pago_anterior_a_emision';
  }
  return undefined;
}

/** Una nota ajusta una factura de su misma clase, emitida antes o el mismo día. */
function validarAsociado({
  tipo,
  asociado,
  fechaDeEmision,
}: DatosComprobante): MotivoComprobanteInvalido | undefined {
  if (tipo.naturaleza === 'factura') return asociado ? 'asociado_no_corresponde' : undefined;
  if (!asociado) return 'falta_comprobante_asociado';
  if (asociado.tipo.naturaleza !== 'factura' || asociado.tipo.clase !== tipo.clase) {
    return 'asociado_de_otro_tipo';
  }
  if (fechaDeEmision.esAnteriorA(asociado.fechaDeEmision)) return 'anterior_al_asociado';
  return undefined;
}

export const unidadDe = (item: ItemComprobante): UnidadDeMedida =>
  item.unidad ?? UnidadDeMedida.UNIDADES;

/**
 * Precio unitario por cantidad, redondeado al centavo. En el modo de precio del comprobante.
 * Lanza `ImporteExcedido` si pasa el máximo; en un comprobante creado nunca pasa.
 */
export const importeDe = (item: ItemComprobante): Dinero =>
  item.precioUnitario.multiplicarPorFraccion(...item.cantidad.comoFraccion());

const sumar = (importes: readonly Dinero[]): Dinero =>
  importes.reduce((total, importe) => total.sumar(importe), Dinero.CERO);

/**
 * Agrupa por alícuota y calcula neto e IVA una sola vez por grupo: un único redondeo por alícuota,
 * que coincide con el bloque Iva que se informa a ARCA.
 *
 * Es el mismo cálculo que hace `Comprobante.crear`. Las pantallas lo usan para mostrar los totales
 * mientras se carga el comprobante, así lo que se ve coincide con lo que se informa.
 *
 * Lanza `ImporteExcedido` si algún importe pasa el máximo: con lo que escribe el usuario, envolverlo
 * en `siEntra`.
 */
export function calcularTotales({
  tipo,
  modoDePrecio,
  items,
}: Pick<DatosComprobante, 'tipo' | 'modoDePrecio' | 'items'>): Totales {
  if (!tipo.informaIva()) {
    const total = sumar(items.map(importeDe));
    return { neto: total, iva: Dinero.CERO, total, porAlicuota: [] };
  }

  const grupos = new Map<AlicuotaIva, Dinero[]>();
  for (const item of items) {
    if (!item.alicuota) continue;
    grupos.set(item.alicuota, [...(grupos.get(item.alicuota) ?? []), importeDe(item)]);
  }

  const calcular = modoDePrecio === 'final' ? calcularDesdePrecioFinal : calcularDesdePrecioNeto;
  const porAlicuota = [...grupos].map(([alicuota, importes]) => {
    const { neto, iva } = calcular(sumar(importes), alicuota);
    return { alicuota, neto, iva };
  });

  const neto = sumar(porAlicuota.map((grupo) => grupo.neto));
  const iva = sumar(porAlicuota.map((grupo) => grupo.iva));
  return { neto, iva, total: neto.sumar(iva), porAlicuota };
}
