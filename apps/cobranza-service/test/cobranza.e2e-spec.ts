/* Copyright NetAndes Telecom 2026 — Cobranza E2E Tests */

import { createServer } from 'node:http';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ContratosEventosController } from '../src/eventos/contratos-eventos.controller.js';
import { crearTokenPrueba } from './helpers/auth.js';

type StubClientes = { url: string; cerrar: () => Promise<void> };

/** Stub de clientes-service: solo la ficha interna que enriquece los listados. */
async function iniciarClientesStub(): Promise<StubClientes> {
  const server = createServer((req, res) => {
    if (req.url?.startsWith('/interno/contratos/') && req.method === 'GET') {
      res.setHeader('content-type', 'application/json');
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          contratoId: Number(req.url.split('/')[3]),
          estado: 'ACTIVO',
          diaVencimiento: 15,
          plan: { id: 1, nombre: 'Fibra 100', precioMensual: '79.90' },
          cliente: {
            id: 1,
            nombres: 'Cliente Test',
            documento: '12345678',
            correo: 'cliente@test.pe',
            telefono: '999999999',
          },
        }),
      );
      return;
    }
    res.statusCode = 404;
    res.end('{}');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const direccion = server.address();
  const puerto = typeof direccion === 'object' && direccion ? direccion.port : 0;
  return {
    url: `http://127.0.0.1:${puerto}`,
    cerrar: () =>
      new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  };
}

describe('Cobranza (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let eventosContratos: ContratosEventosController;
  let stubClientes: StubClientes;
  let tokenAdmin = '';
  let tokenCobranza = '';

  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    stubClientes = await iniciarClientesStub();
    process.env.CLIENTES_SERVICE_URL = stubClientes.url;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    eventosContratos = app.get(ContratosEventosController);
    tokenAdmin = crearTokenPrueba('ADMIN');
    tokenCobranza = crearTokenPrueba('COBRANZA');
  });

  beforeEach(async () => {
    await prisma.pago.deleteMany();
    await prisma.cobro.deleteMany();
    await prisma.contrato.deleteMany();
    await prisma.eventoProcesado.deleteMany();
  });

  afterAll(async () => {
    await app.close();
    await stubClientes.cerrar();
  });

  async function crearContrato(
    id: number,
    datos: { diaVencimiento?: number; precioMensual?: string; estado?: 'ACTIVO' | 'SUSPENDIDO' | 'CANCELADO' } = {},
  ) {
    return prisma.contrato.create({
      data: {
        id,
        clienteId: id,
        planId: 1,
        diaVencimiento: datos.diaVencimiento ?? 15,
        precioMensual: datos.precioMensual ?? '79.90',
        estado: datos.estado ?? 'ACTIVO',
      },
    });
  }

  describe('cobros', () => {
    it('genera cobros para contratos ACTIVOS de forma idempotente', async () => {
      await crearContrato(1, { precioMensual: '79.90' });
      await crearContrato(2, { precioMensual: '129.00', diaVencimiento: 20 });
      await crearContrato(3, { estado: 'SUSPENDIDO' });

      const primera = await api()
        .post('/cobros/generar')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ periodo: '2026-11' })
        .expect(201);
      expect(primera.body.generados).toBe(2);
      expect(primera.body.omitidos).toBe(0);
      expect(primera.body.errores).toEqual([]);

      const segunda = await api()
        .post('/cobros/generar')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ periodo: '2026-11' })
        .expect(201);
      expect(segunda.body.generados).toBe(0);
      expect(segunda.body.omitidos).toBe(2);

      const cobros = await prisma.cobro.findMany({ where: { periodo: '2026-11' }, orderBy: { contratoId: 'asc' } });
      expect(cobros).toHaveLength(2);
      expect(cobros.map((c) => c.monto.toFixed(2))).toEqual(['79.90', '129.00']);
      expect(cobros.every((c) => c.estado === 'PENDIENTE')).toBe(true);
    });

    it('calcula el vencimiento con meses cortos', async () => {
      await crearContrato(1, { diaVencimiento: 31 });
      await crearContrato(2, { diaVencimiento: 30 });
      await crearContrato(3, { diaVencimiento: 29 });

      await api()
        .post('/cobros/generar')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ periodo: '2026-01' })
        .expect(201);
      const enero = await prisma.cobro.findMany({ where: { periodo: '2026-01' } });
      expect(enero.map((c) => c.fechaVencimiento.getDate()).sort((a, b) => a - b)).toEqual([29, 30, 31]);

      await api()
        .post('/cobros/generar')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ periodo: '2026-02' })
        .expect(201);
      const febrero = await prisma.cobro.findMany({ where: { periodo: '2026-02' } });
      expect(febrero.every((c) => c.fechaVencimiento.getDate() === 28)).toBe(true);
    });

    it('rechaza periodos inválidos', async () => {
      const formato = await api()
        .post('/cobros/generar')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ periodo: '2026/11' })
        .expect(400);
      expect(formato.body.message).toContain('Formato de periodo inválido');

      const mes = await api()
        .post('/cobros/generar')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ periodo: '2026-13' })
        .expect(400);
      expect(mes.body.message).toContain('Mes inválido');
    });

    it('solo ADMIN puede generar cobros', async () => {
      await api()
        .post('/cobros/generar')
        .set('Authorization', `Bearer ${tokenCobranza}`)
        .send({ periodo: '2026-11' })
        .expect(403);
    });

    it('lista, filtra y enriquece con los datos de clientes-service', async () => {
      await crearContrato(1);
      await api()
        .post('/cobros/generar')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ periodo: '2026-01' })
        .expect(201);
      await api()
        .post('/cobros/generar')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ periodo: '2026-02' })
        .expect(201);

      const todos = await api().get('/cobros?itemsPorPagina=10').set('Authorization', `Bearer ${tokenAdmin}`).expect(200);
      expect(todos.body.totalItems).toBe(2);
      expect(todos.body.items[0].contrato.plan.nombre).toBe('Fibra 100');
      expect(todos.body.items[0].contrato.cliente.nombres).toBe('Cliente Test');

      const filtrado = await api()
        .get('/cobros?periodo=2026-02')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);
      expect(filtrado.body.totalItems).toBe(1);
      expect(filtrado.body.items[0].periodo).toBe('2026-02');
    });

    it('devuelve el resumen y el detalle de un cobro', async () => {
      await crearContrato(1);
      await api()
        .post('/cobros/generar')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ periodo: '2026-05' })
        .expect(201);

      const resumen = await api().get('/cobros/resumen').set('Authorization', `Bearer ${tokenAdmin}`).expect(200);
      expect(resumen.body.PENDIENTE).toBe(1);
      expect(resumen.body.total).toBe(1);

      const cobro = await prisma.cobro.findFirstOrThrow({ where: { periodo: '2026-05' } });
      const detalle = await api().get(`/cobros/${cobro.id}`).set('Authorization', `Bearer ${tokenAdmin}`).expect(200);
      expect(detalle.body.id).toBe(cobro.id);
      expect(detalle.body.contrato.plan.nombre).toBe('Fibra 100');
    });

    it('responde 400 para un cobro inexistente', async () => {
      await api().get('/cobros/999999').set('Authorization', `Bearer ${tokenAdmin}`).expect(400);
    });
  });

  describe('pagos', () => {
    async function cobroGenerado(precio: string, periodo = '2026-11'): Promise<number> {
      await crearContrato(1, { precioMensual: precio });
      const res = await api()
        .post('/cobros/generar')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ periodo })
        .expect(201);
      return res.body.cobros[0].id as number;
    }

    it('registra un pago total y marca el cobro PAGADO', async () => {
      const cobroId = await cobroGenerado('79.90');
      const res = await api()
        .post('/pagos')
        .set('Authorization', `Bearer ${tokenCobranza}`)
        .send({ cobroId, monto: '79.90', metodoPago: 'TRANSFERENCIA' })
        .expect(201);
      expect(res.body.ok).toBe(true);
      expect(res.body.pago.monto).toBe('79.90');
      expect(res.body.cobro.estado).toBe('PAGADO');
    });

    it('registra pagos parciales hasta completar', async () => {
      const cobroId = await cobroGenerado('129.00');
      const primero = await api()
        .post('/pagos')
        .set('Authorization', `Bearer ${tokenCobranza}`)
        .send({ cobroId, monto: '64.50', metodoPago: 'EFECTIVO' })
        .expect(201);
      expect(primero.body.cobro.estado).toBe('PARCIAL');

      const segundo = await api()
        .post('/pagos')
        .set('Authorization', `Bearer ${tokenCobranza}`)
        .send({ cobroId, monto: '64.50', metodoPago: 'TRANSFERENCIA' })
        .expect(201);
      expect(segundo.body.cobro.estado).toBe('PAGADO');
    });

    it('rechaza un pago mayor al saldo', async () => {
      const cobroId = await cobroGenerado('79.90');
      await api()
        .post('/pagos')
        .set('Authorization', `Bearer ${tokenCobranza}`)
        .send({ cobroId, monto: '100.00', metodoPago: 'TARJETA' })
        .expect(400);
    });

    it('serializa pagos concurrentes y no permite exceder el saldo', async () => {
      const cobroId = await cobroGenerado('100.00');
      const intentos = await Promise.all(
        Array.from({ length: 5 }, () =>
          api()
            .post('/pagos')
            .set('Authorization', `Bearer ${tokenCobranza}`)
            .send({ cobroId, monto: '60.00', metodoPago: 'YAPE' }),
        ),
      );
      const codigos = intentos.map((r) => r.status).sort((a, b) => a - b);
      expect(codigos.filter((c) => c === 201)).toHaveLength(1);
      expect(codigos.filter((c) => c === 400)).toHaveLength(4);

      const pagos = await prisma.pago.findMany({ where: { cobroId } });
      expect(pagos).toHaveLength(1);
      const cobro = await prisma.cobro.findUniqueOrThrow({ where: { id: cobroId } });
      expect(cobro.estado).toBe('PARCIAL');
    });
  });

  describe('copia local de contratos (eventos)', () => {
    it('aplica un ContratoActivado una sola vez aunque se repita el evento', async () => {
      const evento = {
        id: '11111111-1111-4111-8111-111111111111',
        tipo: 'ContratoActivado',
        datos: {
          contratoId: 500,
          clienteId: 7,
          planId: 2,
          fechaAlta: '2026-01-10T12:00:00.000Z',
          diaVencimiento: 10,
          precioMensual: 99.9,
        },
      };

      await eventosContratos.contratoActivado(evento);
      await eventosContratos.contratoActivado(evento);

      const contratos = await prisma.contrato.findMany({ where: { id: 500 } });
      expect(contratos).toHaveLength(1);
      expect(contratos[0].precioMensual.toFixed(2)).toBe('99.90');
      expect(await prisma.eventoProcesado.count()).toBe(1);
    });

    it('aplica la suspensión como estado SUSPENDIDO', async () => {
      await crearContrato(600);
      await eventosContratos.contratoSuspendido({
        id: '22222222-2222-4222-8222-222222222222',
        tipo: 'ContratoSuspendido',
        datos: { contratoId: 600, clienteId: 600 },
      });
      const contrato = await prisma.contrato.findUniqueOrThrow({ where: { id: 600 } });
      expect(contrato.estado).toBe('SUSPENDIDO');
    });
  });

  describe('recordatorios y vencimientos (tarea programada)', () => {
    it('emite recordatorios del día y marca los cobros pasados como VENCIDOS', async () => {
      const hoy = new Date('2026-06-15T12:00:00.000Z');
      const contrato = await crearContrato(1);

      const deHoy = await prisma.cobro.create({
        data: {
          contratoId: contrato.id,
          periodo: '2026-06',
          monto: '79.90',
          fechaVencimiento: new Date('2026-06-15T23:59:59.000Z'),
          estado: 'PENDIENTE',
        },
      });
      const pasado = await prisma.cobro.create({
        data: {
          contratoId: contrato.id,
          periodo: '2026-05',
          monto: '79.90',
          fechaVencimiento: new Date('2026-06-10T23:59:59.000Z'),
          estado: 'PENDIENTE',
        },
      });

      const res = await api()
        .post('/recordatorios/generar')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ fecha: hoy.toISOString() })
        .expect(201);

      expect(res.body.requeridos).toBe(1);
      expect(res.body.vencidos).toBe(1);
      const actualizado = await prisma.cobro.findUniqueOrThrow({ where: { id: pasado.id } });
      expect(actualizado.estado).toBe('VENCIDO');
      const vigente = await prisma.cobro.findUniqueOrThrow({ where: { id: deHoy.id } });
      expect(vigente.estado).toBe('PENDIENTE');
    });

    it('exige rol ADMIN o COBRANZA', async () => {
      const tokenGerencia = crearTokenPrueba('GERENCIA');
      await api()
        .post('/recordatorios/generar')
        .set('Authorization', `Bearer ${tokenGerencia}`)
        .send({})
        .expect(403);
    });
  });
});
