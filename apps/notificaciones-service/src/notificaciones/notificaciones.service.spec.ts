/* Copyright NetAndes Telecom 2026 — NotificacionesService Tests */

import { Test } from '@nestjs/testing';
import { NotificacionesService } from './notificaciones.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('NotificacionesService', () => {
  let servicio: NotificacionesService;
  const prismaMock = {
    recordatorio: {
      findUnique: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
    },
  };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        NotificacionesService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    servicio = module.get(NotificacionesService);
    vi.clearAllMocks();
  });

  it('crea un recordatorio si no existe (idempotente)', async () => {
    prismaMock.recordatorio.findUnique.mockResolvedValue(null);
    prismaMock.recordatorio.create.mockResolvedValue({ id: 1 });

    await servicio.crearRecordatorioSiNoExiste(10, 'PREVIO_3_DIAS', '2026-12-15');

    expect(prismaMock.recordatorio.findUnique).toHaveBeenCalledWith({
      where: { cobroId_tipo: { cobroId: 10, tipo: 'PREVIO_3_DIAS' } },
    });
    expect(prismaMock.recordatorio.create).toHaveBeenCalledTimes(1);
  });

  it('no crea duplicados cuando el recordatorio ya existe', async () => {
    prismaMock.recordatorio.findUnique.mockResolvedValue({ id: 1 });

    await servicio.crearRecordatorioSiNoExiste(10, 'PREVIO_3_DIAS', '2026-12-15');

    expect(prismaMock.recordatorio.create).not.toHaveBeenCalled();
  });

  it('cancela recordatorios pendientes (SIMULADO) de un cobro', async () => {
    prismaMock.recordatorio.updateMany.mockResolvedValue({ count: 2 });

    await servicio.cancelarRecordatoriosPendientes(10);

    expect(prismaMock.recordatorio.updateMany).toHaveBeenCalledWith({
      where: { cobroId: 10, resultado: 'SIMULADO' },
      data: { resultado: 'ENVIADO', detalle: 'Cancelado por pago registrado' },
    });
  });

  it('envía recordatorios pendientes y marca como ENVIADO', async () => {
    prismaMock.recordatorio.findMany.mockResolvedValue([
      { id: 1, cobroId: 10, tipo: 'PREVIO_3_DIAS' },
    ]);
    prismaMock.recordatorio.update.mockResolvedValue({ id: 1 });

    const enviados = await servicio.enviarRecordatoriosPendientes();

    expect(enviados).toBe(1);
    expect(prismaMock.recordatorio.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { resultado: 'ENVIADO', detalle: 'Enviado (simulado)' },
    });
  });
});
