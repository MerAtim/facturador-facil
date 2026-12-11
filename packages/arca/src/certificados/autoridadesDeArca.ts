import type { Ambiente } from '@facturador/aplicacion';

import { desdePem } from '../criptografia/codificacion';

/**
 * Los certificados de las autoridades de ARCA que firman los certificados de WSAA, tal como ARCA los
 * publica en https://www.afip.gob.ar/ws/documentacion/certificados.asp. Con ellos se verifica la
 * firma de lo que carga el usuario: el nombre del emisor solo no alcanza, cualquiera puede armar
 * una autoridad que se llame igual.
 *
 * Cuando ARCA renueve una autoridad, la nueva se agrega a la lista de su ambiente y la vieja se deja
 * hasta que venzan los certificados que firmó. Ver docs/seguridad/modelo_de_amenazas.md.
 */

/**
 * CN=Computadores Test, O=AFIP, C=AR. Vigente del 2022-07-07 al 2030-07-07, firmada por AC Raiz Test.
 * Del archivo Cadena_de_certificacion_homo_2022_2034.zip.
 * SHA-256: 40:FD:CA:A7:BA:F7:66:D3:A6:44:E6:07:59:D4:EA:48:DD:9E:AB:E2:D5:42:EF:EB:5E:F0:73:B6:89:57:76:9E
 */
const COMPUTADORES_TEST_2022 = `
-----BEGIN CERTIFICATE-----
MIID4TCCAsmgAwIBAgIIVZV/yzaQUuIwDQYJKoZIhvcNAQENBQAwMzEVMBMGA1UE
AwwMQUMgUmFpeiBUZXN0MQ0wCwYDVQQKDARBRklQMQswCQYDVQQGEwJBUjAeFw0y
MjA3MDcxMjUwNTlaFw0zMDA3MDcxMjUwNTlaMDgxGjAYBgNVBAMMEUNvbXB1dGFk
b3JlcyBUZXN0MQ0wCwYDVQQKDARBRklQMQswCQYDVQQGEwJBUjCCASIwDQYJKoZI
hvcNAQEBBQADggEPADCCAQoCggEBAK945tuMUJJuN7SqhWstJnfPMgiHPCg/tka8
N2yy/Ci9sncfbe7DCRuNGkU5DxDN6l8IMO9DKiU/d2hsdHUCUylixcImYoB2fwFq
yYlMElYwVQ6uzHdpSyqneU/bFFEpcLVh4Ikl7CstJikefn5GyHwSsralgzNRiuDu
231iNt1b9XV9wi1mFY07TE4yw2okfgcSPWRaWzLbPlM+3YYFNo84dY5pP7krOtqK
IYGRkYy9crWOZndsZ6i0R18dryW4uhkaqzSikqGwvg1FCvyby2xZKTv7ae5CuNJG
q+78QR6C2R40Cde/GSOLc+RVK3aSIy5lA18Q0qe/r6Up7bMZoMECAwEAAaOB8zCB
8DAPBgNVHRMBAf8EBTADAQH/MB8GA1UdIwQYMBaAFOoSJHwE1olNjIN1oiaKCR0Z
/JyrMEEGCCsGAQUFBwEBBDUwMzAxBggrBgEFBQcwAYYlaHR0cDovL2F1dGhob21v
LWV4dC5hZmlwLmdvYi5hci9vY3NwLzBKBgNVHR8EQzBBMD+gPaA7hjlodHRwOi8v
YXV0aGhvbW8tZXh0LmFmaXAuZ29iLmFyL2NybC9hZmlwLXJvb3QtdGVzdC1jYS5j
cmwwHQYDVR0OBBYEFLOy0//96bre3o2vESGc1iB98k9vMA4GA1UdDwEB/wQEAwIB
hjANBgkqhkiG9w0BAQ0FAAOCAQEAo13CI5Bg4kYu4IPulBESERw1HfC8Aa9V56oj
M3Dr/HZ+SS5MRtkJ4kIMrL6VK9c0TDqKuVyckdsIjKuZn6IbIAZdQmsqMpZHwyTf
CYFHAPOvyowqp17PSbe77NLzDtCTIAudSj1UF5eX/6sip0FHy6SdkrHNaFyfdaaF
Eq1d1YnAI2x722urZ9xax39cA9tVzd4t3xNbCa2lMjrNV3UkHQPfJ7Kuc6d+TGci
2rCZ+LHZLziT84BK3A3LM5f9mUUTbe8qKAG3KEKtlkT2f93E83lizAf8r/IwHMQP
YmxVeWCQzOJMOVrsOa6wVH7gfS06//Ysw6cpDt+/PbJScoTmAA==
-----END CERTIFICATE-----
`;

/**
 * CN=Computadores, O=AFIP, C=AR. Vigente del 2024-01-03 al 2035-01-03, firmada por AFIP Root CA 2.
 * Del archivo Cadena_de_certificacion_prod_2024_2035.zip.
 * SHA-256: 92:84:C8:A4:8B:A1:79:1F:AC:74:4A:95:B5:F7:E9:8C:0F:6A:DF:6E:78:6A:CB:84:69:91:11:35:F7:35:A5:1D
 */
const COMPUTADORES_2024 = `
-----BEGIN CERTIFICATE-----
MIIDyzCCArOgAwIBAgIIWwdIzRZnKFUwDQYJKoZIhvcNAQENBQAwNTEXMBUGA1UE
AwwOQUZJUCBSb290IENBIDIxDTALBgNVBAoMBEFGSVAxCzAJBgNVBAYTAkFSMB4X
DTI0MDEwMzEyMzQ0MVoXDTM1MDEwMzEyMzQ0MVowMzEVMBMGA1UEAwwMQ29tcHV0
YWRvcmVzMQ0wCwYDVQQKDARBRklQMQswCQYDVQQGEwJBUjCCASIwDQYJKoZIhvcN
AQEBBQADggEPADCCAQoCggEBAMbq4S98I6cFRHbbd9jWVVavfEbAhV56hE0eA2+L
EJLh1rbn1w7UxaQ7VjQdGiOnPhFRfcYnjNqZAsmqwGvm7aaPTKe5TiUP85zCuRgT
qyFpQ10niJJfHwjP50M/mdXlskPDCNCvdY6mTRZKhGf3t6pj+1Flv0uDWR4qTPM7
yF2W5wlwImRs93vbfnL1shjfXZeZiKEKlkjHO5KsFATVb9yxQWnyd1gfs2uS8gxa
2KoCswYiN2FXMvAt/EU+H2GSz9T1yTb+7Oa9SQCEnX6nKkYd2GP2UUDxyx4M59+Q
ve7Xd/av/SQ2hvavrO8HnLlwvN5zMla3T14CzVQLeg52Rh8CAwEAAaOB4DCB3TAP
BgNVHRMBAf8EBTADAQH/MB8GA1UdIwQYMBaAFK5vpuyUeXRrUDTamTZVs3FdKJoG
MDkGCCsGAQUFBwEBBC0wKzApBggrBgEFBQcwAYYdaHR0cDovL2F1dGguYWZpcC5n
b2IuYXIvb2NzcC8wPwYDVR0fBDgwNjA0oDKgMIYuaHR0cDovL2F1dGguYWZpcC5n
b2IuYXIvY3JsL2FmaXAtcm9vdC1jYS0yLmNybDAdBgNVHQ4EFgQUKw0vyN9h/QjJ
ThHQNZMEbY5b0G4wDgYDVR0PAQH/BAQDAgGGMA0GCSqGSIb3DQEBDQUAA4IBAQA8
2z3Fyh8PDS7Sw2R3HtS7BHN7bRsb2H8NdWhFDcgoY1GfMTCa1ECzIRk8Y1WUeiQt
1Ahx4SeBs5n6B3mnMBD0f6LPNAlgoLWrITvrxj+yDkhGzD09WbgfG1Qg3yy0lBzR
2loIFL19d3ihMRV9cGkrce5tR7JVy1xWHmfm4Xvi/dCoiNCZPI4K3oqc29WOrLEd
5MG8jFnLxvurN6aKpH8++rv1R3c1cvgNDCQqwyvo9oV4cHt0nT2Xc4yW0LW0BTce
28koDvg+sury8nXtHQVmnCSUjQPZjprNipWnCXcYhrRPYcS4bHRsJVbn2tDwJCcZ
TKkMVBPVNkQZ120BLFcn
-----END CERTIFICATE-----
`;

/** Los certificados en DER de las autoridades que firman los certificados de cada ambiente. */
export const AUTORIDADES_DE_ARCA: Readonly<Record<Ambiente, readonly Uint8Array[]>> = {
  homologacion: [desdePem('CERTIFICATE', COMPUTADORES_TEST_2022)],
  produccion: [desdePem('CERTIFICATE', COMPUTADORES_2024)],
};
