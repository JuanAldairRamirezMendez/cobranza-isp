/* Copyright NetAndes Telecom 2026 — Clientes */

import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export type ClienteConPlan = {
  id: number;
  tipoDocumento: 'DNI' | 'RUC' | 'CE';
  documento: string;
  nombres: string;
  direccion?: string;
  telefono?: string;
  correo?: string;
  consentimientoDatos?: boolean;
  activo: boolean;
  creadoEn: Date;
  actualizadoEn: Date;
};

export type ClienteCreateInput = {
  tipoDocumento: 'DNI' | 'RUC' | 'CE';
  documento: string;
  nombres: string;
  direccion?: string;
  telefono?: string;
  correo?: string;
  consentimientoDatos?: boolean;
};

export type ClienteUpdateInput = Partial<Omit<ClienteConPlan, 'id' | 'creadoEn' | 'actualizadoEn'>>;

@Injectable()
export class ClientesModuleService {
  constructor(private readonly prisma: PrismaService) {}

  async crear(datos: ClienteCreateInput): Promise<ClienteConPlan> {
    const existente = await this.prisma.cliente.findUnique({ where: { documento: datos.documento } });

    if (existente) {
      throw new Error(`El documento ${datos.documento} ya está registrado`);
    }

    const cliente = await this.prisma.cliente.create({
      data: {
        tipoDocumento: datos.tipoDocumento,
        documento: datos.documento,
        nombres: datos.nombres,
        direccion: datos.direccion ?? '',
        telefono: datos.telefono ?? '',
        correo: datos.correo ?? '',
        consentimientoDatos: datos.consentimientoDatos ?? true,
      },
    });

    return cliente;
  }

  async listar(
    page = 0,
    itemsPorPagina = 20,
  ): Promise<{ pagina: number; totalItems: number; itemsPorPagina: number; items: ClienteConPlan[] }> {
    const [total, items] = await Promise.all([
      this.prisma.cliente.count(),
      this.prisma.cliente.findMany({ skip: page * itemsPorPagina, take: itemsPorPagina }),
    ]);

    return {
      pagina: page + 1,
      totalItems: total,
      itemsPorPagina: items.length,
      items: items.map((cliente) => ({
        ...cliente,
        tipoDocumento: cliente.tipoDocumento,
      })) as ClienteConPlan[],
    };
  }

  async uno(id: number): Promise<ClienteConPlan> {
    const cliente = await this.prisma.cliente.findUnique({ where: { id } });
    if (!cliente) {
      throw new NotFoundException(`Cliente no encontrado con ID ${id}`);
    }
    return cliente;
  }

  async actualizar(id: number, datos: Partial<Omit<ClienteConPlan, 'id' | 'creadoEn' | 'actualizadoEn'>>): Promise<ClienteConPlan> {
    const original = await this.uno(id);
    const actualizado = await this.prisma.cliente.update({
      where: { id },
      data: {
        tipoDocumento: datos.tipoDocumento ?? original.tipoDocumento,
        documento: datos.documento ?? original.documento,
        nombres: datos.nombres ?? original.nombres,
        direccion: datos.direccion ?? original.direccion,
        telefono: datos.telefono ?? original.telefono,
        correo: datos.correo ?? original.correo,
        consentimientoDatos: datos.consentimientoDatos ?? original.consentimientoDatos,
        activo: datos.activo ?? original.activo,
      },
    });
    return actualizado;
  }

  async inactivar(id: number): Promise<ClienteConPlan> {
    const original = await this.uno(id);
    const actualizado = await this.prisma.cliente.update({ where: { id }, data: { activo: false } });
    return actualizado;
  }
}
