/* Copyright NetAndes Telecom 2026 — Gateway E2E Tests */

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
// Configurar variables de entorno ANTES de importar AppModule
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'clave_de_pruebas_jwt_minimo_32_caracteres_000';
process.env.JWT_EXPIRES_IN = '1h';
process.env.AUTH_SERVICE_URL = 'http://localhost:3002';
process.env.CLIENTES_SERVICE_URL = 'http://localhost:3001';
process.env.COBRANZA_SERVICE_URL = 'http://localhost:3005';
process.env.NOTIFICACIONES_SERVICE_URL = 'http://localhost:3003';
process.env.INTERNO_TOKEN = 'token-interno-de-pruebas-de-32-caracteres';

import { AppModule } from '../src/app.module.js';
import { ProxyHttpService } from '../src/comun/proxy-http.service.js';
import { ConfigModule } from '../src/config/config.module.js';
import { ComunModule } from '../src/comun/comun.module.js';
import { AuthModule } from '../src/auth/auth.module.js';
import { SaludModule } from '../src/salud/salud.module.js';

type Stub = {
  url: string;
  llamadas: { metodo: string; ruta: string; autorizacion?: string }[];
  cerrar: () => Promise<void>;
};

/**
 * Stub multilingüe que imita a los microservicios.
 */
async function iniciarStub(): Promise<Stub> {
  const llamadas: Stub['llamadas'] = [];
  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const ruta = req.url ?? '/';
    llamadas.push({
      metodo: req.method ?? 'GET',
      ruta,
      autorizacion: req.headers['authorization'] as string,
    });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, ruta }));
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address() as { port: number };
  const url = `http://localhost:${address.port}`;
  return {
    url,
    llamadas,
    cerrar: () => new Promise<void>((res) => server.close(() => res())),
  };
}

describe('Gateway E2E', () => {
  let app: INestApplication;
  let stub: Stub;

  beforeAll(async () => {
    stub = await iniciarStub();
    process.env.AUTH_SERVICE_URL = stub.url;
    process.env.CLIENTES_SERVICE_URL = stub.url;
    process.env.COBRANZA_SERVICE_URL = stub.url;
    process.env.NOTIFICACIONES_SERVICE_URL = stub.url;

    const modulo: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    // Now create the app
    app = modulo.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    await stub?.cerrar();
  });

  it('GET /health -> responde ok (gateway propio)', async () => {
    const res = await request(app.getHttpServer()).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'healthy');
  });

  it('POST /auth/login -> enruta a auth-service', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ correo: 'admin@andes.net', contrasena: '123' });
    expect(res.status).toBe(200);
    const ultima = stub.llamadas.find(ll => ll.ruta === '/auth/login');
    expect(ultima?.metodo).toBe('POST');
  });

  it('GET /planes -> enruta a clientes-service', async () => {
    const jwt = await import('jsonwebtoken');
    const tokenValido = jwt.default.sign(
      { sub: 1, rol: 'ADMIN', correo: 'admin@andes.net' },
      'clave_de_pruebas_jwt_minimo_32_caracteres_000',
      { expiresIn: '1h' }
    );
    const token = `Bearer ${tokenValido}`;
    
    const res = await request(app.getHttpServer())
      .get('/planes')
      .set('Authorization', token);
    
    expect(res.status).toBe(200);
    const ultima = stub.llamadas.find(ll => ll.ruta === '/planes');
    expect(ultima?.metodo).toBe('GET');
    expect(ultima?.autorizacion).toBe(token);
  });

  it('POST /recordatorios/generar -> enruta a cobranza-service', async () => {
    const jwt = await import('jsonwebtoken');
    const tokenValido = jwt.default.sign(
      { sub: 1, rol: 'COBRANZA', correo: 'cobranza@andes.net' },
      'clave_de_pruebas_jwt_minimo_32_caracteres_000',
      { expiresIn: '1h' }
    );
    const res = await request(app.getHttpServer())
      .post('/recordatorios/generar')
      .set('Authorization', `Bearer ${tokenValido}`)
      .send({});
    expect(res.status).toBe(200);
    const ultima = stub.llamadas.find(ll => ll.ruta === '/recordatorios/generar');
    expect(ultima?.metodo).toBe('POST');
  });

  it('GET /recordatorios -> 404 (el historial vive en /notificaciones)', async () => {
    const jwt = await import('jsonwebtoken');
    const tokenValido = jwt.default.sign(
      { sub: 1, rol: 'ADMIN', correo: 'admin@andes.net' },
      'clave_de_pruebas_jwt_minimo_32_caracteres_000',
      { expiresIn: '1h' }
    );
    const res = await request(app.getHttpServer())
      .get('/recordatorios')
      .set('Authorization', `Bearer ${tokenValido}`);
    expect(res.status).toBe(404);
  });

  it('POST /recordatorios/generar sin rol valido -> 403', async () => {
    const jwt = await import('jsonwebtoken');
    const tokenValido = jwt.default.sign(
      { sub: 1, rol: 'AUDITOR', correo: 'auditor@andes.net' },
      'clave_de_pruebas_jwt_minimo_32_caracteres_000',
      { expiresIn: '1h' }
    );
    const res = await request(app.getHttpServer())
      .post('/recordatorios/generar')
      .set('Authorization', `Bearer ${tokenValido}`)
      .send({});
    expect(res.status).toBe(403);
  });

  // --- Rutas de gestión de usuarios y recuperación de contraseña (auth-service) ---

  async function firmarToken(rol: string) {
    const jwt = await import('jsonwebtoken');
    return `Bearer ${jwt.default.sign(
      { sub: 1, rol, correo: 'admin@andes.net' },
      'clave_de_pruebas_jwt_minimo_32_caracteres_000',
      { expiresIn: '1h' },
    )}`;
  }

  it('POST /auth/usuarios -> enruta a auth-service (ADMIN)', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/usuarios')
      .set('Authorization', await firmarToken('ADMIN'))
      .send({ correo: 'nuevo@test.pe', contrasena: 'clave-larga-1', rol: 'COBRANZA' });
    expect(res.status).toBe(201);
    const ultima = stub.llamadas.find((ll) => ll.ruta === '/auth/usuarios' && ll.metodo === 'POST');
    expect(ultima?.metodo).toBe('POST');
  });

  it('POST /auth/usuarios con rol no ADMIN -> 403', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/usuarios')
      .set('Authorization', await firmarToken('AUDITOR'))
      .send({ correo: 'nuevo@test.pe', contrasena: 'clave-larga-1', rol: 'COBRANZA' });
    expect(res.status).toBe(403);
  });

  it('GET /auth/usuarios -> enruta a auth-service con los parámetros de paginación', async () => {
    const res = await request(app.getHttpServer())
      .get('/auth/usuarios?page=2&itemsPorPagina=10')
      .set('Authorization', await firmarToken('ADMIN'));
    expect(res.status).toBe(200);
    const ultima = stub.llamadas.find((ll) => ll.ruta === '/auth/usuarios?page=2&itemsPorPagina=10');
    expect(ultima?.metodo).toBe('GET');
  });

  it('PUT /auth/usuarios/:id/contrasena -> enruta a auth-service (ADMIN)', async () => {
    const res = await request(app.getHttpServer())
      .put('/auth/usuarios/1/contrasena')
      .set('Authorization', await firmarToken('ADMIN'))
      .send({ contrasena: 'clave-redefinida-1' });
    expect(res.status).toBe(200);
    const ultima = stub.llamadas.find((ll) => ll.ruta === '/auth/usuarios/1/contrasena');
    expect(ultima?.metodo).toBe('PUT');
  });

  it('PUT /auth/contrasena -> enruta a auth-service (usuario autenticado)', async () => {
    const res = await request(app.getHttpServer())
      .put('/auth/contrasena')
      .set('Authorization', await firmarToken('COBRANZA'))
      .send({ actual: 'clave-larga-1', nueva: 'clave-nueva-1' });
    expect(res.status).toBe(200);
    const ultima = stub.llamadas.find((ll) => ll.ruta === '/auth/contrasena');
    expect(ultima?.metodo).toBe('PUT');
  });

  it('POST /auth/recuperar-contrasena es público y enruta a auth-service', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/recuperar-contrasena')
      .send({ correo: 'admin@test.pe' });
    expect(res.status).toBe(200);
    const ultima = stub.llamadas.find((ll) => ll.ruta === '/auth/recuperar-contrasena');
    expect(ultima?.metodo).toBe('POST');
    expect(ultima?.autorizacion).toBeUndefined();
  });

  it('POST /auth/definir-contrasena es público y enruta a auth-service', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/definir-contrasena')
      .send({ token: 'token-prueba', contrasena: 'clave-larga-1' });
    expect(res.status).toBe(200);
    const ultima = stub.llamadas.find((ll) => ll.ruta === '/auth/definir-contrasena');
    expect(ultima?.metodo).toBe('POST');
  });

  it('GET /recordatorios/config -> enruta a cobranza-service', async () => {
    const res = await request(app.getHttpServer())
      .get('/recordatorios/config')
      .set('Authorization', await firmarToken('ADMIN'));
    expect(res.status).toBe(200);
    const ultima = stub.llamadas.find((ll) => ll.ruta === '/recordatorios/config');
    expect(ultima?.metodo).toBe('GET');
  });

  it('PUT /recordatorios/config -> enruta a cobranza-service', async () => {
    const res = await request(app.getHttpServer())
      .put('/recordatorios/config')
      .set('Authorization', await firmarToken('ADMIN'))
      .send({ diasVencimientoAnticipado: 4, habilitado: true });
    expect(res.status).toBe(200);
    const llamadasPut = stub.llamadas.filter((ll) => ll.ruta === '/recordatorios/config' && ll.metodo === 'PUT');
    expect(llamadasPut.length).toBeGreaterThan(0);
  });
});
