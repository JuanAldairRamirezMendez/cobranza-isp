/* Copyright NetAndes Telecom 2026 — Seguridad E2E Tests (monolito + proxy a auth-service) */

import { createServer } from 'node:http';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { crearTokenPrueba } from './helpers/auth.js';

const CLAVE = 'clave-secreta-123';

type AuthStub = { url: string; cerrar: () => Promise<void> };

/**
 * Stub HTTP que imita el contrato de auth-service. Permite verificar el proxy
 * del monolito sin levantar una segunda base de datos ni el servicio real.
 * La integración real login→token→perfil se cubre en el e2e de auth-service
 * y en la prueba de humo con contenedores.
 */
async function iniciarAuthStub(): Promise<AuthStub> {
  const server = createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    const autorizado = Boolean(req.headers.authorization);

    if (req.method === 'POST' && req.url === '/auth/login') {
      let cuerpo = '';
      req.on('data', (trozo) => (cuerpo += trozo));
      req.on('end', () => {
        let datos: { correo?: string; contrasena?: string } = {};
        try {
          datos = JSON.parse(cuerpo);
        } catch {
          // cuerpo inválido: se responde 401 igual que un login fallido
        }
        if (datos.correo === 'admin@test.pe' && datos.contrasena === CLAVE) {
          res.statusCode = 200;
          res.end(JSON.stringify({ acceso: crearTokenPrueba('ADMIN', { correo: datos.correo }) }));
        } else {
          res.statusCode = 401;
          res.end(JSON.stringify({ statusCode: 401, message: 'Credenciales inválidas' }));
        }
      });
      return;
    }

    if (!autorizado) {
      res.statusCode = 401;
      res.end(JSON.stringify({ statusCode: 401, message: 'No autorizado' }));
      return;
    }

    if (req.method === 'GET' && req.url === '/roles') {
      res.statusCode = 200;
      res.end(JSON.stringify(['ADMIN']));
      return;
    }

    // clientes-service también se simula aquí: el e2e de seguridad solo
    // comprueba que una ruta de negocio protegida responde con token válido.
    if (req.method === 'GET' && req.url?.startsWith('/clientes')) {
      res.statusCode = 200;
      res.end(JSON.stringify({ pagina: 1, totalItems: 0, itemsPorPagina: 0, items: [] }));
      return;
    }

    // cobranza-service también se simula: basta con un 201 para comprobar que
    // el guard de rol del monolito deja pasar al administrador.
    if (req.method === 'POST' && req.url === '/cobros/generar') {
      res.statusCode = 201;
      res.end(JSON.stringify({ generados: 0, omitidos: 0, errores: [], cobros: [] }));
      return;
    }

    const cambioRol = /^\/auth\/usuario\/(\d+)\/rol$/.exec(req.url ?? '');
    if (req.method === 'PUT' && cambioRol) {
      res.statusCode = 200;
      res.end(JSON.stringify({ actualizado: true, id: Number(cambioRol[1]), nuevoRol: 'GERENCIA' }));
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ statusCode: 404, message: 'No encontrado' }));
  });

  await new Promise<void>((resolver) => server.listen(0, '127.0.0.1', () => resolver()));
  const direccion = server.address();
  const puerto = typeof direccion === 'object' && direccion ? direccion.port : 0;
  return {
    url: `http://127.0.0.1:${puerto}`,
    cerrar: () =>
      new Promise<void>((resolver, rechazar) => server.close((error) => (error ? rechazar(error) : resolver()))),
  };
}

describe('Seguridad (e2e)', () => {
  let app: INestApplication;
  let stub: AuthStub;

  beforeAll(async () => {
    stub = await iniciarAuthStub();
    // ConfigService lee AUTH_SERVICE_URL y CLIENTES_SERVICE_URL al construirse:
    // deben existir antes de crear el módulo.
    process.env.AUTH_SERVICE_URL = stub.url;
    process.env.CLIENTES_SERVICE_URL = stub.url;
    process.env.COBRANZA_SERVICE_URL = stub.url;

    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await stub.cerrar();
  });

  it('GET /health es público y responde 200 sin token', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body.status).toBe('ok');
  });

  it('POST /auth/login delega en auth-service y devuelve el token', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ correo: 'admin@test.pe', contrasena: CLAVE })
      .expect(200);
    expect(typeof res.body.acceso).toBe('string');
  });

  it('POST /auth/login propaga el 401 de auth-service con contraseña incorrecta', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ correo: 'admin@test.pe', contrasena: 'incorrecta' })
      .expect(401);
  });

  it('POST /auth/login propaga el 401 de auth-service con correo inexistente', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ correo: 'nadie@test.pe', contrasena: CLAVE })
      .expect(401);
  });

  it('endpoint de negocio sin token responde 401 (protegido por defecto)', async () => {
    await request(app.getHttpServer()).get('/clientes').expect(401);
  });

  it('endpoint de negocio con token válido responde 200', async () => {
    await request(app.getHttpServer())
      .get('/clientes')
      .set('Authorization', `Bearer ${crearTokenPrueba('COBRANZA')}`)
      .expect(200);
  });

  it('GET /auth/perfil con token devuelve los claims del usuario', async () => {
    const token = crearTokenPrueba('GERENCIA', { id: 9, correo: 'gerencia@test.pe' });
    const res = await request(app.getHttpServer())
      .get('/auth/perfil')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body.correo).toBe('gerencia@test.pe');
    expect(res.body.rol).toBe('GERENCIA');
    expect(res.body.id).toBe(9);
  });

  it('PUT /auth/usuario/:id/rol responde 403 para un rol no administrador', async () => {
    await request(app.getHttpServer())
      .put('/auth/usuario/1/rol')
      .set('Authorization', `Bearer ${crearTokenPrueba('COBRANZA')}`)
      .send({ rol: 'ADMIN' })
      .expect(403);
  });

  it('PUT /auth/usuario/:id/rol (ADMIN) se reenvía a auth-service con el token', async () => {
    const res = await request(app.getHttpServer())
      .put('/auth/usuario/5/rol')
      .set('Authorization', `Bearer ${crearTokenPrueba('ADMIN')}`)
      .send({ rol: 'GERENCIA' })
      .expect(200);
    expect(res.body).toEqual({ actualizado: true, id: 5, nuevoRol: 'GERENCIA' });
  });

  it('GET /roles se reenvía a auth-service con el token', async () => {
    const res = await request(app.getHttpServer())
      .get('/roles')
      .set('Authorization', `Bearer ${crearTokenPrueba('ADMIN')}`)
      .expect(200);
    expect(res.body).toEqual(['ADMIN']);
  });

  it('POST /cobros/generar responde 403 para un rol no administrador', async () => {
    await request(app.getHttpServer())
      .post('/cobros/generar')
      .set('Authorization', `Bearer ${crearTokenPrueba('COBRANZA')}`)
      .send({ periodo: '2026-11' })
      .expect(403);
  });

  it('POST /cobros/generar responde 201 para administrador', async () => {
    await request(app.getHttpServer())
      .post('/cobros/generar')
      .set('Authorization', `Bearer ${crearTokenPrueba('ADMIN')}`)
      .send({ periodo: '2026-11' })
      .expect(201);
  });
});
