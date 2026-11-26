import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('Modelo de datos Prisma (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.auditoria.deleteMany();
    await prisma.recordatorio.deleteMany();
    await prisma.pago.deleteMany();
    await prisma.cobro.deleteMany();
    await prisma.contrato.deleteMany();
    await prisma.cliente.deleteMany();
    await prisma.plan.deleteMany();
    await prisma.usuario.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  it('crea relaciones Plan -> Contrato -> Cliente -> Cobro con Decimal(10,2) exacto', async () => {
    const plan = await prisma.plan.create({
      data: {
        nombre: 'Fibra Hogar 100 Mbps',
        velocidadMbps: 100,
        precioMensual: '79.90',
      },
    });

    const cliente = await prisma.cliente.create({
      data: {
        tipoDocumento: 'DNI',
        documento: '44556677',
        nombres: 'Lucía Paredes',
        direccion: 'Av. Túpac Amaru 120, Comas',
        telefono: '999888777',
        correo: 'lucia.paredes@ejemplo.pe',
      },
    });

    const contrato = await prisma.contrato.create({
      data: {
        clienteId: cliente.id,
        planId: plan.id,
        diaVencimiento: 15,
      },
    });

    const cobro = await prisma.cobro.create({
      data: {
        contratoId: contrato.id,
        periodo: '2026-11',
        monto: plan.precioMensual,
        fechaVencimiento: new Date('2026-11-15T23:59:59.000Z'),
      },
    });

    expect(cobro.monto.toFixed(2)).toBe('79.90');
    expect(cobro.estado).toBe('PENDIENTE');
  });

  it('rechaza documentos de cliente duplicados y cobros duplicados por periodo (P2002)', async () => {
    const plan = await prisma.plan.create({
      data: {
        nombre: 'Fibra Pyme 200 Mbps',
        velocidadMbps: 200,
        precioMensual: '129.00',
      },
    });

    const cliente = await prisma.cliente.create({
      data: {
        tipoDocumento: 'DNI',
        documento: '10203040',
        nombres: 'Carlos Quispe',
        direccion: 'Jr. Unión 45, Independencia',
        telefono: '988777666',
        correo: 'carlos.quispe@ejemplo.pe',
      },
    });

    await expect(
      prisma.cliente.create({
        data: {
          tipoDocumento: 'DNI',
          documento: '10203040',
          nombres: 'Duplicado',
          direccion: 'Otra dirección',
          telefono: '911222333',
          correo: 'otro@ejemplo.pe',
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });

    const contrato = await prisma.contrato.create({
      data: {
        clienteId: cliente.id,
        planId: plan.id,
        diaVencimiento: 10,
      },
    });

    await prisma.cobro.create({
      data: {
        contratoId: contrato.id,
        periodo: '2026-11',
        monto: '129.00',
        fechaVencimiento: new Date('2026-11-10T23:59:59.000Z'),
      },
    });

    await expect(
      prisma.cobro.create({
        data: {
          contratoId: contrato.id,
          periodo: '2026-11',
          monto: '129.00',
          fechaVencimiento: new Date('2026-11-10T23:59:59.000Z'),
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });
});
