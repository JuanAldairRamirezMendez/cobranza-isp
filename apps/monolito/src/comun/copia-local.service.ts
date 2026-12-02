/* Copyright NetAndes Telecom 2026 — Copia local transitoria de clientes */

import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

type PlanRemoto = {
  id: number;
  nombre: string;
  velocidadMbps: number;
  precioMensual: string;
  activo: boolean;
  creadoEn: string | Date;
  actualizadoEn: string | Date;
};

type ClienteRemoto = {
  id: number;
  tipoDocumento: 'DNI' | 'RUC' | 'CE';
  documento: string;
  nombres: string;
  direccion?: string;
  telefono?: string;
  correo?: string;
  consentimientoDatos?: boolean;
  activo: boolean;
  creadoEn: string | Date;
  actualizadoEn: string | Date;
};

type ContratoRemoto = {
  id: number;
  clienteId: number;
  planId: number;
  fechaAlta: string | Date;
  diaVencimiento: number;
  estado: 'ACTIVO' | 'SUSPENDIDO' | 'CANCELADO';
};

/**
 * Mientras el monolito sigue siendo el dueño de cobros (hasta M4), mantiene una
 * copia local de lo que se escribe en clientes-service. Así las claves foráneas
 * de Cobro y los listados siguen funcionando durante la transición.
 *
 * Es "best effort": si la copia falla, se registra el aviso pero la operación
 * remota ya confirmada no se revierte. La copia se elimina en M4, cuando
 * cobranza-service mantenga su propio espejo por eventos.
 */
@Injectable()
export class CopiaLocalService {
  private readonly registro = new Logger(CopiaLocalService.name);

  constructor(private readonly prisma: PrismaService) {}

  async espejarPlan(plan: PlanRemoto): Promise<void> {
    try {
      const datos = {
        nombre: plan.nombre,
        velocidadMbps: plan.velocidadMbps,
        precioMensual: plan.precioMensual,
        activo: plan.activo,
        creadoEn: new Date(plan.creadoEn),
        actualizadoEn: new Date(plan.actualizadoEn),
      };
      await this.prisma.plan.upsert({
        where: { id: plan.id },
        update: datos,
        create: { id: plan.id, ...datos },
      });
    } catch (error) {
      this.registro.warn(`No se pudo espejar el plan ${plan.id}: ${this.mensaje(error)}`);
    }
  }

  async espejarCliente(cliente: ClienteRemoto): Promise<void> {
    try {
      const datos = {
        tipoDocumento: cliente.tipoDocumento,
        documento: cliente.documento,
        nombres: cliente.nombres,
        direccion: cliente.direccion ?? '',
        telefono: cliente.telefono ?? '',
        correo: cliente.correo ?? '',
        consentimientoDatos: cliente.consentimientoDatos ?? true,
        activo: cliente.activo,
        creadoEn: new Date(cliente.creadoEn),
        actualizadoEn: new Date(cliente.actualizadoEn),
      };
      await this.prisma.cliente.upsert({
        where: { id: cliente.id },
        update: datos,
        create: { id: cliente.id, ...datos },
      });
    } catch (error) {
      this.registro.warn(`No se pudo espejar el cliente ${cliente.id}: ${this.mensaje(error)}`);
    }
  }

  async espejarContrato(contrato: ContratoRemoto): Promise<void> {
    try {
      const datos = {
        clienteId: contrato.clienteId,
        planId: contrato.planId,
        fechaAlta: new Date(contrato.fechaAlta),
        diaVencimiento: contrato.diaVencimiento,
        estado: contrato.estado,
      };
      await this.prisma.contrato.upsert({
        where: { id: contrato.id },
        update: datos,
        create: { id: contrato.id, ...datos },
      });
    } catch (error) {
      this.registro.warn(`No se pudo espejar el contrato ${contrato.id}: ${this.mensaje(error)}`);
    }
  }

  private mensaje(error: unknown): string {
    return error instanceof Error ? error.message : 'desconocido';
  }
}
