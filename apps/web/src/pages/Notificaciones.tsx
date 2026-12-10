import { useState } from 'react'
import { Badge, Button, Card, EstadoBadge, Icon, PageHeader, Select, TabPanel, Tabs, Td, Th, Toggle, Tr, cx, useToast } from '../ui'
import { envios } from '../data'

export default function Notificaciones({ demo, setDemo }: { demo: boolean; setDemo: (v: boolean) => void }) {
  const [tab, setTab] = useState('config'); const toast = useToast()
  const [on, setOn] = useState(true); const [days, setDays] = useState<number[]>([3, 7]); const [email, setEmail] = useState(true); const [sms, setSms] = useState(false)
  const [show, setShow] = useState(false); const [testing, setTesting] = useState(false)
  const dayOpts = [[15, '15 días antes'], [7, '7 días antes'], [3, '3 días antes'], [0, 'El día que vence']] as const
  const test = () => { setTesting(true); setTimeout(() => { setTesting(false); demo ? toast('success', 'Correo de prueba enviado al emulador SES') : toast('error', 'SES no disponible - intente nuevamente') }, 1100) }
  return (
    <div>
      <PageHeader title="Recordatorios y notificaciones" sub="Reduzca la mora avisando a sus clientes a tiempo." api={['GET /recordatorios', 'POST /recordatorios/configurar', 'GET /notificaciones/test']} />
      <Tabs tabs={[{ id: 'config', label: 'Configuración' }, { id: 'hist', label: 'Historial de envíos' }, { id: 'ses', label: 'Panel SES (demo M8)' }]} value={tab} onChange={setTab} />
      <TabPanel k={tab}>
        {tab === 'config' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="space-y-5 p-5">
              <div className="flex items-center justify-between"><div><h2 className="font-semibold">Recordatorios automáticos</h2><p className="text-sm text-muted">{on ? 'Activados' : 'Desactivados'}</p></div><Toggle label="Activar recordatorios" checked={on} onChange={setOn} /></div>
              <fieldset disabled={!on} className="space-y-3 disabled:opacity-50"><legend className="mb-2 text-sm font-medium">Enviar</legend>
                {dayOpts.map(([d, l]) => <label key={d} className="flex items-center gap-3"><input type="checkbox" className="size-4 accent-primary" checked={days.includes(d)} onChange={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])} />{l}</label>)}</fieldset>
              <fieldset disabled={!on} className="space-y-3 disabled:opacity-50"><legend className="mb-2 text-sm font-medium">Canal</legend>
                <label className="flex items-center gap-3"><input type="checkbox" className="size-4 accent-primary" checked={email} onChange={(e) => setEmail(e.target.checked)} />Correo electrónico</label>
                <label className="flex items-center gap-3"><input type="checkbox" className="size-4 accent-primary" checked={sms} onChange={(e) => setSms(e.target.checked)} />SMS (opcional)</label></fieldset>
              <Button onClick={() => toast('success', 'Recordatorios configurados correctamente')}>Guardar configuración</Button>
            </Card>
            <Card className="p-5"><h2 className="mb-3 font-semibold">Vista previa de la plantilla</h2>
              <div className="rounded-md border border-line bg-surface2 p-4 text-sm leading-relaxed"><p className="font-semibold">Asunto: Su recibo de internet vence en {days.length ? Math.max(...days) || 'hoy' : 3} días</p>
                <p className="mt-3">Hola María,</p><p className="mt-2">Le recordamos que su cobro de <b>S/ 129.00</b> del plan <b>Fibra Plus 200</b> vence el <b>10/12/2024</b>. Pague por transferencia o billetera digital y evite la suspensión del servicio.</p><p className="mt-2 text-muted">— Equipo NetAndes Telecom</p></div></Card>
          </div>
        )}
        {tab === 'hist' && (
          <Card className="overflow-x-auto"><table className="w-full min-w-[760px]"><thead className="bg-surface2"><tr><Th>Cliente</Th><Th>Canal</Th><Th>Tipo</Th><Th>Fecha de envío</Th><Th>Estado</Th><Th>Log</Th></tr></thead>
            <tbody>{envios.map((e) => <Tr key={e.id}><Td className="font-medium">{e.cliente}</Td><Td>{e.canal}</Td><Td>{e.tipo}</Td><Td>{e.fecha}</Td><Td><EstadoBadge e={e.estado} /></Td><Td className={cx('font-mono text-xs', e.estado !== 'Enviado' && 'text-danger-fg')}>{e.log}</Td></Tr>)}</tbody></table></Card>
        )}
        {tab === 'ses' && (
          <div className="space-y-4">
            <div className={cx('flex flex-wrap items-center gap-3 rounded-lg border p-4', demo ? 'border-warning bg-warning/10' : 'border-success bg-success/10')}>
              <Icon n="server" /><div className="flex-1"><p className="font-semibold">{demo ? 'Modo emulator activo' : 'Modo real (AWS)'}</p><p className="text-sm text-muted">{demo ? 'S3 y SESv2 apuntan a localhost:4566. Ningún correo sale realmente.' : 'Se usan credenciales reales de AWS SES.'}</p></div>
              <span className="text-sm font-medium">Emulador</span><Toggle label="Cambiar entre modo real y emulador" checked={demo} onChange={(v) => { setDemo(v); toast('warning', v ? 'Modo emulator activado' : 'Modo real activado') }} />
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              <Card className="p-5"><p className="text-sm text-muted">Estado del servicio</p><p className="mt-1 flex items-center gap-2 text-lg font-semibold"><span className="size-2.5 rounded-full bg-success" />SESv2 {demo ? 'emulado' : 'operativo'}</p></Card>
              <Card className="p-5"><p className="text-sm text-muted">Enviados hoy</p><p className="mt-1 text-lg font-semibold">128 <span className="text-sm font-normal text-muted">/ 200 cuota</span></p></Card>
              <Card className="p-5"><p className="text-sm text-muted">Tasa de rebote</p><p className="mt-1 text-lg font-semibold">1.6%</p></Card>
            </div>
            <Card className="space-y-4 p-5"><h2 className="font-semibold">Credenciales {demo && <Badge tone="warning">Valores de prueba</Badge>}</h2>
              {[['AWS_ACCESS_KEY_ID', 'test-access-key-id'], ['AWS_SECRET_ACCESS_KEY', 'test-secret-access-key']].map(([k, v]) => <div key={k} className="flex items-center gap-2"><code className="w-56 shrink-0 truncate text-xs text-muted">{k}</code><input readOnly aria-label={k} type={show ? 'text' : 'password'} value={v} className="min-h-10 flex-1 rounded-md border border-line bg-surface2 px-3 font-mono text-sm" /></div>)}
              <div className="flex flex-wrap gap-2"><Button variant="secondary" icon={show ? 'eyeoff' : 'eye'} onClick={() => setShow(!show)}>{show ? 'Ocultar secretos' : 'Mostrar secretos'}</Button><Button icon="send" loading={testing} onClick={test}>Enviar correo de prueba</Button></div>
            </Card>
          </div>
        )}
      </TabPanel>
    </div>
  )
}
