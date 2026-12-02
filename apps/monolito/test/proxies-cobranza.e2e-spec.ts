/* Copyright NetAndes Telecom 2026 — Proxies de cobranza E2E (monolito) */

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { crearTokenPrueba } from './helpers/auth.js';

type Stub = {
  url: string;
  llamadas: { metodo: string; ruta: string; autorizacion?: string }[];
  cerrar: () => Promise<void>;
};

function leerCuerpo(req: IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    let cuerpo = '';
    req.on('data', (trozo) => (cuerpo += trozo));
    req.on('end', () => resolve(cuerpo));
  });
}

/**
 * Stub que imita el contrato de cobranza-service y el listado de
 * notificaciones-service. Verifica que el monolito reenvía método, ruta,
 * cuerpo y cabecera Authorization sin lógica de negocio propia.
 */
async function iniciarStub(): Promise<Stub> {
  const llamadas: Stub['llamadas'] = [];
  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const ruta = req.url ?? '/';
    llamadas.push({
      metodo: req.method ?? 'GET',
      ruta,
      autorizacion: req.headers.authorization,
    });
    res.setHeader('content-type', 'application/json');
    await leerCuerpo(req);

    if (req.method === 'POST' && ruta === '/cobros/generar') {
      res.statusCode = 201;
      res.end(
        JSON.stringify({
          generados: 1,
          omitidos: 0,
          errores: [],
          cobros: [{ id: 10, contratoId: 1, periodo: '2026-12' }],
        }),
      );
      return;
    }
    if (req.method === 'GET' && ruta.startsWith('/cobros/resumen')) {
      res.statusCode = 200;
      res.end(JSON.stringify({ PENDIENTE: 1, PARCIAL: 0, PAGADO: 0, VENCIDO: 0, ANULADO: 0, total: 1 }));
      return;
    }
    if (req.method === 'GET' && ruta.startsWith('/cobros/')) {
      res.statusCode = 200;
      res.end(JSON.stringify({ id: 10, contratoId: 1, periodo: '2026-12', monto: '79.90' }));
      return;
    }
    if (req.method === 'GET' && ruta.startsWith('/cobros')) {
      res.statusCode = 200;
      res.end(JSON.stringify({ pagina: 1, totalItems: 0, itemsPorPagina: 0, items: [] }));
      return;
    }
    if (req.method === 'POST' && ruta === '/pagos') {
      res.statusCode = 201;
      res.end(JSON.stringify({ ok: true, pago: { id: 1, monto: '79.90' }, cobro: { id: 10, estado: 'PAGADO' } }));
      return;
    }
    if (req.method === 'POST' && ruta === '/recordatorios/generar') {
      res.statusCode = 201;
      res.end(JSON.stringify({ requeridos: 1, vencidos: 0 }));
      return;
    }
    if (req.method === 'GET' && ruta.startsWith('/notificaciones')) {
      res.statusCode = 200;
      res.end(JSON.stringify([{ id: 1, cobroId: 10, tipo: 'PREVIO_3_DIAS', resultado: 'SIMULADO' }]));
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ message: `Ruta no simulada: ${req.method} ${ruta}` }));
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const direccion = server.address();
  const puerto = typeof direccion === 'object' && direccion ? direccion.port : 0;

  return {
    url: `http://127.0.0.1:${puerto}`,
    llamadas,
    cerrar: () =>
      new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  };
}

describe('Proxies de cobranza (e2e)', () => {
  let app: INestApplication;
  let stub: Stub;

  const servidor = () => app.getHttpServer();

  beforeAll(async () => {
    stub = await iniciarStub();
    process.env.COBRANZA_SERVICE_URL = stub.url;
    process.env.NOTIFICACIONES_SERVICE_URL = stub.url;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await stub.cerrar();
  });

  it('reenvía POST /cobros/generar con el token del usuario', async () => {
    const token = crearTokenPrueba('ADMIN');
    const res = await request(servidor())
      .post('/cobros/generar')
      .set('Authorization', `Bearer ${token}`)
      .send({ periodo: '2026-12' })
      .expect(201);

    expect(res.body.generados).toBe(1);
    const llamada = stub.llamadas.find((l) => l.metodo === 'POST' && l.ruta === '/cobros/generar');
    expect(llamada?.autorizacion).toBe(`Bearer ${token}`);
  });

  it('niega la generación a un rol sin permiso (403) sin llamar al servicio', async () => {
    const antes = stub.llamadas.length;
    const token = crearTokenPrueba('GERENCIA');
    await request(servidor())
      .post('/cobros/generar')
      .set('Authorization', `Bearer ${token}`)
      .send({ periodo: '2026-12' })
      .expect(403);

    expect(stub.llamadas.length).toBe(antes);
  });

  it('lista cobros a través del proxy', async () => {
    const token = crearTokenPrueba('COBRANZA');
    const res = await request(servidor())
      .get('/cobros?periodo=2026-12')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.totalItems).toBe(0);
    const llamada = stub.llamadas.find((l) => l.metodo === 'GET' && l.ruta.includes('/cobros?'));
    expect(llamada?.ruta).toContain('periodo=2026-12');
  });

  it('registra pagos a través del proxy', async () => {
    const token = crearTokenPrueba('COBRANZA');
    const res = await request(servidor())
      .post('/pagos')
      .set('Authorization', `Bearer ${token}`)
      .send({ cobroId: 10, monto: '79.90', metodoPago: 'EFECTIVO' })
      .expect(201);

    expect(res.body.ok).toBe(true);
  });

  it('genera recordatorios en cobranza y lista los de notificaciones', async () => {
    const token = crearTokenPrueba('ADMIN');
    await request(servidor())
      .post('/recordatorios/generar')
      .set('Authorization', `Bearer ${token}`)
      .send({ fecha: '2026-12-02' })
      .expect(201);

    const res = await request(servidor())
      .get('/recordatorios')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body[0].tipo).toBe('PREVIO_3_DIAS');
    const destinos = stub.llamadas.map((l) => l.ruta);
    expect(destinos).toContain('/recordatorios/generar');
    expect(destinos).toContain('/notificaciones');
  });
});
