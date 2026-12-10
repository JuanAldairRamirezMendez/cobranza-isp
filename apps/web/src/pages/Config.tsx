import { useState } from 'react'
import { Badge, Button, Card, Field, PageHeader, Progress, TabPanel, Tabs, Toggle, useToast } from '../ui'
import { roles, type Rol } from '../data'

export default function Config({ rol, demo }: { rol: Rol; demo: boolean }) {
  const [tab, setTab] = useState('perfil'); const toast = useToast(); const u = roles[rol]
  const [mfa, setMfa] = useState(false); const [np, setNp] = useState(''); const [tried, setTried] = useState(false)
  const admin = rol === 'admin'
  const perms = ['Clientes', 'Cobros', 'Reportes', 'Config.']
  const matrix: Record<Rol, boolean[]> = { cobranza: [true, true, false, false], admin: [true, true, true, true], gerencia: [false, true, true, false], auditor: [false, false, true, false] }
  return (
    <div>
      <PageHeader title="Configuración" sub="Su perfil y los ajustes del sistema." api={['GET /auth/me', 'GET /auth/roles']} />
      <Tabs tabs={[{ id: 'perfil', label: 'Mi perfil' }, ...(admin ? [{ id: 'sistema', label: 'Ajustes del sistema' }] : [])]} value={tab} onChange={setTab} />
      <TabPanel k={tab}>
        {tab === 'perfil' ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="space-y-4 p-5"><h2 className="font-semibold">Datos personales</h2><Field label="Nombre" defaultValue={u.nombre} /><Field label="Correo" defaultValue={u.email} type="email" /><Badge tone="info">{u.label}</Badge><div><Button onClick={() => toast('success', 'Perfil actualizado correctamente')}>Guardar cambios</Button></div></Card>
            <Card className="space-y-4 p-5"><h2 className="font-semibold">Cambiar contraseña</h2><Field label="Contraseña actual" type="password" /><Field label="Nueva contraseña" type="password" value={np} onChange={(e) => setNp(e.target.value)} error={tried && np.length < 8 ? 'Use al menos 8 caracteres.' : ''} ok={np.length >= 8} /><Button onClick={() => { setTried(true); if (np.length >= 8) toast('success', 'Contraseña actualizada correctamente') }}>Actualizar contraseña</Button></Card>
            <Card className="p-5 lg:col-span-2"><h2 className="mb-3 font-semibold">Sesiones activas</h2>
              <ul className="divide-y divide-line text-sm">{[['Chrome · Windows · Lima', 'Esta sesión', true], ['Safari · iPhone · Lima', 'Hace 2 h', false]].map(([d, t, c]) => <li key={d as string} className="flex items-center justify-between py-3"><span>{d}<br /><span className="text-muted">{t}</span></span>{!c && <Button variant="secondary" onClick={() => toast('success', 'Sesión cerrada')}>Cerrar sesión</Button>}</li>)}</ul></Card>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="overflow-x-auto p-5 lg:col-span-2"><h2 className="mb-3 font-semibold">Roles y permisos</h2>
              <table className="w-full min-w-[480px] text-sm"><thead><tr className="text-left text-muted"><th className="py-2">Rol</th>{perms.map((p) => <th key={p}>{p}</th>)}</tr></thead>
                <tbody>{(Object.keys(matrix) as Rol[]).map((r) => <tr key={r} className="border-t border-line"><td className="py-2.5 font-medium">{roles[r].label}</td>{matrix[r].map((v, i) => <td key={i}>{v ? <Badge tone="success">Sí</Badge> : <Badge>No</Badge>}</td>)}</tr>)}</tbody></table></Card>
            <Card className="space-y-4 p-5"><h2 className="font-semibold">Autenticación multifactor</h2><div className="flex items-center justify-between"><span>Exigir MFA a todos los usuarios</span><Toggle label="MFA obligatorio" checked={mfa} onChange={(v) => { setMfa(v); toast('success', v ? 'MFA activado' : 'MFA desactivado') }} /></div></Card>
            <Card className="space-y-3 p-5"><h2 className="font-semibold">Presupuestos y alertas</h2><div className="flex justify-between text-sm"><span>Gasto AWS del mes</span><b>US$ 42 / 100</b></div><Progress value={42} label="Presupuesto AWS consumido" /><Field label="Alertar al llegar a (US$)" type="number" defaultValue={80} /></Card>
            <Card className="space-y-3 p-5 lg:col-span-2"><h2 className="font-semibold">Integraciones</h2>
              <ul className="divide-y divide-line text-sm">{[['RabbitMQ', 'amqp://localhost:5672 · 3 colas', 'success', 'Conectado'], ['PostgreSQL', 'clientes, cobranza, notificaciones', 'success', 'Conectado'], ['AWS (SESv2 / S3)', demo ? 'Emulador localhost:4566 · claves de prueba' : 'Credenciales reales', demo ? 'warning' : 'success', demo ? 'Emulator' : 'Real']].map(([n, d, t, s]) => <li key={n} className="flex items-center justify-between py-3"><span><b>{n}</b><br /><span className="text-muted">{d}</span></span><Badge tone={t as 'success'}>{s}</Badge></li>)}</ul></Card>
          </div>
        )}
      </TabPanel>
    </div>
  )
}
