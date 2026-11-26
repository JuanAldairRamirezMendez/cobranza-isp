/* Copyright NetAndes Telecom 2026 — Pagos E2E Tests */

import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { hashearContrasena } from '../src/seguridad/password.util.js';

describe('Pagos (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token = '';

  const servidor = () => app.getHttpServer();
  const api = {
    get: (ruta: string) => request(servidor()).get(ruta).set('Authorization', `Bearer ${token}`),
    post: (ruta: string) => request(servidor()).post(ruta).set('Authorization', `Bearer ${token}`),
    put: (ruta: string) => request(servidor()).put(ruta).set('Authorization', `Bearer ${token}`),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    const admin = await prisma.usuario.create({
      data: {
        nombre: 'Admin',
        correo: `admin-pagos-${Date.now()}@test.pe`,
        hashContrasena: hashearContrasena('clave-admin'),
        rol: 'ADMIN',
      },
    });
    const login = await request(servidor())
      .post('/auth/login')
      .send({ correo: admin.correo, contrasena: 'clave-admin' })
      .expect(200);
    token = login.body.acceso;
  });

  beforeEach(async () => {
    // Limpiar en orden inverso de dependencias
    await prisma.pago.deleteMany();
    await prisma.cobro.deleteMany();
    await prisma.contrato.deleteMany();
    await prisma.cliente.deleteMany();
    await prisma.plan.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  function datosClienteBase(sufijo: string) {
    return {
      tipoDocumento: 'DNI' as const,
      documento: `445566${sufijo}`,
      nombres: `Cliente ${sufijo}`,
      direccion: `Dirección ${sufijo}`,
      telefono: `999888${sufijo}`,
      correo: `cliente${sufijo}@ejemplo.pe`,
    };
  }

  it('registra un pago total para un cobro PENDIENTE', async () => {
    // 1. Crear plan
    const plan = await prisma.plan.create({
      data: {
        nombre: `Plan Test Pago ${Date.now()}`,
        velocidadMbps: 50,
        precioMensual: '79.90',
      },
    });

    // 2. Crear cliente y contrato
    const cliente = await prisma.cliente.create({
      data: datosClienteBase('01'),
    });

    const contrato = await prisma.contrato.create({
      data: {
        clienteId: cliente.id,
        planId: plan.id,
        diaVencimiento: 15,
      },
    });

    // 3. Generar cobro PENDIENTE
    const { body } = await api
      .post('/cobros/generar')
      .send({ periodo: '2026-11' });

    expect(body.generados).toBe(1);
    const cobroId = body.cobros[0].id;

    // 4. Registrar pago total
    const { body: pagoBody } = await api
      .post('/pagos')
      .send({
        cobroId,
        monto: '79.90',
        metodoPago: 'TRANSFERENCIA',
      });

    expect(pagoBody.ok).toBe(true);
    expect(pagoBody.pago.monto).toBe('79.90');

    // 5. Verificar que el cobro quedó PAGADO
    const cobroActualizado = await api
      .get(`/cobros/${cobroId}`);

    expect(cobroActualizado.body.estado).toBe('PAGADO');
  });

  it('registra un pago parcial y actualiza estado a PARCIAL', async () => {
    // 1. Crear plan
    const plan = await prisma.plan.create({
      data: {
        nombre: `Plan Test Parcial ${Date.now()}`,
        velocidadMbps: 100,
        precioMensual: '129.00',
      },
    });

    // 2. Crear cliente y contrato
    const cliente = await prisma.cliente.create({
      data: datosClienteBase('02'),
    });

    const contrato = await prisma.contrato.create({
      data: {
        clienteId: cliente.id,
        planId: plan.id,
        diaVencimiento: 20,
      },
    });

    // 3. Generar cobro PENDIENTE
    const { body } = await api
      .post('/cobros/generar')
      .send({ periodo: '2026-11' });

    expect(body.generados).toBe(1);
    const cobroId = body.cobros[0].id;

    // 4. Registrar pago parcial (solo la mitad)
    const { body: pagoBody1 } = await api
      .post('/pagos')
      .send({
        cobroId,
        monto: '64.50', // mitad de 129.00
        metodoPago: 'EFECTIVO',
      });

    expect(pagoBody1.ok).toBe(true);
    expect(pagoBody1.pago.monto).toBe('64.50');

    // 5. Verificar que el cobro quedó PARCIAL
    const cobroActualizado1 = await api
      .get(`/cobros/${cobroId}`);

    expect(cobroActualizado1.body.estado).toBe('PARCIAL');

    // 6. Registrar segundo pago para completar
    const { body: pagoBody2 } = await api
      .post('/pagos')
      .send({
        cobroId,
        monto: '64.50', // resto de 129.00
        metodoPago: 'TRANSFERENCIA',
      });

    expect(pagoBody2.ok).toBe(true);

    // 7. Verificar que el cobro quedó PAGADO
    const cobroActualizado2 = await api
      .get(`/cobros/${cobroId}`);

    expect(cobroActualizado2.body.estado).toBe('PAGADO');
  });

  it('recharga pago mayor al saldo pendiente', async () => {
    // 1. Crear plan
    const plan = await prisma.plan.create({
      data: {
        nombre: `Plan Test Error ${Date.now()}`,
        velocidadMbps: 50,
        precioMensual: '79.90',
      },
    });

    // 2. Crear cliente y contrato
    const cliente = await prisma.cliente.create({
      data: datosClienteBase('03'),
    });

    const contrato = await prisma.contrato.create({
      data: {
        clienteId: cliente.id,
        planId: plan.id,
        diaVencimiento: 15,
      },
    });

    // 3. Generar cobro PENDIENTE
    const { body } = await api
      .post('/cobros/generar')
      .send({ periodo: '2026-11' });

    // 4. Intentar registrar pago mayor al monto (usar ID del cobro generado)
    const { status } = await api
      .post('/pagos')
      .send({
        cobroId: body.cobros[0].id,
        monto: '100.00', // mayor a 79.90
        metodoPago: 'TARJETA',
      });

    expect(status).toBe(400);
  });
});