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
});
