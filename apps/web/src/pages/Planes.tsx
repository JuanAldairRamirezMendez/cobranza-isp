import { useState } from 'react'
import { Button, Card, EstadoBadge, Field, Modal, PageHeader, Select, Td, Th, Toggle, Tr, useToast, Badge } from '../ui'
import { clientes, money, planes } from '../data'

export default function Planes({ onCobro }: { onCobro: () => void }) {
  const [list, setList] = useState(planes)
  const [modal, setModal] = useState(false)
  const [contrato, setContrato] = useState<number | null>(null)
  const [name, setName] = useState(''); const [mbps, setMbps] = useState(''); const [price, setPrice] = useState('')
  const [tried, setTried] = useState(false); const [act, setAct] = useState(true)
  const toast = useToast()
  const c = clientes.find((x) => x.id === contrato)
  const create = (e: React.FormEvent) => {
    e.preventDefault(); setTried(true)
    if (!name || !+mbps || !+price) return
    setList([...list, { id: list.length + 1, nombre: name, mbps: +mbps, precio: +price, activo: act, clientes: 0 }])
    toast('success', 'Plan creado correctamente'); setModal(false); setName(''); setMbps(''); setPrice(''); setTried(false)
  }
  return (
    <div>
      <PageHeader title="Planes y contratos" sub="Catálogo de planes de fibra óptica y contratos de clientes." api={['GET /planes', 'POST /planes', 'GET /clientes/:id']} actions={<Button icon="plus" onClick={() => setModal(true)}>Crear plan</Button>} />
      <Card className="mb-8 overflow-x-auto"><table className="w-full min-w-[640px]">
        <thead className="bg-surface2"><tr><Th>Plan</Th><Th>Velocidad</Th><Th>Precio mensual</Th><Th>Clientes</Th><Th>Estado</Th></tr></thead>
        <tbody>{list.map((p) => <Tr key={p.id}><Td className="font-medium">{p.nombre}</Td><Td>{p.mbps} Mbps</Td><Td>{money(p.precio)}</Td><Td>{p.clientes.toLocaleString('es-PE')}</Td>
          <Td><div className="flex items-center gap-3"><Toggle label={`Plan ${p.nombre} activo`} checked={p.activo} onChange={(v) => { setList(list.map((x) => (x.id === p.id ? { ...x, activo: v } : x))); toast('success', `Plan ${v ? 'activado' : 'desactivado'}`) }} /><span className="text-sm">{p.activo ? 'Activo' : 'Inactivo'}</span></div></Td></Tr>)}</tbody>
      </table></Card>
      <h2 className="mb-3 text-lg font-semibold">Detalle de contrato</h2>
      <Card className="p-5">
        <Select label="Seleccione un cliente" className="max-w-sm" value={contrato ?? ''} onChange={(e) => setContrato(+e.target.value || null)}><option value="">Elegir cliente…</option>{clientes.slice(0, 12).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</Select>
        {c && (
          <div className="mt-5 grid gap-6 anim-page lg:grid-cols-2" key={c.id}>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              {[['Cliente', c.nombre], ['Documento', c.dni], ['Plan', `${c.plan.nombre} · ${money(c.plan.precio)}`], ['Fecha de alta', c.alta], ['Día de vencimiento', `Día ${c.venc}`]].map(([k, v]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>)}
              <div><dt className="text-muted">Estado del contrato</dt><dd><EstadoBadge e={c.estado} /></dd></div>
            </dl>
            <div><h3 className="mb-2 text-sm font-semibold">Historial de cobros y pagos</h3>
              <ul className="divide-y divide-line rounded-md border border-line text-sm">{[['Dic 2024', 'Pendiente'], ['Nov 2024', 'Total'], ['Oct 2024', 'Total']].map(([m, e]) => <li key={m} className="flex items-center justify-between px-3 py-2.5"><span>{m} · {money(c.plan.precio)}</span><Badge tone={e === 'Total' ? 'success' : 'info'}>{e}</Badge></li>)}</ul>
              <Button variant="secondary" className="mt-3" onClick={onCobro}>Ver detalles de cobro</Button></div>
          </div>
        )}
      </Card>
      {modal && <Modal title="Crear plan" onClose={() => setModal(false)}>
        <form noValidate onSubmit={create} className="space-y-4">
          <Field label="Nombre del plan" value={name} onChange={(e) => setName(e.target.value)} error={tried && !name ? 'Escriba un nombre para el plan.' : ''} placeholder="Ej. Fibra Max 500" required />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Velocidad (Mbps)" type="number" value={mbps} onChange={(e) => setMbps(e.target.value)} error={tried && !+mbps ? 'Ingrese una velocidad mayor a 0.' : ''} placeholder="500" required />
            <Field label="Precio mensual (S/)" type="number" value={price} onChange={(e) => setPrice(e.target.value)} error={tried && !+price ? 'Ingrese un precio mayor a 0.' : ''} placeholder="249" required />
          </div>
          <label className="flex items-center gap-3 text-sm"><Toggle label="Plan activo" checked={act} onChange={setAct} />Plan activo y disponible para nuevos clientes</label>
          <div className="flex justify-end gap-2 border-t border-line pt-4"><Button type="button" variant="secondary" onClick={() => setModal(false)}>Cancelar</Button><Button type="submit">Crear plan</Button></div>
        </form></Modal>}
    </div>
  )
}
