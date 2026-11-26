/* Copyright NetAndes Telecom 2026 — Clientes (tipos) */

export type ClienteCreateInput = {
  identificacionTipo: 'DNI' | 'RUC' | 'CE';
  identificacionValor: string;
  nombre: string;
  direccion?: string;
};

export type ClienteUpdateInput = Partial<Omit<ClienteCreateInput, 'id'>>;

export type ClienteConPlan = {
  id: number;
  identificacionTipo: 'DNI' | 'RUC' | 'CE';
  identificacionValor: string;
  nombre: string;
  direccion?: string;
  activo: boolean;
  creadoEn: Date;
  actualizadoEn: Date;
  plan: {
    id: number;
    nombre: string;
    velocidadMbps: number;
    precioMensual: string;
  } | null;
};
