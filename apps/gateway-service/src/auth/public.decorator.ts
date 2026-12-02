/* Copyright NetAndes Telecom 2026 — Decorador @Public (gateway) */

import { SetMetadata } from '@nestjs/common';

export const ES_PUBLICO = 'esPublico';

/** Marca una ruta como pública: el guard global de autenticación la omite. */
export const Public = () => SetMetadata(ES_PUBLICO, true);