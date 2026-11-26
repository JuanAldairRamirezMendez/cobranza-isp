/* Copyright NetAndes Telecom 2026 — Recordatorios E2E Tests */

import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { hashearContrasena } from '../src/seguridad/password.util.js';

describe('Recordatorios (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token = '';

  const servidor = () => app.getHttpServer();
  const api = {
    get: (ruta: string) => request(servidor()).get(ruta).set('Authorization', `Bearer ${token}`),
    post: (ruta: string) => request(servidor()).post(ruta).set('Authorization', `Bearer ${token}`),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    const admin = await prisma.usuario.create({
      data: {
        nombre: 'Admin',
        correo: `admin-record-${Date.now()}@test.pe`,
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
    await prisma.recordatorio.deleteMany();
    await prisma.pago.deleteMany();
    await prisma.cobro.deleteMany();
    await prisma.contrato.deleteMany();
    await prisma.cliente.deleteMany();
    await prisma.plan.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  async function crearCobroConVencimiento(fechaVencimiento: Date) {
    const plan = await prisma.plan.create({ data: { nombre: `Plan ${Date.now()}`, velocidadMbps: 50, precioMensual: '50.00' } });
    const cliente = await prisma.cliente.create({
      data: { tipoDocumento: 'DNI', documento: `4455${String(Date.now()).slice(-6)}`, nombres: 'Cliente Recordatorio', direccion: '', telefono: '', correo: 'cliente@test.pe' },
    });
    const contrato = await prisma.contrato.create({ data: { clienteId: cliente.id, planId: plan.id, diaVencimiento: 5 } });
    return prisma.cobro.create({ data: { contratoId: contrato.id, periodo: '2026-11', monto: '50.00', fechaVencimiento } });
  }

  it('registra recordatorio DIA_VENCIMIENTO y es idempotente', async () => {
    const hoy = new Date();
    await crearCobroConVencimiento(hoy);

    const primera = await api.post('/recordatorios/generar').send({}).expect(201);
    expect(primera.body.enviados).toBe(1);
    expect(primera.body.duplicados).toBe(0);

    const segunda = await api.post('/recordatorios/generar').send({}).expect(201);
    expect(segunda.body.enviados).toBe(0);
    expect(segunda.body.duplicados).toBe(1);

    const lista = await api.get('/recordatorios').expect(200);
    expect(lista.body).toHaveLength(1);
    expect(lista.body[0].tipo).toBe('DIA_VENCIMIENTO');
    expect(lista.body[0].resultado).toBe('SIMULADO');
  });

  it('registra recordatorio PREVIO_3_DIAS para cobros que vencen en 3 días', async () => {
    const en3Dias = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    await crearCobroConVencimiento(en3Dias);

    const res = await api.post('/recordatorios/generar').send({}).expect(201);
    expect(res.body.enviados).toBe(1);

    const lista = await api.get('/recordatorios').expect(200);
    expect(lista.body[0].tipo).toBe('PREVIO_3_DIAS');
  });

  it('no genera recordatorios para cobros que vencen otro día', async () => {
    const en10Dias = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    await crearCobroConVencimiento(en10Dias);

    const res = await api.post('/recordatorios/generar').send({}).expect(201);
    expect(res.body.enviados).toBe(0);
    expect(res.body.duplicados).toBe(0);
  });

  it('endpoint protegido: sin token responde 401', async () => {
    await request(servidor()).get('/recordatorios').expect(401);
  });
});