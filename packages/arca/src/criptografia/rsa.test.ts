import { generateKeyPairSync, sign, type KeyObject } from 'node:crypto';

import { describe, expect, it } from 'vitest';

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
    const debil = generateKeyPairSync('rsa', { modulusLength: 1024 });

    expect(
      verificarFirmaRsa(
        spki(debil.publicKey),
        OID.sha256ConRsa,
        datos,
        firmar('sha256', debil.privateKey),
      ),
    ).toBe(false);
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
