/* Copyright NetAndes Telecom 2026 — AuthService (unitarias) */

import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { hashearContrasena, verificarContrasena } from './password.util.js';
import type { Mock } from 'vitest';

const CLAVE = 'clave-secreta-123';
const HASH = hashearContrasena(CLAVE);

function crearServicio(usuario: unknown) {
  const prisma = {
    $transaction: vi.fn().mockResolvedValue([]),
    usuario: {
      findUnique: vi.fn().mockResolvedValue(usuario),
      findFirst: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
      create: vi.fn().mockResolvedValue({}),
      update: vi.fn().mockResolvedValue(usuario),
    },
    recuperacionContrasena: {
      create: vi.fn().mockResolvedValue({ id: 1 }),
      findUnique: vi.fn().mockResolvedValue(null),
      update: vi.fn().mockResolvedValue({}),
    },
  };
  const jwt = { sign: vi.fn().mockReturnValue('token-de-prueba') };
  const config = {
    obtener: (clave: string) => {
      if (clave === 'JWT_SECRET') return 'x'.repeat(32);
      if (clave === 'FRONTEND_URL') return 'http://panel:8443';
      return '1h';
    },
  };
  const eventos = { emitirCorreoRecuperarContrasena: vi.fn().mockResolvedValue(undefined) };
  return {
    servicio: new AuthService(jwt as never, prisma as never, config as never, eventos as never),
    prisma,
    jwt,
    eventos,
  };
}

describe('AuthService', () => {
  it('devuelve un token con credenciales válidas y los claims esperados', async () => {
    const { servicio, jwt } = crearServicio({
      id: 7,
      correo: 'admin@test.pe',
      hashContrasena: HASH,
      rol: 'ADMIN',
      activo: true,
    });

    const resultado = await servicio.iniciarSesion('admin@test.pe', CLAVE);

    expect(resultado).toEqual({ acceso: 'token-de-prueba' });
    expect(jwt.sign).toHaveBeenCalledWith(
      { sub: 7, rol: 'ADMIN', correo: 'admin@test.pe' },
      expect.objectContaining({ expiresIn: '1h' }),
    );
  });

  it('rechaza una contraseña incorrecta con 401', async () => {
    const { servicio } = crearServicio({
      id: 7,
      correo: 'admin@test.pe',
      hashContrasena: HASH,
      rol: 'ADMIN',
      activo: true,
    });

    await expect(servicio.iniciarSesion('admin@test.pe', 'incorrecta')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rechaza un usuario inactivo aunque la contraseña sea correcta', async () => {
    const { servicio } = crearServicio({
      id: 7,
      correo: 'admin@test.pe',
      hashContrasena: HASH,
      rol: 'ADMIN',
      activo: false,
    });

    await expect(servicio.iniciarSesion('admin@test.pe', CLAVE)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rechaza un correo inexistente con 401 (sin revelar si existe)', async () => {
    const { servicio } = crearServicio(null);
    await expect(servicio.iniciarSesion('nadie@test.pe', CLAVE)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('cambia el rol de un usuario existente', async () => {
    const usuario = { id: 3, correo: 'cobranza@test.pe', rol: 'COBRANZA', activo: true };
    const { servicio, prisma } = crearServicio(usuario);

    const resultado = await servicio.cambiarRol(3, 'GERENCIA');

    expect(resultado).toEqual({ actualizado: true, id: 3, nuevoRol: 'GERENCIA' });
    expect(prisma.usuario.update).toHaveBeenCalledWith({ where: { id: 3 }, data: { rol: 'GERENCIA' } });
  });

  it('rechaza un rol inválido con 400', async () => {
    const { servicio } = crearServicio({ id: 3 });
    await expect(servicio.cambiarRol(3, 'SUPERADMIN')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('responde 404 si el usuario no existe', async () => {
    const { servicio } = crearServicio(null);
    await expect(servicio.cambiarRol(99, 'ADMIN')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('crea un usuario y responde sin exponer el hash', async () => {
    const { servicio, prisma } = crearServicio(null);
    prisma.usuario.create.mockResolvedValue({
      id: 12,
      nombre: 'Nueva',
      correo: 'nueva@test.pe',
      rol: 'AUDITOR',
    });

    const resultado = await servicio.crearUsuario({
      correo: 'Nueva@test.pe',
      contrasena: 'clave-larga-1',
      rol: 'AUDITOR',
      nombre: 'Nueva',
    });

    expect(resultado).toEqual({ id: 12, correo: 'nueva@test.pe', rol: 'AUDITOR', nombre: 'Nueva' });
    const dataCrear = (prisma.usuario.create as Mock).mock.calls[0][0].data;
    expect(verificarContrasena('clave-larga-1', dataCrear.hashContrasena)).toBe(true);
    expect(dataCrear.correo).toBe('nueva@test.pe');
  });

  it('rechaza correo duplicado al crear usuario con 409', async () => {
    const { servicio, prisma } = crearServicio(null);
    prisma.usuario.findUnique.mockResolvedValue({ id: 5, correo: 'ya@test.pe' });

    await expect(
      servicio.crearUsuario({ correo: 'ya@test.pe', contrasena: 'clave-larga-1', rol: 'ADMIN' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('lista usuarios con paginación y sin el hash de contraseña', async () => {
    const items = [{ id: 1, nombre: 'A', correo: 'a@test.pe', rol: 'ADMIN', activo: true, creadoEn: null }];
    const { servicio, prisma } = crearServicio(null);
    prisma.usuario.count.mockResolvedValue(1);
    prisma.usuario.findMany.mockResolvedValue(items);

    const resultado = await servicio.listarUsuarios(0, 20);

    expect(resultado.pagina).toBe(1);
    expect(resultado.totalItems).toBe(1);
    expect(resultado.items).toEqual(items);
    expect(JSON.stringify(prisma.usuario.findMany.mock.calls[0][0])).not.toContain('hashContrasena');
  });

  it('el ADMIN redefine la contraseña de un usuario', async () => {
    const usuario = { id: 3, correo: 'cobranza@test.pe' };
    const { servicio, prisma } = crearServicio(usuario);

    const resultado = await servicio.redefinirContrasena(3, 'clave-nueva-1');

    expect(resultado).toEqual({ actualizado: true, id: 3 });
    const dataUpdate = (prisma.usuario.update as Mock).mock.calls[0][0].data;
    expect(verificarContrasena('clave-nueva-1', dataUpdate.hashContrasena)).toBe(true);
  });

  it('rechaza una nueva contraseña corta al redefinir con 400', async () => {
    const { servicio } = crearServicio({ id: 3 });
    await expect(servicio.redefinirContrasena(3, 'corta')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('cambia la propia contraseña si la actual es correcta', async () => {
    const usuario = { id: 7, correo: 'admin@test.pe', hashContrasena: HASH };
    const { servicio, prisma } = crearServicio(usuario);

    const resultado = await servicio.cambiarContrasena(7, CLAVE, 'clave-nueva-1');

    expect(resultado).toEqual({ actualizado: true });
    const dataUpdate = (prisma.usuario.update as Mock).mock.calls[0][0].data;
    expect(verificarContrasena('clave-nueva-1', dataUpdate.hashContrasena)).toBe(true);
  });

  it('rechaza el cambio si la contraseña actual es incorrecta con 401', async () => {
    const { servicio } = crearServicio({ id: 7, hashContrasena: HASH });
    await expect(
      servicio.cambiarContrasena(7, 'otra-cosa', 'clave-nueva-1'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('recuperar-contrasena responde genérico y no emite evento si el correo no existe', async () => {
    const { servicio, eventos, prisma } = crearServicio(null);
    prisma.usuario.findUnique.mockResolvedValue(null);

    const resultado = await servicio.recuperarContrasena('nadie@test.pe', 'corr-1');

    expect(resultado.mensaje).toContain('Si el correo está registrado');
    expect(eventos.emitirCorreoRecuperarContrasena).not.toHaveBeenCalled();
    expect(prisma.recuperacionContrasena.create).not.toHaveBeenCalled();
  });

  it('recuperar-contrasena crea el token y pide el correo por evento si el usuario existe', async () => {
    const { servicio, eventos, prisma } = crearServicio(null);
    prisma.usuario.findUnique.mockResolvedValue({ id: 7, activo: true, correo: 'admin@test.pe' });
    prisma.recuperacionContrasena.create.mockResolvedValue({ id: 1 });

    const resultado = await servicio.recuperarContrasena('admin@test.pe', 'corr-1');

    expect(resultado.mensaje).toContain('Si el correo está registrado');
    expect(prisma.recuperacionContrasena.create).toHaveBeenCalledOnce();
    expect(eventos.emitirCorreoRecuperarContrasena).toHaveBeenCalledOnce();
    const [datos, corr] = eventos.emitirCorreoRecuperarContrasena.mock.calls[0];
    expect(corr).toBe('corr-1');
    expect(datos.correo).toBe('admin@test.pe');
    expect(datos.enlace).toContain('http://panel:8443/recuperar?token=');
    expect(new Date(datos.expiraEn).getTime()).toBeGreaterThan(Date.now());
  });

  it('definir-contrasena con token válido y vigente redefine la contraseña y lo marca usado', async () => {
    const { servicio, prisma } = crearServicio(null);
    const token = 'a'.repeat(64);
    const registro = {
      id: 1,
      correo: 'admin@test.pe',
      usado: false,
      expiraEn: new Date(Date.now() + 60 * 60 * 1000),
    };
    prisma.recuperacionContrasena.findUnique.mockResolvedValue(registro);
    prisma.usuario.findUnique.mockResolvedValue({ id: 7 });

    const resultado = await servicio.definirContrasena(token, 'clave-nueva-1');

    expect(resultado.mensaje).toContain('redefinida');
    expect(prisma.recuperacionContrasena.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { usado: true },
    });
    expect(prisma.$transaction).toHaveBeenCalled();
  });

  it('definir-contrasena rechaza un token ya usado con 400', async () => {
    const { servicio, prisma } = crearServicio(null);
    prisma.recuperacionContrasena.findUnique.mockResolvedValue({
      id: 1,
      correo: 'admin@test.pe',
      usado: true,
      expiraEn: new Date(Date.now() + 60 * 60 * 1000),
    });

    await expect(servicio.definirContrasena('b'.repeat(64), 'clave-nueva-1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('definir-contrasena rechaza un token caducado con 400', async () => {
    const { servicio, prisma } = crearServicio(null);
    prisma.recuperacionContrasena.findUnique.mockResolvedValue({
      id: 1,
      correo: 'admin@test.pe',
      usado: false,
      expiraEn: new Date(Date.now() - 1000),
    });

    await expect(servicio.definirContrasena('c'.repeat(64), 'clave-nueva-1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
