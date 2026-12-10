import { useEffect, useRef, useState } from 'react'
import { Button, Card, Empty, EstadoBadge, Field, Icon, Modal, PageHeader, Progress, Select, TabPanel, Tabs, TableSkeleton, Td, Th, Tr, useLoading, useToast } from '../ui'
import { cobros, money, type Cobro } from '../data'

function PagoModal({ c, onClose }: { c: Cobro; onClose: () => void }) {
  const toast = useToast(); const saldo = c.monto - c.pagado
  const [monto, setMonto] = useState(String(saldo)); const [ref, setRef] = useState(''); const [medio, setMedio] = useState('Transferencia')
  const [file, setFile] = useState(''); const [tried, setTried] = useState(false); const [busy, setBusy] = useState(false)
  const mErr = !+monto ? 'Ingrese el monto recibido.' : +monto > saldo ? `El monto no puede superar el saldo (${money(saldo)}).` : ''
  const rErr = medio !== 'Efectivo' && !ref ? 'Ingrese el número de operación o referencia.' : ''
  return (
    <Modal title="Registrar pago" onClose={onClose}>
      <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); setTried(true); if (mErr || rErr) return; setBusy(true); setTimeout(() => { toast('success', 'Cobro registrado correctamente'); onClose() }, 700) }}>
        <p className="rounded-md bg-surface2 p-3 text-sm">{c.id} · {c.cliente.nombre} · Saldo <b>{money(saldo)}</b></p>
        <Select label="Medio de pago" value={medio} onChange={(e) => setMedio(e.target.value)}><option>Transferencia</option><option>Billetera digital</option><option>Efectivo</option></Select>
        <Field label="Referencia / transacción" value={ref} onChange={(e) => setRef(e.target.value)} error={tried ? rErr : ''} placeholder="Ej. OP-00482913" />
        <Field label="Monto efectivo (S/)" type="number" value={monto} onChange={(e) => setMonto(e.target.value)} error={tried ? mErr : ''} ok={!mErr} />
        <div><span className="mb-1.5 block text-sm font-medium">Comprobante (PDF o imagen)</span>
          <label className="flex cursor-pointer items-center gap-3 rounded-md border-2 border-dashed border-line p-4 text-sm text-muted transition-colors hover:border-primary hover:bg-primary/5 focus-within:border-primary"><Icon n="upload" />{file || 'Arrastre un archivo o haga clic para subirlo'}<input type="file" accept=".pdf,image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0]?.name ?? '')} /></label></div>
        <div className="flex justify-end gap-2 border-t border-line pt-4"><Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button><Button type="submit" loading={busy}>Registrar pago</Button></div>
      </form>
    </Modal>
  )
}

function Detalle({ c, onClose }: { c: Cobro; onClose: () => void }) {
  const toast = useToast(); const [pay, setPay] = useState(false)
  if (pay) return <PagoModal c={c} onClose={() => setPay(false)} />
  const igv = Math.round((c.monto / 1.18) * 0.18 * 100) / 100
  return (
    <Modal title={`Cobro ${c.id}`} onClose={onClose} wide>
      <div className="grid gap-6 md:grid-cols-2">
        <div><h3 className="mb-2 text-sm font-semibold">Desglose de montos</h3>
          <dl className="space-y-2 text-sm">{[['Cliente', c.cliente.nombre], ['Plan', c.cliente.plan.nombre], ['Subtotal', money(+(c.monto - igv).toFixed(2))], ['IGV (18%)', money(igv)], ['Total', money(c.monto)], ['Pagado', money(c.pagado)], ['Saldo', money(c.monto - c.pagado)]].map(([k, v]) => <div key={k} className="flex justify-between border-b border-line pb-1.5"><dt className="text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
          <p className="mt-3 flex items-center gap-2 text-sm">Estado <EstadoBadge e={c.estado} /> · Vence {c.venc}</p></div>
        <div><h3 className="mb-2 text-sm font-semibold">Historial de pagos</h3>
          {c.pagado ? <ul className="rounded-md border border-line text-sm"><li className="flex justify-between p-3"><span>{money(c.pagado)} · Transferencia<br /><span className="text-muted">OP-00481{c.id.slice(-3)} · 2024-12-0{c.cliente.venc % 8 + 1}</span></span><Icon n="check" className="text-success-fg" /></li></ul> : <p className="rounded-md bg-surface2 p-4 text-sm text-muted">Aún no se registran pagos para este cobro.</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button icon="card" disabled={c.estado === 'Total'} onClick={() => setPay(true)}>Registrar pago parcial</Button>
            <Button variant="secondary" icon="send" onClick={() => toast('success', 'Recibo reenviado a ' + c.cliente.email)}>Reenviar recibo</Button>
            <Button variant="danger" onClick={() => toast('warning', 'Servicio en proceso de suspensión para ' + c.cliente.nombre)}>Suspender servicio</Button>
          </div></div>
      </div>
      <p className="mt-5"><code className="rounded-sm bg-surface2 px-2 py-0.5 text-xs text-muted">GET /cobros/:id · POST /cobros/:id/pagos · PUT /cobros/:id/estado</code></p>
    </Modal>
  )
}

function Generar() {
  const toast = useToast(); const [mes, setMes] = useState('2025-01'); const [p, setP] = useState<number | undefined>(); const [done, setDone] = useState<string[]>(['2024-12'])
  const [confirm, setConfirm] = useState(false); const t = useRef<number>(undefined)
  useEffect(() => () => clearInterval(t.current), [])
  const dup = done.includes(mes)
  const run = () => { setConfirm(false); setP(0); t.current = window.setInterval(() => setP((v) => { const n = (v ?? 0) + 8; if (n >= 100) { clearInterval(t.current); setDone((d) => [...d, mes]); toast('success', 'Cobros generados correctamente: 1,842 registros'); return 100 } return n }), 200) }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="p-5 space-y-4"><h2 className="font-semibold">Generar cobros mensuales</h2>
        <div className="grid grid-cols-2 gap-4"><Field label="Mes y año" type="month" value={mes} onChange={(e) => { setMes(e.target.value); setP(undefined) }} /></div>
        {dup && <p role="alert" className="flex items-center gap-2 rounded-md bg-warning/15 p-3 text-sm text-warning-fg"><Icon n="warn" className="size-4 shrink-0" />Los cobros de este mes ya fueron generados. La operación es idempotente: no se duplicarán.</p>}
        {p !== undefined && <div><div className="mb-1 flex justify-between text-sm"><span>{p < 100 ? 'Generando cobros…' : 'Generación completa'}</span><b>{p}%</b></div><Progress value={p} label="Progreso de generación" /></div>}
        <Button icon="layers" disabled={p !== undefined && p < 100} onClick={() => (dup ? setConfirm(true) : run())}>Generar cobros</Button></Card>
      <Card className="p-5"><h2 className="mb-3 font-semibold">Vista previa de totales</h2>
        <dl className="space-y-3 text-sm">{[['Contratos activos', '1,800'], ['Cobros a generar', '1,842'], ['Planes 100 / 200 / 300 Mbps', '612 / 748 / 402'], ['Total a facturar', money(385000)]].map(([k, v]) => <div key={k} className="flex justify-between border-b border-line pb-2"><dt className="text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
        <p className="mt-4"><code className="rounded-sm bg-surface2 px-2 py-0.5 text-xs text-muted">POST /cobros</code></p></Card>
      {confirm && <Modal title="Cobro duplicado" onClose={() => setConfirm(false)}><p className="mb-5">Cobro duplicado, ¿desea continuar? Solo se crearán los cobros faltantes.</p><div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setConfirm(false)}>Cancelar</Button><Button onClick={run}>Continuar</Button></div></Modal>}
    </div>
  )
}

export default function Cobros({ initial }: { initial?: boolean }) {
  const [tab, setTab] = useState('lista'); const [est, setEst] = useState(''); const [fecha, setFecha] = useState('')
  const [sel, setSel] = useState<Cobro | null>(initial ? cobros[1] : null)
  const loading = useLoading(500, est + fecha + tab)
  const rows = cobros.filter((c) => (!est || c.estado === est) && (!fecha || c.venc === fecha))
  return (
    <div>
      <PageHeader title="Cobros y pagos" sub="Genere cobros, registre pagos y gestione la cartera." api={['GET /cobros', 'POST /cobros', 'POST /cobros/:id/pagos']} />
      <Tabs tabs={[{ id: 'lista', label: 'Lista de cobros' }, { id: 'generar', label: 'Generar cobros' }]} value={tab} onChange={setTab} />
      <TabPanel k={tab}>
        {tab === 'generar' ? <Generar /> : (
          <Card>
            <div className="grid gap-3 p-4 sm:grid-cols-3"><Select label="Estado" value={est} onChange={(e) => setEst(e.target.value)}><option value="">Todos</option>{['Pendiente', 'Parcial', 'Total', 'Vencido'].map((s) => <option key={s}>{s}</option>)}</Select>
              <Field label="Fecha de vencimiento" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /><div className="flex items-end"><Button variant="secondary" className="w-full" onClick={() => { setEst(''); setFecha('') }}>Limpiar filtros</Button></div></div>
            {loading ? <TableSkeleton /> : rows.length === 0 ? <Empty title="Sin cobros para mostrar" text="No hay cobros con esos filtros. Pruebe con otro estado o fecha." action="Generar cobros" onAction={() => setTab('generar')} /> : (
              <div className="overflow-x-auto"><table className="w-full min-w-[800px]"><thead className="bg-surface2"><tr><Th>Cobro ID</Th><Th>Cliente</Th><Th>Plan</Th><Th>Monto</Th><Th>Vencimiento</Th><Th>Estado</Th><Th className="text-right">Acciones</Th></tr></thead>
                <tbody>{rows.map((c) => <Tr key={c.id}><Td className="font-mono text-xs">{c.id}</Td><Td className="font-medium">{c.cliente.nombre}</Td><Td>{c.cliente.plan.mbps} Mbps</Td><Td>{money(c.monto)}</Td><Td>{c.venc}</Td><Td><EstadoBadge e={c.estado} /></Td><Td className="text-right"><Button variant="ghost" onClick={() => setSel(c)}>Ver detalle</Button></Td></Tr>)}</tbody></table></div>
            )}
          </Card>
        )}
      </TabPanel>
      {sel && <Detalle c={sel} onClose={() => setSel(null)} />}
    </div>
  )
}
