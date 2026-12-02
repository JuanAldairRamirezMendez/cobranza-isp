/* Copyright NetAndes Telecom 2026 — Gateway Vitest Global Setup */

// Configurar variables de entorno ANTES de que se carguen los módulos
process.env.JWT_SECRET = 'clave_de_pruebas_jwt_minimo_32_caracteres_000';
process.env.JWT_EXPIRES_IN = '1h';
process.env.AUTH_SERVICE_URL = 'http://localhost:3002';
process.env.CLIENTES_SERVICE_URL = 'http://localhost:3001';
process.env.COBRANZA_SERVICE_URL = 'http://localhost:3005';
process.env.NOTIFICACIONES_SERVICE_URL = 'http://localhost:3003';
process.env.INTERNO_TOKEN = 'token-interno-de-pruebas-de-32-caracteres';
process.env.NODE_ENV = 'test';

export default function globalSetup() {
  // Nada que hacer aquí, las variables ya están seteadas arriba
}