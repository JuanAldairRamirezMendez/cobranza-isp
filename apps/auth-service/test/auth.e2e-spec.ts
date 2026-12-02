/* Copyright NetAndes Telecom 2026 — Auth E2E Tests */

import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { hashearContrasena } from '../src/auth/password.util.js';

describe('Auth Service (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const CLAVE = 'clave-secreta-123';
  let tokenAdmin = '';

  async function crearUsuario(correo: string, rol: 'ADMIN' | 'COBRANZA' | 'GERENCIA' | 'AUDITOR', activo = true) {
    return prisma.usuario.create({
      data: { nombre: correo, correo, hashContrasena: hashearContrasena(CLAVE), rol, activo },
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
    await crearUsuario('admin@test.pe', 'ADMIN');
    tokenAdmin = await iniciarSesion('admin@test.pe');
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health es público y responde 200', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', servicio: 'auth-service' });
  });

  it('POST /auth/login devuelve un token con credenciales válidas', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ correo: 'admin@test.pe', contrasena: CLAVE })
      .expect(200);
    expect(typeof res.body.acceso).toBe('string');
  });

  it('POST /auth/login responde 401 con contraseña incorrecta', async () => {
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

  it('POST /auth/login responde 401 si el usuario está inactivo', async () => {
    await crearUsuario('inactivo@test.pe', 'COBRANZA', false);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ correo: 'inactivo@test.pe', contrasena: CLAVE })
      .expect(401);
  });

  it('GET /auth/perfil sin token responde 401', async () => {
    await request(app.getHttpServer()).get('/auth/perfil').expect(401);
  });

  it('GET /auth/perfil con token devuelve el usuario autenticado', async () => {
    const res = await request(app.getHttpServer())
      .get('/auth/perfil')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(200);
    expect(res.body.correo).toBe('admin@test.pe');
    expect(res.body.rol).toBe('ADMIN');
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

  it('PUT /auth/usuario/:id/rol actualiza el rol (ADMIN) y persiste el cambio', async () => {
    const usuario = await crearUsuario('gerencia@test.pe', 'GERENCIA');

    await request(app.getHttpServer())
      .put(`/auth/usuario/${usuario.id}/rol`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ rol: 'AUDITOR' })
      .expect(200);

    const actualizado = await prisma.usuario.findUniqueOrThrow({ where: { id: usuario.id } });
    expect(actualizado.rol).toBe('AUDITOR');
  });

  it('PUT /auth/usuario/:id/rol rechaza un rol inválido con 400', async () => {
    await request(app.getHttpServer())
      .put('/auth/usuario/1/rol')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ rol: 'SUPERADMIN' })
      .expect(400);
  });

  it('GET /roles lista los roles con usuarios asignados', async () => {
    const res = await request(app.getHttpServer())
      .get('/roles')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(200);
    expect(res.body).toContain('ADMIN');
  });

  it('POST /roles no expone el hash de la contraseña', async () => {
    const res = await request(app.getHttpServer())
      .post('/roles')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ nombre: 'ADMIN' })
      .expect(201);
    expect(res.body.correo).toBe('admin@test.pe');
    expect(res.body.hashContrasena).toBeUndefined();
  });
});
