import { useState } from 'react'
import { Button, Card, Field, PageHeader, Select, TabPanel, Tabs, Td, Th, Tr, Card as C, useToast } from '../ui'
import { auditoria, money } from '../data'

export default function Reportes() {
  const [tab, setTab] = useState('cobros'); const toast = useToast(); const [accion, setAccion] = useState(''); const [user, setUser] = useState('')
  const rows = auditoria.filter((a) => (!accion || a.accion === accion) && (!user || a.usuario === user))
  const exp = (f: string) => toast('success', `Exportación ${f} generada correctamente`)
  return (
    <div>
      <PageHeader title="Reportes y auditoría" sub="Resumen ejecutivo y trazabilidad de operaciones." api={['GET /cobros', 'GET /auth/me']} />
      <Tabs tabs={[{ id: 'cobros', label: 'Reporte mensual de cobros' }, { id: 'audit', label: 'Bitácora de auditoría' }]} value={tab} onChange={setTab} />
      <TabPanel k={tab}>
        {tab === 'cobros' ? (
          <div className="space-y-4">
            <Card className="grid gap-3 p-4 sm:grid-cols-4"><Field label="Desde" type="date" defaultValue="2024-12-01" /><Field label="Hasta" type="date" defaultValue="2024-12-31" />
              <div className="flex items-end"><Button variant="secondary" icon="download" className="w-full" onClick={() => exp('CSV')}>Exportar CSV</Button></div><div className="flex items-end"><Button icon="download" className="w-full" onClick={() => exp('Excel')}>Exportar Excel</Button></div></Card>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[['Facturado', money(385000)], ['Recaudado', money(341250)], ['Pendiente', money(34510)], ['Recaudación', '88.6%']].map(([k, v]) => <Card key={k} hover className="p-5"><p className="text-sm text-muted">{k}</p><p className="mt-1 text-2xl font-bold">{v}</p></Card>)}</div>
            <C className="p-5"><h2 className="mb-2 font-semibold">Resumen ejecutivo</h2><p className="leading-relaxed text-muted">Diciembre cerró con 1,842 cobros emitidos y una recaudación del 88.6%. La mora se ubica en 2.4%, concentrada en Comas e Independencia. Se recomienda reforzar el recordatorio de 3 días antes en esos distritos.</p></C>
          </div>
        ) : (
          <Card>
            <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
              <Select label="Usuario" value={user} onChange={(e) => setUser(e.target.value)}><option value="">Todos</option>{[...new Set(auditoria.map((a) => a.usuario))].map((u) => <option key={u}>{u}</option>)}</Select>
              <Select label="Acción" value={accion} onChange={(e) => setAccion(e.target.value)}><option value="">Todas</option>{['Crear cliente', 'Generar cobro', 'Registrar pago', 'Cambiar estado'].map((u) => <option key={u}>{u}</option>)}</Select>
              <Select label="Entidad"><option>Todas</option><option>Cliente</option><option>Cobro</option><option>Plan</option></Select>
              <Field label="Desde" type="date" /><Field label="Hasta" type="date" />
            </div>
            <div className="flex justify-end px-4 pb-3"><Button variant="secondary" icon="download" onClick={() => exp('de bitácora')}>Exportar log</Button></div>
            <div className="overflow-x-auto"><table className="w-full min-w-[720px]"><thead className="bg-surface2"><tr><Th>Fecha</Th><Th>Usuario</Th><Th>Acción</Th><Th>Entidad</Th><Th>IP</Th></tr></thead>
              <tbody>{rows.map((a) => <Tr key={a.id}><Td>{a.fecha}</Td><Td className="font-medium">{a.usuario}</Td><Td>{a.accion}</Td><Td>{a.entidad}</Td><Td className="font-mono text-xs">{a.ip}</Td></Tr>)}</tbody></table></div>
          </Card>
        )}
      </TabPanel>
    </div>
  )
}
