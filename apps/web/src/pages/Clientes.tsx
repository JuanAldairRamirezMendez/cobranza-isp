import { useState } from 'react'
import { Button, Card, Empty, EstadoBadge, Field, IconButton, Icon, Modal, PageHeader, Select, TableSkeleton, Td, Th, Tr, useLoading, useToast } from '../ui'
import { clientes, districts, planes, type Cliente } from '../data'

function ClienteModal({ c, onClose }: { c?: Cliente; onClose: () => void }) {
  const toast = useToast()
  const [dni, setDni] = useState(c?.dni ?? '')
  const [tried, setTried] = useState(false)
  const [consent, setConsent] = useState(!!c)
  const [estado, setEstado] = useState(c?.estado ?? 'activo')
  const dniOk = /^(\d{8}|(10|20)\d{9})$/.test(dni)
  const dniErr = !dni ? 'Ingrese el DNI (8 dígitos) o RUC (11 dígitos).' : !dniOk ? 'Documento inválido: el DNI tiene 8 dígitos y el RUC 11 (inicia con 10 o 20).' : ''
  const dot = { activo: 'bg-success', suspendido: 'bg-warning', moroso: 'bg-danger' }[estado]
  return (
    <Modal title={c ? 'Editar cliente' : 'Nuevo cliente'} onClose={onClose} wide>
      <form noValidate onSubmit={(e) => { e.preventDefault(); setTried(true); if (dniErr || !consent) return; toast('success', c ? 'Cliente actualizado correctamente' : 'Cliente creado correctamente'); onClose() }} className="grid gap-4 sm:grid-cols-2">
        <Field label="DNI / RUC" value={dni} onChange={(e) => setDni(e.target.value.replace(/\D/g, '').slice(0, 11))} error={tried || dni ? dniErr : ''} ok={dniOk} required inputMode="numeric" placeholder="Ej. 12345678" />
        <Field label="Nombres completos" defaultValue={c?.nombre} required placeholder="Ej. María Quispe Huamán" />
        <Field className="sm:col-span-2" label="Dirección completa" defaultValue={c?.direccion} required placeholder="Av., número, distrito" />
        <Field label="Teléfono" defaultValue={c?.telefono} placeholder="9XXXXXXXX" inputMode="tel" />
        <Field label="Correo electrónico" type="email" defaultValue={c?.email} placeholder="cliente@correo.pe" />
        <Select label="Plan" defaultValue={c?.plan.id ?? 2}>{planes.filter((p) => p.activo).map((p) => <option key={p.id} value={p.id}>{p.nombre} · S/ {p.precio}</option>)}</Select>
        <Select label="Distrito" defaultValue={c?.distrito}>{districts.map((d) => <option key={d}>{d}</option>)}</Select>
        <Field label="Fecha de alta" type="date" defaultValue={c?.alta ?? '2024-12-10'} />
        <Select label="Día de vencimiento" defaultValue={c?.venc ?? 10}>{[5, 10, 15, 20, 25].map((d) => <option key={d} value={d}>Día {d} de cada mes</option>)}</Select>
        <div className="sm:col-span-2 flex items-center gap-3">
          <Select className="flex-1" label="Estado del cliente" value={estado} onChange={(e) => setEstado(e.target.value as 'activo')}><option value="activo">Activo</option><option value="suspendido">Suspendido</option><option value="moroso">Moroso</option></Select>
          <span className={`mt-6 size-4 rounded-full transition-colors duration-300 ${dot}`} aria-hidden="true" />
        </div>
        <label className="sm:col-span-2 flex items-start gap-3 text-sm"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 size-4 accent-primary" />El cliente autoriza el uso de sus datos y el envío de recordatorios por correo (Ley 29733).</label>
        {tried && !consent && <p role="alert" className="sm:col-span-2 flex items-center gap-1.5 text-sm text-danger-fg"><Icon n="warn" className="size-4" />Debe registrar el consentimiento de datos para continuar.</p>}
        <div className="sm:col-span-2 flex justify-end gap-2 border-t border-line pt-4"><Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button><Button type="submit">{c ? 'Guardar cambios' : 'Crear cliente'}</Button></div>
      </form>
    </Modal>
  )
}

export default function Clientes({ readOnly }: { readOnly?: boolean }) {
  const [q, setQ] = useState(''); const [dist, setDist] = useState(''); const [plan, setPlan] = useState(''); const [est, setEst] = useState('')
  const [page, setPage] = useState(1); const [modal, setModal] = useState<Cliente | 'new' | null>(null)
  const filters = `${q}${dist}${plan}${est}${page}`
  const loading = useLoading(500, filters)
  const toast = useToast()
  const list = clientes.filter((c) => (!dist || c.distrito === dist) && (!plan || String(c.plan.mbps) === plan) && (!est || c.estado === est) && (!q || (c.dni + c.nombre + c.direccion).toLowerCase().includes(q.toLowerCase())))
  const pages = Math.max(1, Math.ceil(list.length / 10)); const rows = list.slice((page - 1) * 10, page * 10)
  const reset = () => { setQ(''); setDist(''); setPlan(''); setEst(''); setPage(1) }
  return (
    <div>
      <PageHeader title="Clientes" sub={`${list.length} clientes encontrados`} api={['GET /clientes', 'POST /clientes', 'PUT /clientes/:id', 'DELETE /clientes/:id']} actions={!readOnly && <Button icon="plus" onClick={() => setModal('new')}>Crear cliente</Button>} />
      <Card>
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-4"><label htmlFor="q" className="sr-only">Buscar</label>
            <div className="relative"><Icon n="search" className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" /><input id="q" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} placeholder="Buscar por DNI/RUC, nombre o dirección" className="min-h-10 w-full rounded-md border border-line bg-surface pl-10 pr-3 transition-all duration-200 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/20" /></div></div>
          <Select label="Distrito" value={dist} onChange={(e) => { setDist(e.target.value); setPage(1) }}><option value="">Todos</option>{districts.map((d) => <option key={d}>{d}</option>)}</Select>
          <Select label="Plan" value={plan} onChange={(e) => { setPlan(e.target.value); setPage(1) }}><option value="">Todos</option><option value="100">100 Mbps</option><option value="200">200 Mbps</option><option value="300">300 Mbps</option></Select>
          <Select label="Estado" value={est} onChange={(e) => { setEst(e.target.value); setPage(1) }}><option value="">Todos</option><option value="activo">Activo</option><option value="suspendido">Suspendido</option><option value="moroso">Moroso</option></Select>
          <div className="flex items-end"><Button variant="secondary" onClick={reset} className="w-full">Limpiar filtros</Button></div>
        </div>
        {loading ? <TableSkeleton /> : rows.length === 0 ? <Empty title="No encontramos clientes" text="Pruebe con otro DNI, nombre o quite algún filtro." action="Limpiar filtros" onAction={reset} /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[760px]">
            <thead className="bg-surface2"><tr><Th>Cliente</Th><Th>Plan</Th><Th>Fecha alta</Th><Th>Último pago</Th><Th>Estado</Th><Th className="text-right">Acciones</Th></tr></thead>
            <tbody>{rows.map((c) => <Tr key={c.id}><Td><p className="font-medium">{c.nombre}</p><p className="text-xs text-muted">{c.dni} · {c.distrito}</p></Td><Td>{c.plan.mbps} Mbps</Td><Td>{c.alta}</Td><Td>{c.ultimoPago}</Td><Td><EstadoBadge e={c.estado} /></Td>
              <Td className="text-right"><IconButton n="edit" label={`Editar ${c.nombre}`} onClick={() => setModal(c)} disabled={readOnly} />{!readOnly && <IconButton n="x" label={`Eliminar ${c.nombre}`} onClick={() => toast('warning', `Cliente ${c.id} marcado para eliminación lógica`)} />}</Td></Tr>)}</tbody>
          </table></div>
        )}
        <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm"><span className="text-muted">Página {page} de {pages}</span>
          <div className="flex gap-2"><Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</Button><Button variant="secondary" disabled={page === pages} onClick={() => setPage(page + 1)}>Siguiente</Button></div></div>
      </Card>
      {modal && <ClienteModal c={modal === 'new' ? undefined : modal} onClose={() => setModal(null)} />}
    </div>
  )
}
