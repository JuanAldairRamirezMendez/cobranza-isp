export type Estado = 'activo' | 'suspendido' | 'moroso'
export type CobroEstado = 'Pendiente' | 'Parcial' | 'Total' | 'Vencido'
export type Rol = 'cobranza' | 'admin' | 'gerencia' | 'auditor'

export const districts = ['Comas', 'Los Olivos', 'San Martín de Porres', 'Independencia', 'Puente Piedra', 'Carabayllo']
export const planes = [
  { id: 1, nombre: 'Fibra Hogar 100', mbps: 100, precio: 89, activo: true, clientes: 612 },
  { id: 2, nombre: 'Fibra Plus 200', mbps: 200, precio: 129, activo: true, clientes: 748 },
  { id: 3, nombre: 'Fibra Pro 300', mbps: 300, precio: 189, activo: true, clientes: 402 },
  { id: 4, nombre: 'Fibra Legacy 50', mbps: 50, precio: 59, activo: false, clientes: 38 },
]
const nombres = ['Empresa XYZ SAC', 'María Quispe Huamán', 'Carlos Ramos Díaz', 'Bodega Los Andes', 'Lucía Fernández Soto', 'Jorge Paredes Vela', 'Ana Torres Cruz', 'Inversiones Rímac EIRL', 'Pedro Castillo Rojas', 'Rosa Medina Flores', 'Luis Salazar Mena', 'Café Miraflores SRL']
const estados: Estado[] = ['activo', 'activo', 'activo', 'moroso', 'activo', 'suspendido']
export const clientes = Array.from({ length: 36 }, (_, i) => {
  const ruc = i % 4 === 0
  const estado = estados[(i * 7) % estados.length]
  return {
    id: 101 + i,
    nombre: nombres[i % nombres.length] + (i >= nombres.length ? ` ${Math.floor(i / nombres.length) + 1}` : ''),
    dni: ruc ? `20${String(512340000 + i * 137).slice(0, 9)}` : String(40123456 + i * 3171).slice(0, 8),
    direccion: `Av. Los Pinos ${100 + i * 13}, ${districts[i % districts.length]}`,
    distrito: districts[i % districts.length],
    telefono: `9${String(87654321 + i * 911).slice(0, 8)}`,
    email: `cliente${101 + i}@correo.pe`,
    plan: planes[i % 3],
    alta: `2023-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 27) + 1).padStart(2, '0')}`,
    venc: [5, 10, 15, 20, 25][i % 5],
    ultimoPago: estado === 'activo' ? '2024-12-01' : estado === 'moroso' ? '2024-10-04' : '2024-08-15',
    estado,
  }
})
export type Cliente = (typeof clientes)[number]
const cEst: CobroEstado[] = ['Total', 'Pendiente', 'Parcial', 'Vencido', 'Total', 'Pendiente']
export const cobros = clientes.slice(0, 24).map((c, i) => ({
  id: `COB-2024-${String(1200 + i)}`,
  cliente: c,
  monto: c.plan.precio,
  pagado: cEst[i % 6] === 'Total' ? c.plan.precio : cEst[i % 6] === 'Parcial' ? Math.round(c.plan.precio / 2) : 0,
  venc: `2024-12-${String(c.venc).padStart(2, '0')}`,
  estado: cEst[i % 6],
}))
export type Cobro = (typeof cobros)[number]
export const envios = [
  { id: 1, cliente: 'María Quispe Huamán', canal: 'Email', tipo: '3 días antes', fecha: '2024-12-07 09:00', estado: 'Enviado', log: '250 OK – MessageId 0100018f…' },
  { id: 2, cliente: 'Carlos Ramos Díaz', canal: 'Email', tipo: '7 días antes', fecha: '2024-12-03 09:00', estado: 'Error', log: 'SES no disponible: ECONNREFUSED 127.0.0.1:4566' },
  { id: 3, cliente: 'Bodega Los Andes', canal: 'SMS', tipo: 'Día de vencimiento', fecha: '2024-12-10 08:00', estado: 'Rechazado', log: 'Número no válido: 9876543' },
  { id: 4, cliente: 'Ana Torres Cruz', canal: 'Email', tipo: '15 días antes', fecha: '2024-11-25 09:00', estado: 'Enviado', log: '250 OK – MessageId 0100018e…' },
  { id: 5, cliente: 'Jorge Paredes Vela', canal: 'Email', tipo: '3 días antes', fecha: '2024-12-07 09:00', estado: 'Enviado', log: '250 OK – MessageId 0100018f…' },
]
export const auditoria = [
  { id: 1, fecha: '2024-12-09 16:42', usuario: 'Juan Pérez', accion: 'Registrar pago', entidad: 'Cobro COB-2024-1203', ip: '10.0.4.21' },
  { id: 2, fecha: '2024-12-09 15:10', usuario: 'Juan Pérez', accion: 'Crear cliente', entidad: 'Cliente 136', ip: '10.0.4.21' },
  { id: 3, fecha: '2024-12-09 11:03', usuario: 'Marta Gil', accion: 'Cambiar estado', entidad: 'Cliente 108 → Suspendido', ip: '10.0.4.30' },
  { id: 4, fecha: '2024-12-01 00:05', usuario: 'Sistema', accion: 'Generar cobro', entidad: 'Lote 2024-12 (1,842)', ip: 'cron' },
  { id: 5, fecha: '2024-11-28 17:20', usuario: 'Admin NetAndes', accion: 'Cambiar estado', entidad: 'Plan Fibra Legacy 50 → Inactivo', ip: '10.0.1.2' },
  { id: 6, fecha: '2024-11-27 10:44', usuario: 'Marta Gil', accion: 'Registrar pago', entidad: 'Cobro COB-2024-1188', ip: '10.0.4.30' },
]
export const roles: Record<Rol, { label: string; nombre: string; email: string; nav: string[] }> = {
  cobranza: { label: 'Cobranza', nombre: 'Juan Pérez', email: 'juan@netandes.pe', nav: ['dashboard', 'clientes', 'planes', 'cobros', 'notificaciones', 'config'] },
  admin: { label: 'Administrador', nombre: 'Admin NetAndes', email: 'admin@netandes.pe', nav: ['dashboard', 'clientes', 'planes', 'cobros', 'notificaciones', 'reportes', 'config'] },
  gerencia: { label: 'Gerencia', nombre: 'Patricia Vargas', email: 'gerencia@netandes.pe', nav: ['dashboard', 'planes', 'cobros', 'reportes', 'config'] },
  auditor: { label: 'Auditor', nombre: 'Raúl Mendoza', email: 'auditor@netandes.pe', nav: ['dashboard', 'reportes', 'config'] },
}
export const money = (n: number) => 'S/ ' + n.toLocaleString('es-PE')
