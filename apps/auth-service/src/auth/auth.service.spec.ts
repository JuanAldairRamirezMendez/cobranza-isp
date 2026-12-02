/* Copyright NetAndes Telecom 2026 — AuthService (unitarias) */

import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { hashearContrasena } from './password.util.js';

const CLAVE = 'clave-secreta-123';
const HASH = hashearContrasena(CLAVE);

function crearServicio(usuario: unknown) {
  const prisma = {
    usuario: {
      findUnique: vi.fn().mockResolvedValue(usuario),
      findFirst: vi.fn(),
      update: vi.fn().mockResolvedValue(usuario),
    },
  };
  const jwt = { sign: vi.fn().mockReturnValue('token-de-prueba') };
  const config = {
    obtener: (clave: string) => (clave === 'JWT_SECRET' ? 'x'.repeat(32) : '1h'),
  };
  return {
    servicio: new AuthService(jwt as never, prisma as never, config as never),
    prisma,
    jwt,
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
});
