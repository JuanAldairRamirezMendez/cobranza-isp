/* Copyright NetAndes Telecom 2026 — Clientes Service E2E Tests */

import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { crearTokenPrueba } from './helpers/auth.js';

const TOKEN_ADMIN = () => crearTokenPrueba('ADMIN');
const TOKEN_COBRANZA = () => crearTokenPrueba('COBRANZA');
const TOKEN_INTERNO = 'token_interno_de_pruebas_000000';

describe('clientes-service (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let planId: number;
  let clienteId: number;
  let contratoId: number;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.$executeRawUnsafe('TRUNCATE TABLE "Contrato", "Cliente", "Plan" RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health es público y responde 200', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', servicio: 'clientes-service' });
  });

  it('las rutas de negocio exigen autenticación', async () => {
    await request(app.getHttpServer()).get('/planes').expect(401);
    await request(app.getHttpServer()).get('/clientes').expect(401);
    await request(app.getHttpServer()).get('/contratos').expect(401);
  });

  it('un token con rol no permitido recibe 403 al crear un plan', async () => {
    await request(app.getHttpServer())
      .post('/planes')
      .set('Authorization', `Bearer ${crearTokenPrueba('GERENCIA')}`)
      .send({ nombre: 'Prohibido', velocidadMbps: 50, precioMensual: '10.00' })
      .expect(403);
  });

  it('crea un plan y rechaza el nombre duplicado', async () => {
    const res = await request(app.getHttpServer())
      .post('/planes')
      .set('Authorization', `Bearer ${TOKEN_ADMIN()}`)
      .send({ nombre: 'Hogar 100', velocidadMbps: 100, precioMensual: '89.90' })
      .expect(201);
    planId = res.body.id;
    expect(res.body.precioMensual).toBe('89.9');

    await request(app.getHttpServer())
      .post('/planes')
      .set('Authorization', `Bearer ${TOKEN_ADMIN()}`)
      .send({ nombre: 'Hogar 100', velocidadMbps: 200, precioMensual: '99.90' })
      .expect(400);
  });

  it('lista, consulta y actualiza el precio del plan', async () => {
    const lista = await request(app.getHttpServer())
      .get('/planes')
      .set('Authorization', `Bearer ${TOKEN_COBRANZA()}`)
      .expect(200);
    expect(lista.body.totalItems).toBe(1);

    const cambio = await request(app.getHttpServer())
      .put(`/planes/${planId}/cambiar-precio/95.50`)
      .set('Authorization', `Bearer ${TOKEN_ADMIN()}`)
      .expect(200);
    expect(cambio.body.precioMensual).toBe('95.5');

    const resumen = await request(app.getHttpServer())
      .get('/planes/resumen')
      .set('Authorization', `Bearer ${TOKEN_ADMIN()}`)
      .expect(200);
    expect(resumen.body).toEqual({ activo: 1, inactivo: 0, total: 1 });
  });

  it('crea un cliente y rechaza el documento duplicado', async () => {
    const datos = {
      tipoDocumento: 'DNI',
      documento: '70000001',
      nombres: 'Ana Pérez',
      direccion: 'Av. Siempre Viva 100',
      telefono: '999888777',
      correo: 'ana@test.pe',
    };
    const res = await request(app.getHttpServer())
      .post('/clientes')
      .set('Authorization', `Bearer ${TOKEN_COBRANZA()}`)
      .send(datos)
      .expect(201);
    clienteId = res.body.id;

    await request(app.getHttpServer())
      .post('/clientes')
      .set('Authorization', `Bearer ${TOKEN_COBRANZA()}`)
      .send(datos)
      .expect(400);
  });

  it('crea el contrato con datos anidados', async () => {
    const res = await request(app.getHttpServer())
      .post('/contratos')
      .set('Authorization', `Bearer ${TOKEN_COBRANZA()}`)
      .send({ clienteId, planId, diaVencimiento: 15 })
      .expect(201);
    contratoId = res.body.id;
    expect(res.body.estado).toBe('ACTIVO');
    expect(res.body.cliente.nombres).toBe('Ana Pérez');
    expect(res.body.plan.nombre).toBe('Hogar 100');
  });

  it('rechaza contratos con cliente inactivo', async () => {
    await request(app.getHttpServer())
      .put(`/clientes/${clienteId}/inactivar`)
      .set('Authorization', `Bearer ${TOKEN_COBRANZA()}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/contratos')
      .set('Authorization', `Bearer ${TOKEN_COBRANZA()}`)
      .send({ clienteId, planId, diaVencimiento: 10 })
      .expect(404);
  });

  it('suspende un contrato y bloquea cambios si está cancelado', async () => {
    const suspendido = await request(app.getHttpServer())
      .put(`/contratos/${contratoId}/suspender`)
      .set('Authorization', `Bearer ${TOKEN_ADMIN()}`)
      .expect(200);
    expect(suspendido.body.estado).toBe('SUSPENDIDO');

    const cancelado = await request(app.getHttpServer())
      .put(`/contratos/${contratoId}/cambiar-estado/CANCELADO`)
      .set('Authorization', `Bearer ${TOKEN_ADMIN()}`)
      .expect(200);
    expect(cancelado.body.estado).toBe('CANCELADO');

    await request(app.getHttpServer())
      .put(`/contratos/${contratoId}/cambiar-estado/ACTIVO`)
      .set('Authorization', `Bearer ${TOKEN_ADMIN()}`)
      .expect(400);
  });

  it('expone el resumen de contratos por estado', async () => {
    const res = await request(app.getHttpServer())
      .get('/contratos/resumen')
      .set('Authorization', `Bearer ${TOKEN_ADMIN()}`)
      .expect(200);
    expect(res.body).toEqual({ ACTIVO: 0, SUSPENDIDO: 0, CANCELADO: 1, total: 1 });
  });

  it('las rutas internas exigen el token de servicio', async () => {
    await request(app.getHttpServer()).get('/interno/contratos/activos').expect(401);

    const res = await request(app.getHttpServer())
      .get('/interno/contratos/activos')
      .set('x-interno-token', TOKEN_INTERNO)
      .expect(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('la ficha interna devuelve plan y datos de contacto para cobranza', async () => {
    const res = await request(app.getHttpServer())
      .get(`/interno/contratos/${contratoId}/ficha`)
      .set('x-interno-token', TOKEN_INTERNO)
      .expect(200);
    expect(res.body.contratoId).toBe(contratoId);
    expect(res.body.plan.precioMensual).toBe('95.5');
    expect(res.body.cliente.correo).toBe('ana@test.pe');
  });

  it('un token inválido o vencido es rechazado', async () => {
    await request(app.getHttpServer())
      .get('/planes')
      .set('Authorization', 'Bearer token-invalido')
      .expect(401);
  });
});
