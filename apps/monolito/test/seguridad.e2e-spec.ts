/* Copyright NetAndes Telecom 2026 — Seguridad y Roles E2E Tests */

import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { hashearContrasena } from '../src/seguridad/password.util.js';

describe('Seguridad y Roles (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const CLAVE = 'clave-secreta-123';

  async function crearUsuario(correo: string, rol: 'ADMIN' | 'COBRANZA' | 'GERENCIA' | 'AUDITOR') {
    return prisma.usuario.create({
      data: { nombre: correo, correo, hashContrasena: hashearContrasena(CLAVE), rol },
    });
  }

  async function iniciarSesion(correo: string): Promise<string> {
    const res = await request(app.getHttpServer()).post('/auth/login').send({ correo, contrasena: CLAVE });
    expect(res.status).toBe(200);
    return res.body.acceso as string;
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.usuario.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health es público y responde 200 sin token', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body.status).toBe('ok');
  });

  it('POST /auth/login es público y devuelve token con credenciales válidas', async () => {
    await crearUsuario('admin@test.pe', 'ADMIN');
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ correo: 'admin@test.pe', contrasena: CLAVE })
      .expect(200);
    expect(typeof res.body.acceso).toBe('string');
  });

  it('POST /auth/login responde 401 con contraseña incorrecta', async () => {
    await crearUsuario('admin@test.pe', 'ADMIN');
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ correo: 'admin@test.pe', contrasena: 'incorrecta' })
      .expect(401);
  });

  it('POST /auth/login responde 401 con correo inexistente', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ correo: 'nadie@test.pe', contrasena: CLAVE })
      .expect(401);
  });

  it('endpoint de negocio sin token responde 401 (protegido por defecto)', async () => {
    await request(app.getHttpServer()).get('/clientes').expect(401);
  });

  it('endpoint de negocio con token válido responde 200', async () => {
    await crearUsuario('cobranza@test.pe', 'COBRANZA');
    const token = await iniciarSesion('cobranza@test.pe');
    await request(app.getHttpServer()).get('/clientes').set('Authorization', `Bearer ${token}`).expect(200);
  });

  it('GET /auth/perfil con token devuelve el usuario autenticado', async () => {
    await crearUsuario('gerencia@test.pe', 'GERENCIA');
    const token = await iniciarSesion('gerencia@test.pe');
    const res = await request(app.getHttpServer())
      .get('/auth/perfil')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body.correo).toBe('gerencia@test.pe');
    expect(res.body.rol).toBe('GERENCIA');
  });

  it('PUT /auth/usuario/:id/rol responde 403 para un rol no administrador', async () => {
    await crearUsuario('cobranza@test.pe', 'COBRANZA');
    const token = await iniciarSesion('cobranza@test.pe');
    await request(app.getHttpServer())
      .put('/auth/usuario/1/rol')
      .set('Authorization', `Bearer ${token}`)
      .send({ rol: 'ADMIN' })
      .expect(403);
  });

  it('POST /cobros/generar responde 403 para un rol no administrador', async () => {
    await crearUsuario('cobranza@test.pe', 'COBRANZA');
    const token = await iniciarSesion('cobranza@test.pe');
    await request(app.getHttpServer())
      .post('/cobros/generar')
      .set('Authorization', `Bearer ${token}`)
      .send({ periodo: '2026-11' })
      .expect(403);
  });

  it('POST /cobros/generar responde 201 para administrador', async () => {
    await crearUsuario('admin@test.pe', 'ADMIN');
    const token = await iniciarSesion('admin@test.pe');
    await request(app.getHttpServer())
      .post('/cobros/generar')
      .set('Authorization', `Bearer ${token}`)
      .send({ periodo: '2026-11' })
      .expect(201);
  });
});