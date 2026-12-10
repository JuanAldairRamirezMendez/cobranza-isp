/**
 * Constantes y utilidades de presentación (sin datos mock).
 * Los datos ahora provienen del backend vía `src/api`.
 */
import type { Rol } from './api/types'

export type RutaNav =
  | 'dashboard'
  | 'clientes'
  | 'planes'
  | 'cobros'
  | 'notificaciones'
  | 'reportes'
  | 'config'

export const money = (n: number | string): string =>
  'S/ ' +
  Number(n).toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

export const fechaCorta = (iso: string): string => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export const fechaHora = (iso: string): string => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const ROLES: Record<Rol, { label: string; nombre: string; nav: RutaNav[] }> = {
  ADMIN: {
    label: 'Administrador',
    nombre: 'Administrador',
    nav: ['dashboard', 'clientes', 'planes', 'cobros', 'notificaciones', 'reportes', 'config'],
  },
  COBRANZA: {
    label: 'Cobranza',
    nombre: 'Cobranza',
    nav: ['dashboard', 'clientes', 'planes', 'cobros', 'notificaciones', 'config'],
  },
  GERENCIA: {
    label: 'Gerencia',
    nombre: 'Gerencia',
    nav: ['dashboard', 'planes', 'cobros', 'reportes', 'config'],
  },
  AUDITOR: {
    label: 'Auditor',
    nombre: 'Auditor',
    nav: ['dashboard', 'reportes', 'config'],
  },
}

/** Etiquetas legibles de estados del backend. */
export const ESTADO_LABEL: Record<string, string> = {
  PENDIENTE: 'Pendiente',
  PARCIAL: 'Parcial',
  PAGADO: 'Total',
  VENCIDO: 'Vencido',
  ANULADO: 'Anulado',
  ACTIVO: 'Activo',
  SUSPENDIDO: 'Suspendido',
  CANCELADO: 'Cancelado',
}

export const estadoLegible = (e: string): string => ESTADO_LABEL[e] ?? e

/** Etiquetas de recordatorios/notificaciones. */
export const TIPO_RECORDATORIO: Record<string, string> = {
  PREVIO_3_DIAS: 'Aviso previo',
  DIA_VENCIMIENTO: 'Día de vencimiento',
}

export const RESULTADO_RECORDATORIO: Record<string, string> = {
  ENVIADO: 'Enviado',
  SIMULADO: 'Simulado',
  FALLIDO: 'Fallido',
}

export const CANAL_RECORDATORIO: Record<string, string> = {
  CORREO: 'Correo electrónico',
}
