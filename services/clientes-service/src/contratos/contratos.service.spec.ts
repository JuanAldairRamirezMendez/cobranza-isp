/* Copyright NetAndes Telecom 2026 — Contratos Service (unitarias) */

import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ContratosService, EnumEstadoContrato } from './contratos.service.js';

type MockEventos = { emitirContratoActivado: ReturnType<typeof vi.fn>; emitirContratoActualizado: ReturnType<typeof vi.fn>; emitirContratoSuspendido: ReturnType<typeof vi.fn> };

function crearServicio(prisma: Record<string, unknown>) {
  const eventos: MockEventos = {
    emitirContratoActivado: vi.fn(),
    emitirContratoActualizado: vi.fn(),
    emitirContratoSuspendido: vi.fn(),
  };
  const servicio = new ContratosService(prisma as never, eventos as never);
  return { servicio, eventos };
}

const PLAN_ACTIVO = { id: 1, nombre: 'Hogar 100', activo: true, precioMensual: { toString: () => '89.90' } };
const CLIENTE_ACTIVO = { id: 7, nombres: 'Ana Pérez', activo: true };

describe('ContratosService', () => {
  it('crea el contrato y emite ContratoActivado con el precio del plan', async () => {
    const prisma = {
      plan: { findUnique: vi.fn().mockResolvedValue(PLAN_ACTIVO) },
      cliente: { findUnique: vi.fn().mockResolvedValue(CLIENTE_ACTIVO) },
      contrato: {
        create: vi.fn().mockResolvedValue({
          id: 42,
          clienteId: 7,
          planId: 1,
          fechaAlta: new Date('2026-12-02T00:00:00.000Z'),
          diaVencimiento: 15,
          estado: 'ACTIVO',
          cliente: { id: 7, nombres: 'Ana Pérez' },
          plan: { id: 1, nombre: 'Hogar 100' },
        }),
      },
    };
    const { servicio, eventos } = crearServicio(prisma);

    await servicio.crear({ clienteId: 7, planId: 1, diaVencimiento: 15 });

    expect(eventos.emitirContratoActivado).toHaveBeenCalledWith(
      {
        contratoId: 42,
        clienteId: 7,
        planId: 1,
        fechaAlta: '2026-12-02T00:00:00.000Z',
        diaVencimiento: 15,
        precioMensual: 89.9,
      },
      'contrato-42-alta',
    );
  });

  it('rechaza un plan inactivo', async () => {
    const prisma = {
      plan: { findUnique: vi.fn().mockResolvedValue({ ...PLAN_ACTIVO, activo: false }) },
      cliente: { findUnique: vi.fn().mockResolvedValue(CLIENTE_ACTIVO) },
    };
    const { servicio } = crearServicio(prisma);

    await expect(servicio.crear({ clienteId: 7, planId: 1, diaVencimiento: 15 })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rechaza un cliente inexistente o inactivo', async () => {
    const prisma = {
      plan: { findUnique: vi.fn().mockResolvedValue(PLAN_ACTIVO) },
      cliente: { findUnique: vi.fn().mockResolvedValue(null) },
    };
    const { servicio } = crearServicio(prisma);

    await expect(servicio.crear({ clienteId: 99, planId: 1, diaVencimiento: 15 })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('no permite cambiar el estado de un contrato cancelado', async () => {
    const prisma = {
      contrato: {
        findUnique: vi.fn().mockResolvedValue({
          id: 5,
          estado: EnumEstadoContrato.CANCELADO,
          clienteId: 7,
          planId: 1,
          diaVencimiento: 10,
          plan: { precioMensual: { toString: () => '50.00' } },
        }),
      },
    };
    const { servicio } = crearServicio(prisma);

    await expect(servicio.cambiarEstado(5, EnumEstadoContrato.ACTIVO)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('emite ContratoSuspendido al suspender', async () => {
    const contrato = {
      id: 5,
      estado: EnumEstadoContrato.ACTIVO,
      clienteId: 7,
      planId: 1,
      diaVencimiento: 10,
      plan: { precioMensual: { toString: () => '50.00' } },
    };
    const prisma = {
      contrato: {
        findUnique: vi.fn().mockResolvedValue(contrato),
        update: vi
          .fn()
          .mockResolvedValue({ ...contrato, estado: 'SUSPENDIDO', cliente: {}, plan: { id: 1, nombre: 'X' } }),
      },
    };
    const { servicio, eventos } = crearServicio(prisma);

    await servicio.suspender(5);

    expect(eventos.emitirContratoSuspendido).toHaveBeenCalledWith(
      { contratoId: 5, clienteId: 7 },
      'contrato-5-suspension',
    );
    expect(eventos.emitirContratoActualizado).not.toHaveBeenCalled();
  });

  it('emite ContratoActualizado al cancelar', async () => {
    const contrato = {
      id: 5,
      estado: EnumEstadoContrato.SUSPENDIDO,
      clienteId: 7,
      planId: 1,
      diaVencimiento: 10,
      plan: { precioMensual: { toString: () => '50.00' } },
    };
    const prisma = {
      contrato: {
        findUnique: vi.fn().mockResolvedValue(contrato),
        update: vi
          .fn()
          .mockResolvedValue({ ...contrato, estado: 'CANCELADO', cliente: {}, plan: { id: 1, nombre: 'X' } }),
      },
    };
    const { servicio, eventos } = crearServicio(prisma);

    await servicio.cambiarEstado(5, EnumEstadoContrato.CANCELADO);

    expect(eventos.emitirContratoActualizado).toHaveBeenCalledWith(
      expect.objectContaining({ contratoId: 5, estado: 'CANCELADO', precioMensual: 50 }),
      'contrato-5-actualizacion-cancelado',
    );
  });
});
