/**
 * Contratos de eventos del sistema de cobranza ISP (NetAndes Telecom)
 * Sobre estándar: { id, tipo, version, ocurridoEn, correlationId, datos }
 * Sin datos personales innecesarios (nunca DNI ni correo en los eventos).
 */

export interface EventoBase {
  id: string; // UUID
  tipo: string;
  version: number;
  ocurridoEn: string; // ISO 8601 UTC
  correlationId: string;
}

export interface ContratoActivadoDatos {
  contratoId: number;
  clienteId: number;
  planId: number;
  fechaAlta: string; // ISO 8601
  diaVencimiento: number;
  /** Precio vigente del plan al momento del evento: permite a cobranza facturar sin consultar clientes. */
  precioMensual?: number;
}

export interface ContratoActualizadoDatos {
  contratoId: number;
  clienteId?: number;
  planId?: number;
  diaVencimiento?: number;
  estado?: 'ACTIVO' | 'SUSPENDIDO' | 'CANCELADO';
  /** Precio vigente del plan (incluido cuando la actualización puede afectar el monto). */
  precioMensual?: number;
}

export interface ContratoSuspendidoDatos {
  contratoId: number;
  clienteId: number;
}

export interface CobroGeneradoDatos {
  cobroId: number;
  contratoId: number;
  periodo: string; // YYYY-MM
  monto: number;
  fechaEmision: string; // ISO 8601
  fechaVencimiento: string; // ISO 8601
}

export interface CobroVencidoDatos {
  cobroId: number;
  contratoId: number;
  diasVencido: number;
}

export interface PagoRegistradoDatos {
  pagoId: number;
  cobroId: number;
  monto: number;
  medioPago: string;
  fecha: string; // ISO 8601
}

export interface RecordatorioRequeridoDatos {
  cobroId: number;
  tipo: 'PREVIO_3_DIAS' | 'DIA_VENCIMIENTO';
  fechaVencimiento: string; // ISO 8601
}

export type EventoDatos =
  | ContratoActivadoDatos
  | ContratoActualizadoDatos
  | ContratoSuspendidoDatos
  | CobroGeneradoDatos
  | CobroVencidoDatos
  | PagoRegistradoDatos
  | RecordatorioRequeridoDatos;

export interface Evento<T extends EventoDatos = EventoDatos> extends EventoBase {
  datos: T;
}

// Tipos de evento para patrón @EventPattern
export const EventoTipo = {
  CONTRATO_ACTIVADO: 'ContratoActivado',
  CONTRATO_ACTUALIZADO: 'ContratoActualizado',
  CONTRATO_SUSPENDIDO: 'ContratoSuspendido',
  COBRO_GENERADO: 'CobroGenerado',
  COBRO_VENCIDO: 'CobroVencido',
  PAGO_REGISTRADO: 'PagoRegistrado',
  RECORDATORIO_REQUERIDO: 'RecordatorioRequerido',
} as const;

export type EventoTipoValor = (typeof EventoTipo)[keyof typeof EventoTipo];

// Función helper para crear eventos
export function crearEvento<T extends EventoDatos>(
  tipo: EventoTipoValor,
  datos: T,
  correlationId: string,
): Evento<T> {
  return {
    id: crypto.randomUUID(),
    tipo,
    version: 1,
    ocurridoEn: new Date().toISOString(),
    correlationId,
    datos,
  };
}