/**
 * Cliente HTTP del frontend contra el gateway.
 *
 * - URL base desde `VITE_API_URL` (demo: http://127.0.0.1:3100).
 * - Sesión por cookie HttpOnly (`netandes_token`) enviada con `credentials: 'include'`.
 * - Mapeo de errores NestJS a `Error` con mensaje legible.
 * - En 401 emite el evento `sessionexpired`.
 */
import type {
  Auditoria,
  Cliente,
  Cobro,
  ConfigRecordatorio,
  Contrato,
  EstadoCobro,
  EstadoContrato,
  MedioPago,
  Notificacion,
  Paginated,
  Pago,
  Perfil,
  Plan,
  ResumenCobros,
  ResultadoGeneracion,
  Rol,
  TipoDocumento,
  Usuario,
} from './types'

const BASE_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined) || '/api'

type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE'

interface NestError {
  statusCode?: number
  message?: string | string[]
  error?: string
}

function mensajeDeError(status: number, cuerpo: unknown): string {
  const e = (cuerpo ?? {}) as NestError
  if (Array.isArray(e.message)) return e.message.join(' ')
  if (typeof e.message === 'string' && e.message) return e.message
  if (typeof e.error === 'string' && e.error) return e.error
  return `Error ${status}`
}

async function request<T>(
  metodo: Metodo,
  ruta: string,
  cuerpo?: unknown,
  opciones?: { omitirSesionExpirada?: boolean },
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (cuerpo !== undefined) headers['Content-Type'] = 'application/json'

  let respuesta: Response
  try {
    respuesta = await fetch(`${BASE_URL}${ruta}`, {
      method: metodo,
      headers,
      credentials: 'include',
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    })
  } catch {
    throw new Error('No se pudo conectar con el servidor. ¿Está el gateway en ejecución?')
  }

  if (respuesta.status === 401 && !opciones?.omitirSesionExpirada) {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('sessionexpired'))
    throw new Error('Sesión expirada. Inicie sesión nuevamente.')
  }

  const texto = await respuesta.text()
  const datos: unknown = texto ? safeJson(texto) : undefined

  if (!respuesta.ok) {
    throw new Error(mensajeDeError(respuesta.status, datos))
  }

  return datos as T
}

function safeJson(texto: string): unknown {
  try {
    return JSON.parse(texto)
  } catch {
    return texto
  }
}

// ─────────────────────────────── Autenticación ───────────────────────────────

export async function login(
  correo: string,
  contrasena: string,
  codigoMfa?: string,
): Promise<{ acceso?: string; requiereMfa?: boolean }> {
  return request<{ acceso?: string; requiereMfa?: boolean }>(
    'POST',
    '/auth/login',
    { correo, contrasena, ...(codigoMfa ? { codigoMfa } : {}) },
    { omitirSesionExpirada: true },
  )
}

export async function registrarCuenta(
  nombre: string,
  correo: string,
  contrasena: string,
): Promise<{ acceso: string; usuario: { id: number; correo: string; rol: Rol; nombre: string } }> {
  return request('POST', '/auth/registro', { nombre, correo, contrasena }, { omitirSesionExpirada: true })
}

export async function logout(): Promise<void> {
  try {
    await request('POST', '/auth/logout', undefined, { omitirSesionExpirada: true })
  } catch {
    // Best-effort al cerrar sesión
  }
}

export async function fetchPerfil(): Promise<Perfil> {
  return request<Perfil>('GET', '/auth/perfil', undefined, { omitirSesionExpirada: true })
}

export async function configurarMfa(): Promise<{ secreto: string; otpauthUrl: string }> {
  return request('POST', '/auth/mfa/configurar')
}

export async function activarMfa(codigo: string): Promise<{ mfaHabilitado: true }> {
  return request('POST', '/auth/mfa/activar', { codigo })
}

export async function desactivarMfa(codigo: string): Promise<{ mfaHabilitado: false }> {
  return request('POST', '/auth/mfa/desactivar', { codigo })
}

export async function recuperarContrasena(correo: string): Promise<{ mensaje: string }> {
  return request<{ mensaje: string }>(
    'POST',
    '/auth/recuperar-contrasena',
    { correo },
    { omitirSesionExpirada: true },
  )
}

export async function definirContrasena(token: string, contrasena: string): Promise<{ mensaje: string }> {
  return request<{ mensaje: string }>(
    'POST',
    '/auth/definir-contrasena',
    { token, contrasena },
    { omitirSesionExpirada: true },
  )
}

export async function cambiarContrasena(actual: string, nueva: string): Promise<{ actualizado: true }> {
  return request<{ actualizado: true }>(
    'PUT',
    '/auth/contrasena',
    { actual, nueva },
    { omitirSesionExpirada: true },
  )
}

export async function crearUsuario(datos: {
  correo: string
  contrasena: string
  rol: Rol
  nombre?: string
}): Promise<Usuario> {
  return request<Usuario>('POST', '/auth/usuarios', datos)
}

export async function listarUsuarios(pagina = 0, itemsPorPagina = 20): Promise<Paginated<Usuario>> {
  return request<Paginated<Usuario>>(
    'GET',
    `/auth/usuarios?page=${pagina}&itemsPorPagina=${itemsPorPagina}`,
  )
}

export async function redefinirContrasenaUsuario(id: number, contrasena: string): Promise<unknown> {
  return request<unknown>('PUT', `/auth/usuarios/${id}/contrasena`, { contrasena })
}

// ────────────────────────────────── Planes ───────────────────────────────────

export async function listarPlanes(pagina = 0, itemsPorPagina = 50): Promise<Paginated<Plan>> {
  return request<Paginated<Plan>>('GET', `/planes?page=${pagina}&itemsPorPagina=${itemsPorPagina}`)
}

export async function crearPlan(datos: {
  nombre: string
  velocidadMbps: number
  precioMensual: number | string
}): Promise<Plan> {
  return request<Plan>('POST', '/planes', datos)
}

export async function actualizarPlan(id: number, datos: Partial<Plan>): Promise<Plan> {
  return request<Plan>('PUT', `/planes/${id}`, datos)
}

// ───────────────────────────────── Clientes ─────────────────────────────────

export async function listarClientes(pagina = 0, itemsPorPagina = 20): Promise<Paginated<Cliente>> {
  return request<Paginated<Cliente>>(
    'GET',
    `/clientes?page=${pagina}&itemsPorPagina=${itemsPorPagina}`,
  )
}

export async function crearCliente(datos: {
  tipoDocumento: TipoDocumento
  documento: string
  nombres: string
  direccion?: string
  telefono?: string
  correo?: string
  consentimientoDatos?: boolean
}): Promise<Cliente> {
  return request<Cliente>('POST', '/clientes', datos)
}

export async function actualizarCliente(id: number, datos: Partial<Cliente>): Promise<Cliente> {
  return request<Cliente>('PUT', `/clientes/${id}`, datos)
}

// ───────────────────────────────── Contratos ────────────────────────────────

export async function listarContratos(
  pagina = 0,
  itemsPorPagina = 50,
  estado?: EstadoContrato,
): Promise<Paginated<Contrato>> {
  const q = new URLSearchParams({ page: String(pagina), itemsPorPagina: String(itemsPorPagina) })
  if (estado) q.set('estado', estado)
  return request<Paginated<Contrato>>('GET', `/contratos?${q.toString()}`)
}

export async function crearContrato(datos: {
  clienteId: number
  planId: number
  diaVencimiento: number
}): Promise<Contrato> {
  return request<Contrato>('POST', '/contratos', datos)
}

export async function suspenderContrato(id: number): Promise<Contrato> {
  return request<Contrato>('PUT', `/contratos/${id}/suspender`)
}

export async function cambiarEstadoContrato(
  id: number,
  estado: EstadoContrato,
): Promise<Contrato> {
  return request<Contrato>('PUT', `/contratos/${id}/cambiar-estado/${estado}`)
}

// ────────────────────────────────── Cobros ──────────────────────────────────

export async function listarCobros(opciones?: {
  pagina?: number
  itemsPorPagina?: number
  estado?: EstadoCobro | ''
  periodo?: string
  clienteId?: number
}): Promise<Paginated<Cobro>> {
  const q = new URLSearchParams({
    page: String(opciones?.pagina ?? 0),
    itemsPorPagina: String(opciones?.itemsPorPagina ?? 20),
  })
  if (opciones?.estado) q.set('estado', opciones.estado)
  if (opciones?.periodo) q.set('periodo', opciones.periodo)
  if (opciones?.clienteId) q.set('clienteId', String(opciones.clienteId))
  return request<Paginated<Cobro>>('GET', `/cobros?${q.toString()}`)
}

export async function obtenerCobro(id: number): Promise<Cobro> {
  return request<Cobro>('GET', `/cobros/${id}`)
}

export async function resumenCobros(): Promise<ResumenCobros> {
  return request<ResumenCobros>('GET', '/cobros/resumen')
}

export async function generarCobros(periodo: string): Promise<ResultadoGeneracion> {
  return request<ResultadoGeneracion>('POST', '/cobros/generar', { periodo })
}

// ────────────────────────────────── Pagos ───────────────────────────────────

export interface ResultadoPago {
  ok: true
  pago: Pago
  cobro: { id: number; estado: EstadoCobro; monto: string }
}

export async function registrarPago(datos: {
  cobroId: number
  monto: number | string
  medioPago: MedioPago
  referencia?: string
}): Promise<ResultadoPago> {
  return request<ResultadoPago>('POST', '/pagos', datos)
}

export async function listarPagosDeCobro(cobroId: number): Promise<Pago[]> {
  return request<Pago[]>('GET', `/pagos/cobro/${cobroId}`)
}

// ─────────────────────────────── Recordatorios ──────────────────────────────

export interface ResultadoRecordatorios {
  requeridos: number
  vencidos: number
}

export async function generarRecordatorios(fecha?: string): Promise<ResultadoRecordatorios> {
  return request<ResultadoRecordatorios>('POST', '/recordatorios/generar', { fecha })
}

export async function enviarRecordatoriosPendientes(): Promise<{ enviados: number }> {
  return request<{ enviados: number }>('POST', '/notificaciones/enviar-pendientes')
}

export async function obtenerConfigRecordatorio(): Promise<ConfigRecordatorio> {
  return request<ConfigRecordatorio>('GET', '/recordatorios/config')
}

export async function actualizarConfigRecordatorio(
  datos: Partial<ConfigRecordatorio>,
): Promise<ConfigRecordatorio> {
  return request<ConfigRecordatorio>('PUT', '/recordatorios/config', datos)
}

// ─────────────────────────────── Notificaciones ─────────────────────────────

export async function listarNotificaciones(cobroId?: number): Promise<Notificacion[]> {
  const q = cobroId ? `?cobroId=${cobroId}` : ''
  return request<Notificacion[]>('GET', `/notificaciones${q}`)
}

// ──────────────────────────────── Auditoría ────────────────────────────────

export async function listarAuditoria(opciones?: {
  pagina?: number
  itemsPorPagina?: number
  usuario?: string
  fechaInicio?: string
  fechaFin?: string
}): Promise<Paginated<Auditoria>> {
  const q = new URLSearchParams({
    page: String(opciones?.pagina ?? 0),
    itemsPorPagina: String(opciones?.itemsPorPagina ?? 20),
  })
  if (opciones?.usuario) q.set('usuario', opciones.usuario)
  if (opciones?.fechaInicio) q.set('fechaInicio', opciones.fechaInicio)
  if (opciones?.fechaFin) q.set('fechaFin', opciones.fechaFin)
  return request<Paginated<Auditoria>>('GET', `/auditoria?${q.toString()}`)
}
