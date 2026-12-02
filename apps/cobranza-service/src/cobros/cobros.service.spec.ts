/* Copyright NetAndes Telecom 2026 — Cobros Service (unitarias) */

import { BadRequestException } from '@nestjs/common';
import { CobrosService } from './cobros.service.js';

function crearServicio() {
  return new CobrosService({} as never, {} as never, {} as never);
}

describe('CobrosService', () => {
  it('rechaza un formato de periodo inválido', async () => {
    await expect(crearServicio().generarMensual({ periodo: '2026/11' })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rechaza un mes fuera de rango', async () => {
    await expect(crearServicio().generarMensual({ periodo: '2026-13' })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('capa el día de vencimiento al último día del mes', () => {
    const servicio = crearServicio();
    const calcular = (
      servicio as unknown as {
        calcularFechaVencimiento: (anio: number, mes: number, dia: number) => Date;
      }
    ).calcularFechaVencimiento.bind(servicio);

    expect(calcular(2026, 1, 31).getDate()).toBe(31);
    expect(calcular(2026, 2, 31).getDate()).toBe(28);
    expect(calcular(2024, 2, 31).getDate()).toBe(29);
    expect(calcular(2026, 4, 30).getDate()).toBe(30);
  });
});
