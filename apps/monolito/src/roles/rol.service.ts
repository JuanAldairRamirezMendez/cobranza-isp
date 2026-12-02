/* Copyright NetAndes Telecom 2026 — Roles Service (proxy temporal a auth-service) */

import { Injectable } from '@nestjs/common';
import { SeguridadService } from '../seguridad/seguridad.service.js';

@Injectable()
export class RolService {
  constructor(private readonly auth: SeguridadService) {}

  async findAll(autorizacion?: string) {
    return this.auth.listarRoles(autorizacion);
  }

  async findByName(nombre: unknown, autorizacion?: string) {
    return this.auth.crearRol(nombre, autorizacion);
  }
}
