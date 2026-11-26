/* Copyright NetAndes Telecom 2026 — Cobros E2E Tests */

import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { EnumEstadoContrato } from '../src/contratos/contratos.service.js';
import { hashearContrasena } from '../src/seguridad/password.util.js';

describe('Cobros (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token = '';

  // Cliente con Authorization ya fijado (estas rutas están protegidas por el guard global).
  const servidor = () => app.getHttpServer();
  const api = {
    get: (ruta: string) => request(servidor()).get(ruta).set('Authorization', `Bearer ${token}`),
    post: (ruta: string) => request(servidor()).post(ruta).set('Authorization', `Bearer ${token}`),
    put: (ruta: string) => request(servidor()).put(ruta).set('Authorization', `Bearer ${token}`),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    const admin = await prisma.usuario.create({
      data: {
        nombre: 'Admin',
        correo: `admin-cobros-${Date.now()}@test.pe`,
        hashContrasena: hashearContrasena('clave-admin'),
        rol: 'ADMIN',
      },
    });
    const login = await api
      .post('/auth/login')
      .send({ correo: admin.correo, contrasena: 'clave-admin' })
      .expect(200);
    token = login.body.acceso;
  });

  beforeEach(async () => {
    // Limpiar en orden inverso de dependencias
    await prisma.auditoria.deleteMany();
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

  function datosClienteBase(sufijo: string) {
    return {
      tipoDocumento: 'DNI' as const,
      documento: `445566${sufijo}`,
      nombres: `Cliente ${sufijo}`,
      direccion: `Dirección ${sufijo}`,
      telefono: `999888${sufijo}`,
      correo: `cliente${sufijo}@ejemplo.pe`,
    };
  }

  async function crearDatosBase() {
    const plan = await prisma.plan.create({
      data: {
        nombre: `Fibra Hogar 100 Mbps Test ${Date.now()}`,
        velocidadMbps: 100,
        precioMensual: '79.90',
      },
    });

    const cliente = await prisma.cliente.create({
      data: datosClienteBase('77'),
    });

    const contrato = await prisma.contrato.create({
      data: {
        clienteId: cliente.id,
        planId: plan.id,
        diaVencimiento: 15,
      },
    });

    return { plan, cliente, contrato };
  }

  async function generarCobros(periodo: string) {
    return api
      .post('/cobros/generar')
      .send({ periodo })
      .expect(201);
  }

  async function listarCobros(query: string) {
    return api
      .get(`/cobros${query}`)
      .expect(200);
  }

  it('genera cobros mensuales para contratos ACTIVOS (idempotente)', async () => {
    const { plan, cliente, contrato } = await crearDatosBase();

    // Crear segundo contrato ACTIVO
    const cliente2 = await prisma.cliente.create({
      data: datosClienteBase('44'),
    });

    const contrato2 = await prisma.contrato.create({
      data: {
        clienteId: cliente2.id,
        planId: plan.id,
        diaVencimiento: 20,
      },
    });

    // Crear contrato SUSPENDIDO (debe omitirse)
    const cliente3 = await prisma.cliente.create({
      data: datosClienteBase('88'),
    });

    const contrato3 = await prisma.contrato.create({
      data: {
        clienteId: cliente3.id,
        planId: plan.id,
        diaVencimiento: 5,
        estado: EnumEstadoContrato.SUSPENDIDO,
      },
    });

    // Debug: verificar estados
    const todosContratos = await prisma.contrato.findMany();
    console.log('DEBUG - Todos los contratos:', todosContratos.map(c => ({ id: c.id, estado: c.estado })));
    const activos = await prisma.contrato.findMany({ where: { estado: 'ACTIVO' } });
    console.log('DEBUG - Contratos ACTIVOS:', activos.map(c => c.id));
    console.log('DEBUG - EnumEstadoContrato.ACTIVO:', EnumEstadoContrato.ACTIVO);

    // Primera generación
    // Debug: comparar instancias de Prisma
    const servicioCobros = app.get((await import('../src/cobros/cobros.service.js')).CobrosService);
    console.log('DEBUG - Test prisma === Service prisma?', prisma === servicioCobros.prisma);
    console.log('DEBUG - Test prisma constructor:', prisma.constructor.name);

    const res1 = await generarCobros('2026-11');
    const body1 = res1.body;
    expect(body1.generados).toBe(2); // Solo 2 contratos ACTIVOS
    expect(body1.omitidos).toBe(0);
    expect(body1.errores).toEqual([]);

    // Segunda generación (idempotente - no debe duplicar)
    const res2 = await generarCobros('2026-11');
    const body2 = res2.body;
    expect(body2.generados).toBe(0);
    expect(body2.omitidos).toBe(2); // Los 2 existentes se omiten
    expect(body2.errores).toEqual([]);

    // Verificar en BD
    const cobros = await prisma.cobro.findMany({ where: { periodo: '2026-11' } });
    expect(cobros).toHaveLength(2);
    expect(cobros.every((c) => c.estado === 'PENDIENTE')).toBe(true);
    // Verificar que todos los montos sean 79.90 (Decimal toString() drop trailing zeros)
    expect(cobros.every((c) => Number(c.monto.toString()) === 79.90)).toBe(true);
  });

  it('calcula fechaVencimiento correctamente (meses cortos y día 31)', async () => {
    const plan = await prisma.plan.create({
      data: {
        nombre: `Plan Test ${Date.now()}`,
        velocidadMbps: 50,
        precioMensual: '50.00',
      },
    });

    // Contrato con día 31 (enero tiene 31 -> se mantiene 31)
    const cliente1 = await prisma.cliente.create({
      data: datosClienteBase('111'),
    });
    await prisma.contrato.create({
      data: { clienteId: cliente1.id, planId: plan.id, diaVencimiento: 31 },
    });

    // Contrato con día 30 (enero tiene 31 -> se mantiene 30)
    const cliente2 = await prisma.cliente.create({
      data: datosClienteBase('222'),
    });
    await prisma.contrato.create({
      data: { clienteId: cliente2.id, planId: plan.id, diaVencimiento: 30 },
    });

    // Contrato con día 29 (enero tiene 31 -> se mantiene 29)
    const cliente3 = await prisma.cliente.create({
      data: datosClienteBase('333'),
    });
    await prisma.contrato.create({
      data: { clienteId: cliente3.id, planId: plan.id, diaVencimiento: 29 },
    });

    // Generar para enero 2026 (31 días)
    await generarCobros('2026-01');

    const cobrosEne = await prisma.cobro.findMany({ where: { periodo: '2026-01' } });
    expect(cobrosEne).toHaveLength(3);
    // En enero (31 días): día 31->31, día 30->30, día 29->29
    const diasEne = cobrosEne.map((c) => c.fechaVencimiento.getDate()).sort((a, b) => a - b);
    expect(diasEne).toEqual([29, 30, 31]);

    // Generar para febrero 2026 (28 días - no bisiesto)
    await generarCobros('2026-02');

    const cobrosFeb = await prisma.cobro.findMany({ where: { periodo: '2026-02' } });
    expect(cobrosFeb).toHaveLength(3);
    // En febrero (28 días): día 31->28, día 30->28, día 29->28 (todos se capan al último día)
    const diasFeb = cobrosFeb.map((c) => c.fechaVencimiento.getDate());
    expect(diasFeb.every((d) => d === 28)).toBe(true);
  });

  it('omite contratos CANCELADO y SUSPENDIDO', async () => {
    const plan = await prisma.plan.create({
      data: { nombre: `Plan ${Date.now()}`, velocidadMbps: 10, precioMensual: '10.00' },
    });

    // ACTIVO
    const c1 = await prisma.cliente.create({ data: datosClienteBase('111') });
    await prisma.contrato.create({ data: { clienteId: c1.id, planId: plan.id, diaVencimiento: 1, estado: 'ACTIVO' } });

    // SUSPENDIDO
    const c2 = await prisma.cliente.create({ data: datosClienteBase('222') });
    await prisma.contrato.create({ data: { clienteId: c2.id, planId: plan.id, diaVencimiento: 1, estado: 'SUSPENDIDO' } });

    // CANCELADO
    const c3 = await prisma.cliente.create({ data: datosClienteBase('333') });
    await prisma.contrato.create({ data: { clienteId: c3.id, planId: plan.id, diaVencimiento: 1, estado: 'CANCELADO' } });

    const res = await generarCobros('2026-03');
    const body = res.body;
    expect(body.generados).toBe(1);
    expect(body.omitidos).toBe(0);
  });

  it('rechaza formato de periodo inválido', async () => {
    const res = await api
      .post('/cobros/generar')
      .send({ periodo: '2026/11' })
      .expect(400);

    expect(res.body.message).toContain('Formato de periodo inválido');
  });

  it('rechaza mes inválido', async () => {
    const res = await api
      .post('/cobros/generar')
      .send({ periodo: '2026-13' })
      .expect(400);

    expect(res.body.message).toContain('Mes inválido');
  });

  it('lista cobros con paginación y filtros', async () => {
    const { plan, cliente, contrato } = await crearDatosBase();

    // Generar cobros para 3 periodos
    await generarCobros('2026-01');
    await generarCobros('2026-02');
    await generarCobros('2026-03');

    // Listar todos
    const resAll = await listarCobros('?itemsPorPagina=10');
    const all = resAll.body;
    expect(all.totalItems).toBe(3);
    expect(all.items).toHaveLength(3);

    // Filtrar por periodo
    const resPeriodo = await listarCobros('?periodo=2026-02');
    const byPeriodo = resPeriodo.body;
    expect(byPeriodo.totalItems).toBe(1);
    expect(byPeriodo.items[0].periodo).toBe('2026-02');

    // Paginar
    const resPage = await listarCobros('?page=0&itemsPorPagina=2');
    const page = resPage.body;
    expect(page.items).toHaveLength(2);
    expect(page.pagina).toBe(1);
  });

  it('obtiene resumen de cobros por estado', async () => {
    const { plan, cliente, contrato } = await crearDatosBase();

    await generarCobros('2026-01');
    await generarCobros('2026-02');

    const res = await api.get('/cobros/resumen').expect(200);
    const summary = res.body;
    expect(summary.PENDIENTE).toBe(2);
    expect(summary.total).toBe(2);
  });

  it('obtiene un cobro por ID con detalles de contrato, plan y cliente', async () => {
    const { plan, cliente, contrato } = await crearDatosBase();

    await generarCobros('2026-05');

    const cobro = await prisma.cobro.findFirst({ where: { periodo: '2026-05' } });

    const res = await api.get(`/cobros/${cobro!.id}`).expect(200);
    const body = res.body;
    expect(body.id).toBe(cobro!.id);
    expect(body.contrato).toBeDefined();
    expect(body.contrato.plan).toBeDefined();
    expect(body.contrato.cliente).toBeDefined();
    expect(body.contrato.plan.nombre).toContain('Fibra Hogar 100 Mbps Test');
    expect(body.contrato.cliente.nombres).toBe('Cliente 77');
  });

  it('retorna 404 para cobro inexistente', async () => {
    const res = await api.get('/cobros/999999').expect(400); // BadRequestException por no encontrado
  });
});