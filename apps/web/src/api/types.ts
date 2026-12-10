/**
 * Tipos de dominio del frontend.
 *
 * Reflejan los shapes REALES que exponen los microservicios a través del
 * gateway (verificado contra controllers/services del backend):
 *   - roles en MAYÚSCULAS (ADMIN, COBRANZA, GERENCIA, AUDITOR)
 *   - estados de cobro en MAYÚSCULAS (PENDIENTE, PARCIAL, PAGADO, VENCIDO, ANULADO)
 *   - planes con velocidadMbps / precioMensual (string decimal)
 *   - clientes con tipoDocumento / documento / nombres
 *   - cobros anidando el contrato con plan y cliente
 */

export type Rol = 'ADMIN' | 'COBRANZA' | 'GERENCIA' | 'AUDITOR'

export interface Perfil {
  id: number
  correo: string
  rol: Rol
  mfaHabilitado?: boolean
}

export interface Usuario {
  id: number
  nombre: string
  correo: string
  rol: Rol
  activo: boolean
  creadoEn: string
}

export interface Plan {
  id: number
  nombre: string
  velocidadMbps: number
  precioMensual: string
  activo: boolean
  creadoEn: string
  actualizadoEn: string
}

export type TipoDocumento = 'DNI' | 'RUC' | 'CE'

export interface Cliente {
  id: number
  tipoDocumento: TipoDocumento
  documento: string
  nombres: string
  direccion?: string
  telefono?: string
  correo?: string
  consentimientoDatos?: boolean
  activo: boolean
  creadoEn: string
  actualizadoEn: string
}

export type EstadoContrato = 'ACTIVO' | 'SUSPENDIDO' | 'CANCELADO'

export interface Contrato {
  id: number
  clienteId: number
  planId: number
  fechaAlta: string
  diaVencimiento: number
  estado: EstadoContrato
  cliente: { id: number; nombres: string }
  plan: { id: number; nombre: string } | null
}

export type EstadoCobro = 'PENDIENTE' | 'PARCIAL' | 'PAGADO' | 'VENCIDO' | 'ANULADO'

export interface CobroContrato {
  id: number
  contratoId: number
  periodo: string
  monto: string
  fechaEmision: string
  fechaVencimiento: string
  estado: EstadoCobro
  contrato: {
    id: number
    diaVencimiento: number
    clienteId: number
    planId: number
    plan: { id: number; nombre: string; precioMensual: string } | null
    cliente: { id: number; nombres: string; documento: string } | null
  }
}

/** Alias histórico: en la UI un cobro siempre llega con su contrato anidado. */
export type Cobro = CobroContrato

export interface Paginated<T> {
  pagina: number
  totalItems: number
  itemsPorPagina: number
  items: T[]
}

export type MedioPago = 'EFECTIVO' | 'TRANSFERENCIA' | 'YAPE' | 'PLIN' | 'TARJETA' | 'OTRO'

export interface Pago {
  id: number
  cobroId: number
  monto: string
  medioPago: MedioPago
  referencia?: string | null
  usuarioId?: number | null
  fecha: string
}

export interface ResumenCobros {
  PENDIENTE: number
  PARCIAL: number
  PAGADO: number
  VENCIDO: number
  ANULADO: number
  total: number
}

export interface ConfigRecordatorio {
  diasVencimientoAnticipado: number
  diasMinimosParaRecordatorio: number
  habilitado: boolean
}

export interface Notificacion {
  id: number
  cobroId: number
  tipo: string
  canal: string
  fechaEnvio: string
  resultado: string
  detalle?: string | null
  creadoEn: string
}

export interface Auditoria {
  id: number
  fecha: string
  usuario: string
  rol: string | null
  metodo: string
  ruta: string
  estado: number
  ip: string | null
  correlationId: string | null
}

export interface ResultadoGeneracion {
  generados: number
  omitidos: number
  errores: string[]
  cobros?: { id: number; contratoId: number; periodo: string }[]
}

export interface NavItem {
  label: string
  to: string
  requiereRol?: Rol | Rol[]
}
