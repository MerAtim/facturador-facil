import { describe, expect, it } from 'vitest';

import { compartidosParaBorrar, ESPERA_PARA_BORRAR_COMPARTIDOS_MS } from './archivosCompartidos';

const ahora = Date.UTC(2026, 11, 5, 12);

describe('compartidosParaBorrar', () => {
  it('deja los recientes, que la otra app todavía puede estar leyendo', () => {
    const recien = { archivo: 'factura.pdf', modificado: ahora - 1_000 };

    expect(compartidosParaBorrar([recien], ahora)).toEqual([]);
  });

  it('borra los que pasaron la espera', () => {
    const viejo = { archivo: 'factura.pdf', modificado: ahora - ESPERA_PARA_BORRAR_COMPARTIDOS_MS };
    const recien = { archivo: 'respaldo.ffresp', modificado: ahora - 1_000 };

    expect(compartidosParaBorrar([viejo, recien], ahora)).toEqual(['factura.pdf']);
  });

  it('borra los que no tienen fecha conocida', () => {
    expect(compartidosParaBorrar([{ archivo: 'x.pdf', modificado: null }], ahora)).toEqual([
      'x.pdf',
    ]);
  });
});
