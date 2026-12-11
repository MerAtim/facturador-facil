import { sha256, sha384, sha512 } from '@noble/hashes/sha2.js';

import { hijos, leer, nulo, octetos, oid, secuencia } from './der';
import { OID } from './oids';

/** Los resúmenes que puede usar una firma RSA de un certificado (RFC 4055). */
const RESUMENES = {
  [OID.sha256ConRsa]: { calcular: sha256, oid: OID.sha256 },
  [OID.sha384ConRsa]: { calcular: sha384, oid: OID.sha384 },
  [OID.sha512ConRsa]: { calcular: sha512, oid: OID.sha512 },
} as const;

export type AlgoritmoDeFirma = keyof typeof RESUMENES;

export const ALGORITMOS_DE_FIRMA = Object.keys(RESUMENES) as readonly AlgoritmoDeFirma[];

/**
 * Verifica una firma RSASSA-PKCS1-v1_5 (RFC 8017, 8.2.2) con la clave pública en SubjectPublicKeyInfo.
 *
 * No se interpreta lo que sale de descifrar la firma: se arma el bloque que tendría que salir y se
 * compara byte a byte. Así no hay lugar para las firmas falsificadas que aprovechan un análisis flojo
 * del relleno.
 */
export function verificarFirmaRsa(
  clavePublica: Uint8Array,
  algoritmo: AlgoritmoDeFirma,
  datos: Uint8Array,
  firma: Uint8Array,
): boolean {
  const clave = leerClaveRsa(clavePublica);
  if (!clave) return false;
  const { modulo, exponente, largo } = clave;
  if (firma.length !== largo) return false;

  const s = aEntero(firma);
  if (s >= modulo) return false;
  const obtenido = aBytes(potenciaModular(s, exponente, modulo), largo);

  const { calcular, oid: oidDelResumen } = RESUMENES[algoritmo];
  const resumen = secuencia(secuencia(oid(oidDelResumen), nulo()), octetos(calcular(datos)));
  const relleno = largo - resumen.length - 3;
  if (relleno < 8) return false;
  const esperado = new Uint8Array(largo);
  esperado[1] = 0x01;
  esperado.fill(0xff, 2, 2 + relleno);
  esperado.set(resumen, largo - resumen.length);

  let diferencia = 0;
  for (let i = 0; i < largo; i++) diferencia |= (obtenido[i] ?? 0) ^ (esperado[i] ?? 0);
  return diferencia === 0;
}

interface ClaveRsa {
  readonly modulo: bigint;
  readonly exponente: bigint;
  /** Largo del módulo en bytes: el de toda firma válida. */
  readonly largo: number;
}

/** SubjectPublicKeyInfo { AlgorithmIdentifier rsaEncryption, BIT STRING RSAPublicKey { n, e } }. */
function leerClaveRsa(spki: Uint8Array): ClaveRsa | undefined {
  try {
    const raiz = leer(spki);
    if (raiz.etiqueta !== 0x30 || raiz.bytes.length !== spki.length) return undefined;
    const [algoritmo, bits] = hijos(raiz);
    const [identificador] = algoritmo ? hijos(algoritmo) : [];
    if (!identificador || !mismosBytes(identificador.bytes, oid(OID.rsa))) return undefined;
    if (bits?.etiqueta !== 0x03 || bits.contenido[0] !== 0) return undefined;

    const [n, e] = hijos(leer(bits.contenido.subarray(1)));
    if (n?.etiqueta !== 0x02 || e?.etiqueta !== 0x02) return undefined;
    const modulo = aEntero(n.contenido);
    const exponente = aEntero(e.contenido);
    // Un módulo de menos de 2048 bits o un exponente par no son de una clave que se pueda confiar.
    if (modulo < 1n << 2047n || exponente < 3n || exponente % 2n === 0n) return undefined;
    return { modulo, exponente, largo: Math.ceil(modulo.toString(16).length / 2) };
  } catch {
    return undefined;
  }
}

function potenciaModular(base: bigint, exponente: bigint, modulo: bigint): bigint {
  let resultado = 1n;
  let b = base % modulo;
  for (let e = exponente; e > 0n; e >>= 1n) {
    if (e & 1n) resultado = (resultado * b) % modulo;
    b = (b * b) % modulo;
  }
  return resultado;
}

function aEntero(bytes: Uint8Array): bigint {
  let hex = '';
  for (const byte of bytes) hex += byte.toString(16).padStart(2, '0');
  return hex === '' ? 0n : BigInt(`0x${hex}`);
}

function aBytes(valor: bigint, largo: number): Uint8Array {
  const hex = valor.toString(16).padStart(largo * 2, '0');
  const bytes = new Uint8Array(largo);
  for (let i = 0; i < largo; i++) bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

function mismosBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, i) => byte === b[i]);
}
