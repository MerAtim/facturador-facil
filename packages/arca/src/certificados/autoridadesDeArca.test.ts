import { sha256 } from '@noble/hashes/sha2.js';
import { describe, expect, it } from 'vitest';

import { desdePem } from '../criptografia/codificacion';
import { AUTORIDADES_DE_ARCA } from './autoridadesDeArca';
import { firmadoPor, leerCertificado } from './certificado';

/**
 * Las raíces de ARCA, de los mismos ZIP que las autoridades. La app no las usa: sirven para comprobar
 * con firmas reales de ARCA que la verificación funciona y que las autoridades incluidas son las
 * verdaderas.
 */
const AC_RAIZ_TEST = desdePem(
  'CERTIFICATE',
  `
-----BEGIN CERTIFICATE-----
MIIDSzCCAjOgAwIBAgIIOJx/arkZfLowDQYJKoZIhvcNAQENBQAwMzEVMBMGA1UE
AwwMQUMgUmFpeiBUZXN0MQ0wCwYDVQQKDARBRklQMQswCQYDVQQGEwJBUjAeFw0x
NDA2MDUxMzQ4NTZaFw0zNDA2MDYwMDAwMDBaMDMxFTATBgNVBAMMDEFDIFJhaXog
VGVzdDENMAsGA1UECgwEQUZJUDELMAkGA1UEBhMCQVIwggEiMA0GCSqGSIb3DQEB
AQUAA4IBDwAwggEKAoIBAQDABEDpCYyNVpRfsPD95oxAdAWIWiuKdbCOQY92L/ZN
pceRRIUhzidYRxi9bo6ZFR6tC/0njN9/Lm6Zfrc/vrps7Z+wtlo0zAeWNEDOcdny
NtbMcAmM1wIn9oValyWCG178vlkiZimBurVbZj6NJDa92bc4eJOFcYx6QTHJAstD
JQISRnpzTce+XG7ERk8vYkx1z40NAD4iM5HOtIJdsLKx2Ju2Plr/8hI7NC0maJbC
ckQfHOzSJkL0SMpI0CqpEL7008m6F5i1/CjfvFaXj68pQrS0Piqz8fvi3MuAvoAT
MddEFKn/xdbbP5G+lvQjNzbw34P6uHONAStVB8BhnAdzAgMBAAGjYzBhMB0GA1Ud
DgQWBBTqEiR8BNaJTYyDdaImigkdGfycqzAPBgNVHRMBAf8EBTADAQH/MB8GA1Ud
IwQYMBaAFOoSJHwE1olNjIN1oiaKCR0Z/JyrMA4GA1UdDwEB/wQEAwIBhjANBgkq
hkiG9w0BAQ0FAAOCAQEAlAEaxnLodTy74wPn0OUlSijy86zEwI4z+U5q1S+C3RVs
bl4qZM+G5/4yFChqbEx1aH2TaS8ETimtHkayAz8nyZdOJ6VWBtz/E9S0cjnTUfa9
TdrB6p7Q9lDDSYV0+KBodXOYXuOjfCms6K7FDFBfQq/OqV2es28yfoazjWWnnIWf
zZ72vkL8E6A4t3qhoXyBzUuwQQL58t4ZCF7k0U0xzyYUAl/jmg+IsEjZ3LAvW/zx
827MdsFGIXRqc1RNkS2PPmtzzoSbS++tTXqGrU3SywqH0eb31Lv2PQ6S3usFP2YD
pgFCPRntmLKe6Mn0z6qstEsqoKueslDoRNZdb2x+bg==
-----END CERTIFICATE-----
`,
);

const AFIP_ROOT_CA_2 = desdePem(
  'CERTIFICATE',
  `
-----BEGIN CERTIFICATE-----
MIIDrTCCApWgAwIBAgIIJfHgOpZsfpgwDQYJKoZIhvcNAQENBQAwNTEXMBUGA1UE
AwwOQUZJUCBSb290IENBIDIxDTALBgNVBAoMBEFGSVAxCzAJBgNVBAYTAkFSMB4X
DTE1MTIxNjEzNTM1MVoXDTM1MTEyNTAzMDAwMFowNTEXMBUGA1UEAwwOQUZJUCBS
b290IENBIDIxDTALBgNVBAoMBEFGSVAxCzAJBgNVBAYTAkFSMIIBIjANBgkqhkiG
9w0BAQEFAAOCAQ8AMIIBCgKCAQEAo1qbU6FTo9m5mH8tpVgQPErqv9PqYiN2GLA8
aQmit5D1EeWZgjNoDLQ490Jpka33prp8Nb1/ZcZ40r4pd6gEmyVgIPHVqXwWfXlx
BJd+tlDJlnkLS9ce2mnOiY+wctdRrqAEazeTZVeRYewnFjNGvgaQqxPSyaT6X3LX
TuUmT77Vit4i8REDU9shq8Bw05qDuuQX1XQTGgASqOrGWzfjbLffAlKsUghcnDVu
OwL7rlh89NzFS6u+YrR1YD8ymq8y2tcOc2/I3/WN3U9hGBjwO4WsAudhDnV9MLAt
yTgWTzqInlqQtzS0JoFK1IATfcLftc0BsOHP6kUqgtI7UryeWwIDAQABo4HAMIG9
MB0GA1UdDgQWBBSub6bslHl0a1A02pk2VbNxXSiaBjAPBgNVHRMBAf8EBTADAQH/
MB8GA1UdIwQYMBaAFK5vpuyUeXRrUDTamTZVs3FdKJoGMBkGA1UdIAQSMBAwDgYM
KwYBBAGBu2MBAgEBMD8GA1UdHwQ4MDYwNKAyoDCGLmh0dHA6Ly9hdXRoLmFmaXAu
Z29iLmFyL2NybC9hZmlwLXJvb3QtY2EtMi5jcmwwDgYDVR0PAQH/BAQDAgGGMA0G
CSqGSIb3DQEBDQUAA4IBAQAKouuzospUKiOGza2SQbAeGCQ+C570l0M6Hxz4tSog
KKK1nvJZtHwXr/MuKq0s4/3BMWWQxk3HzIb+w42CaE7JcolwfmjFXGu3y+MXAGv8
CqaSOWqb+OVoshGZpp9qQXJO5o+vG9zmveAvChKQ+CRvfIwvGouNvj8/K8h4mice
KDm02uDAQBcXz0sL7KFl402y+KiPXuZOJExJYjZhlCFOoO9/Gig/8bzBFRhPa0BL
quFsZLTl7QgB/ee1HPyzhncW/P1uCDN7AILl2s+JzBRLow4MPIvfYMyScT8FUicN
7SW0VI2MfOgj4uS8LNenDpl77BHySz3U6OI8EAEc/82+
-----END CERTIFICATE-----
`,
);

const huella = (der: Uint8Array) =>
  Array.from(sha256(der), (byte) => byte.toString(16).padStart(2, '0').toUpperCase()).join(':');

const [computadoresTest] = AUTORIDADES_DE_ARCA.homologacion;
const [computadores] = AUTORIDADES_DE_ARCA.produccion;
if (!computadoresTest || !computadores) throw new Error('Faltan las autoridades de ARCA');

describe('AUTORIDADES_DE_ARCA', () => {
  it('son las que publica ARCA', () => {
    expect(huella(computadoresTest)).toBe(
      '40:FD:CA:A7:BA:F7:66:D3:A6:44:E6:07:59:D4:EA:48:DD:9E:AB:E2:D5:42:EF:EB:5E:F0:73:B6:89:57:76:9E',
    );
    expect(huella(computadores)).toBe(
      '92:84:C8:A4:8B:A1:79:1F:AC:74:4A:95:B5:F7:E9:8C:0F:6A:DF:6E:78:6A:CB:84:69:91:11:35:F7:35:A5:1D',
    );
  });

  it('cada una la emitió la raíz de su ambiente', () => {
    expect(leerCertificado(computadoresTest)?.emisor).toBe('AC Raiz Test');
    expect(leerCertificado(computadores)?.emisor).toBe('AFIP Root CA 2');
  });

  it('las firmó la raíz de ARCA de su ambiente, con SHA-512', () => {
    expect(firmadoPor(computadoresTest, AC_RAIZ_TEST)).toBe(true);
    expect(firmadoPor(computadores, AFIP_ROOT_CA_2)).toBe(true);
  });

  it('no las firmó la raíz del otro ambiente', () => {
    expect(firmadoPor(computadoresTest, AFIP_ROOT_CA_2)).toBe(false);
    expect(firmadoPor(computadores, AC_RAIZ_TEST)).toBe(false);
  });
});
