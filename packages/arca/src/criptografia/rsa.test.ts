import { generateKeyPairSync, sign, type KeyObject } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { cadenaBits, entero, hijos, leer, nulo, oid, secuencia } from './der';
import { OID } from './oids';
import { verificarFirmaRsa, type AlgoritmoDeFirma } from './rsa';

const spki = (clave: KeyObject) => new Uint8Array(clave.export({ type: 'spki', format: 'der' }));

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const clave = spki(publicKey);
const otra = spki(generateKeyPairSync('rsa', { modulusLength: 2048 }).publicKey);
const datos = new TextEncoder().encode('lo que firmó la autoridad');

const firmar = (resumen: string, privada = privateKey) =>
  new Uint8Array(sign(resumen, datos, privada));

describe('verificarFirmaRsa', () => {
  it.each<[AlgoritmoDeFirma, string]>([
    [OID.sha256ConRsa, 'sha256'],
    [OID.sha384ConRsa, 'sha384'],
    [OID.sha512ConRsa, 'sha512'],
  ])('acepta una firma válida con %s', (algoritmo, resumen) => {
    expect(verificarFirmaRsa(clave, algoritmo, datos, firmar(resumen))).toBe(true);
  });

  it('rechaza si cambiaron los datos', () => {
    const otros = new TextEncoder().encode('lo que firmó la autoridaD');

    expect(verificarFirmaRsa(clave, OID.sha256ConRsa, otros, firmar('sha256'))).toBe(false);
  });

  it('rechaza si cambió un bit de la firma', () => {
    const firma = firmar('sha256');
    firma[100] = (firma[100] ?? 0) ^ 0x01;

    expect(verificarFirmaRsa(clave, OID.sha256ConRsa, datos, firma)).toBe(false);
  });

  it('rechaza la firma de otra clave', () => {
    expect(verificarFirmaRsa(otra, OID.sha256ConRsa, datos, firmar('sha256'))).toBe(false);
  });

  it('rechaza si el resumen no es el que dice el algoritmo', () => {
    expect(verificarFirmaRsa(clave, OID.sha512ConRsa, datos, firmar('sha256'))).toBe(false);
  });

  it.each([
    ['más corta', (firma: Uint8Array) => firma.subarray(1)],
    ['con un byte de más', (firma: Uint8Array) => Uint8Array.of(0, ...firma)],
    ['vacía', () => new Uint8Array()],
    ['mayor que el módulo', () => new Uint8Array(256).fill(0xff)],
  ])('rechaza una firma %s', (_, cambiar) => {
    expect(verificarFirmaRsa(clave, OID.sha256ConRsa, datos, cambiar(firmar('sha256')))).toBe(
      false,
    );
  });

  it('rechaza una clave RSA de menos de 2048 bits', () => {
    // Se arma a mano en vez de generarla: crear claves débiles, aunque sea en un test, es lo que
    // no se tiene que hacer. Con la clave buena y el mismo armado, la firma vale.
    const armar = (modulo: Uint8Array) =>
      secuencia(
        secuencia(oid(OID.rsa), nulo()),
        cadenaBits(secuencia(entero(modulo), entero(65_537))),
      );
    const moduloDe = (spkiDer: Uint8Array) => {
      const [, bits] = hijos(leer(spkiDer));
      const [n] = hijos(leer(bits?.contenido.subarray(1) ?? new Uint8Array()));
      return n?.contenido ?? new Uint8Array();
    };
    const modulo = moduloDe(clave);
    const firma = firmar('sha256');

    expect(verificarFirmaRsa(armar(modulo), OID.sha256ConRsa, datos, firma)).toBe(true);
    // Los primeros 1024 bits del mismo módulo: una clave de 1024 bits.
    const corto = modulo.subarray(0, (modulo[0] === 0 ? 1 : 0) + 128);
    expect(verificarFirmaRsa(armar(corto), OID.sha256ConRsa, datos, firma.subarray(0, 128))).toBe(
      false,
    );
  });

  it('rechaza una clave que no es RSA', () => {
    const curva = generateKeyPairSync('ec', { namedCurve: 'P-256' });

    expect(
      verificarFirmaRsa(spki(curva.publicKey), OID.sha256ConRsa, datos, firmar('sha256')),
    ).toBe(false);
  });

  it('rechaza una clave que no se puede leer', () => {
    expect(
      verificarFirmaRsa(Uint8Array.of(1, 2, 3), OID.sha256ConRsa, datos, firmar('sha256')),
    ).toBe(false);
  });
});
