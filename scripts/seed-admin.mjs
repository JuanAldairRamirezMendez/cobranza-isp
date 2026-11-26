// Copyright NetAndes Telecom 2026 — Semilla del primer administrador.
// Lee correo y contraseña de variables de entorno; nunca del código.
// Uso: ADMIN_CORREO=... ADMIN_PASSWORD=... npm run seed:admin

import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { randomBytes, scryptSync } from 'node:crypto';

function urlConexion() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const user = process.env.DB_USER ?? 'app';
  const password = process.env.DB_PASSWORD ?? '';
  const port = process.env.DB_HOST_PORT ?? '5433';
  const db = process.env.DB_NAME ?? 'cobranza';
  return `postgresql://${user}:${password}@127.0.0.1:${port}/${db}`;
}

function hashear(textoPlano) {
  const sal = randomBytes(16).toString('hex');
  return `${sal}:${scryptSync(textoPlano, sal, 64).toString('hex')}`;
}

const correo = process.env.ADMIN_CORREO;
const contrasena = process.env.ADMIN_PASSWORD;

if (!correo || !contrasena) {
  console.error('Faltan ADMIN_CORREO y/o ADMIN_PASSWORD en el entorno.');
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlConexion() }) });

try {
  const datos = {
    nombre: process.env.ADMIN_NOMBRE ?? 'Administrador',
    correo,
    hashContrasena: hashear(contrasena),
    rol: 'ADMIN',
    activo: true,
  };
  const usuario = await prisma.usuario.upsert({
    where: { correo },
    update: { nombre: datos.nombre, hashContrasena: datos.hashContrasena, rol: 'ADMIN', activo: true },
    create: datos,
  });
  console.log(`Administrador listo: ${usuario.correo} (id ${usuario.id})`);
} finally {
  await prisma.$disconnect();
}