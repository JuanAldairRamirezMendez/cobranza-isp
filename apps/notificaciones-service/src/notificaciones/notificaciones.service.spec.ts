/* Copyright NetAndes Telecom 2026 — NotificacionesService Tests */

import { Test } from '@nestjs/testing';
import type { PagoRegistradoDatos } from '@cobranza/eventos';
import { NotificacionesService } from './notificaciones.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AwsDemoService } from '../aws/aws-demo.service.js';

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
  const awsMock = {
    habilitado: false,
    enviarRecordatorio: vi.fn(),
    subirComprobantePago: vi.fn(),
  };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        NotificacionesService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AwsDemoService, useValue: awsMock },
      ],
    }).compile();

    servicio = module.get(NotificacionesService);
    vi.clearAllMocks();
    awsMock.habilitado = false;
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

  it('con DEMO_AWS activo envía por SES y guarda el messageId', async () => {
    awsMock.habilitado = true;
    prismaMock.recordatorio.findMany.mockResolvedValue([
      { id: 1, cobroId: 10, tipo: 'PREVIO_3_DIAS', fechaVencimiento: new Date('2026-12-15') },
    ]);
    prismaMock.recordatorio.update.mockResolvedValue({ id: 1 });
    awsMock.enviarRecordatorio.mockResolvedValue({
      messageId: 'mensaje-123',
      bucket: 'netandes-comprobantes',
      clave: 'correos/recordatorio-1.json',
    });

    const enviados = await servicio.enviarRecordatoriosPendientes();

    expect(enviados).toBe(1);
    expect(awsMock.enviarRecordatorio).toHaveBeenCalledTimes(1);
    expect(prismaMock.recordatorio.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: {
        resultado: 'ENVIADO',
        detalle:
          'Enviado por SES (mensaje-123); copia en s3://netandes-comprobantes/correos/recordatorio-1.json',
      },
    });
  });

  it('marca FALLIDO si el envío por SES falla', async () => {
    awsMock.habilitado = true;
    prismaMock.recordatorio.findMany.mockResolvedValue([
      { id: 1, cobroId: 10, tipo: 'PREVIO_3_DIAS', fechaVencimiento: new Date('2026-12-15') },
    ]);
    prismaMock.recordatorio.update.mockResolvedValue({ id: 1 });
    awsMock.enviarRecordatorio.mockRejectedValue(new Error('SES no disponible'));

    const enviados = await servicio.enviarRecordatoriosPendientes();

    expect(enviados).toBe(0);
    expect(prismaMock.recordatorio.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { resultado: 'FALLIDO', detalle: 'Error: SES no disponible' },
    });
  });

  it('registra el comprobante de pago en S3 cuando la demo está activa', async () => {
    awsMock.habilitado = true;
    const datos: PagoRegistradoDatos = {
      pagoId: 7,
      cobroId: 10,
      monto: 99.9,
      medioPago: 'TRANSFERENCIA',
      fecha: '2026-12-08T00:00:00.000Z',
    };

    await servicio.registrarComprobantePago(datos);

    expect(awsMock.subirComprobantePago).toHaveBeenCalledWith(datos);
  });

  it('no toca S3 para comprobantes si la demo está apagada', async () => {
    const datos: PagoRegistradoDatos = {
      pagoId: 7,
      cobroId: 10,
      monto: 99.9,
      medioPago: 'TRANSFERENCIA',
      fecha: '2026-12-08T00:00:00.000Z',
    };

    await servicio.registrarComprobantePago(datos);

    expect(awsMock.subirComprobantePago).not.toHaveBeenCalled();
  });
});
