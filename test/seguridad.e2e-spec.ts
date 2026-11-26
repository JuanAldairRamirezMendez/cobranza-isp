/* Copyright NetAndes Telecom 2026 — Seguridad E2E Test */

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('Seguridad y Roles (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tokenAdmin: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    prisma = app.get(PrismaService);
    await app.init();

    // Crear usuario admin de prueba
    await prisma.usuario.upsert({
      where: { correo: 'admin@netandes.com' },
      update: {},
      create: {
        nombre: 'Administrador',
        correo: 'admin@netandes.com',
        hashContrasena: 'admin123',
        rol: 'ADMIN',
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  it('/auth/login (POST) - debe autenticar y retornar token', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ correo: 'admin@netandes.com', contrasena: 'admin123' })
      .expect(201);

    expect(res.body).toHaveProperty('acceso');
    tokenAdmin = res.body.acceso;
  });

  it('/auth/perfil (GET) - debe retornar el perfil del usuario autenticado', async () => {
    const res = await request(app.getHttpServer())
      .get('/auth/perfil')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(200);

    expect(res.body).toHaveProperty('correo', 'admin@netandes.com');
    expect(res.body).toHaveProperty('rol', 'ADMIN');
  });

  it('/roles (GET) - debe listar los roles disponibles', async () => {
    const res = await request(app.getHttpServer())
      .get('/roles')
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
  });
});
