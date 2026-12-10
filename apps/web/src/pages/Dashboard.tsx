import { useState } from 'react'
import { Card, Icon, PageHeader, Skeleton, useCount, useLoading, cx } from '../ui'
import { money, roles, type Rol } from '../data'

function Kpi({ label, value, fmt, sub, tone, back }: { label: string; value: number; fmt?: (n: number) => string; sub: string; tone: string; back: string }) {
  const v = useCount(value)
  const [f, setF] = useState(false)
  return (
    <button onClick={() => setF(!f)} aria-label={`${label}: ${fmt ? fmt(value) : value}. Activar para ver detalle`} className="flip text-left">
      <div className={cx('flip-inner h-full', f && 'on')}>
        <Card hover className="flip-face h-full p-5">
          <div className="flex items-center justify-between"><p className="text-sm font-medium text-muted">{label}</p><span className={cx('size-2.5 rounded-full', tone)} /></div>
          <p className="mt-2 text-3xl font-bold tabular-nums">{fmt ? fmt(v) : v.toLocaleString('es-PE')}</p>
          <p className="mt-1 text-sm text-muted">{sub}</p>
        </Card>
        <Card className="flip-face flip-back grid place-items-center bg-primary/10 p-5 text-center text-sm font-medium">{back}</Card>
      </div>
    </button>
  )
}
const Bars = ({ data, max }: { data: { l: string; v: number }[]; max: number }) => (
  <div className="flex h-44 items-end gap-4" role="img" aria-label={'Cobros: ' + data.map((d) => `${d.l} ${d.v}`).join(', ')}>
    {data.map((d, i) => (
      <div key={d.l} className="flex flex-1 flex-col items-center gap-2">
        <span className="text-sm font-semibold tabular-nums">{d.v.toLocaleString('es-PE')}</span>
        <div className="flex w-full flex-1 items-end"><div className="anim-bar w-full rounded-sm bg-primary" style={{ height: (d.v / max) * 100 + '%', animationDelay: i * 100 + 'ms', opacity: 0.55 + i * 0.22 }} /></div>
        <span className="text-sm text-muted">{d.l}</span>
      </div>
    ))}
  </div>
)
function Donut() {
  const d = [{ l: '100 Mbps', v: 612, c: '#93c5fd' }, { l: '200 Mbps', v: 748, c: '#3b82f6' }, { l: '300 Mbps', v: 402, c: '#1d4ed8' }]
  const tot = d.reduce((a, b) => a + b.v, 0); let acc = 0; const R = 15.9
  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 36 36" className="size-36 -rotate-90" role="img" aria-label="Distribución por plan">
        {d.map((x) => { const p = (x.v / tot) * 100; const el = <circle key={x.l} r={R} cx="18" cy="18" fill="none" stroke={x.c} strokeWidth="5" strokeDasharray={`${p - 0.6} ${100 - p + 0.6}`} strokeDashoffset={-acc} className="transition-all duration-700 ease-out" />; acc += p; return el })}
      </svg>
      <ul className="space-y-2 text-sm">{d.map((x) => <li key={x.l} className="flex items-center gap-2"><span className="size-3 rounded-sm" style={{ background: x.c }} />{x.l}<b className="ml-auto pl-4 tabular-nums">{Math.round((x.v / tot) * 100)}%</b></li>)}</ul>
    </div>
  )
}
const mora = [['Comas', 4.1], ['Independencia', 3.2], ['Los Olivos', 2.4], ['San Martín de Porres', 1.9], ['Puente Piedra', 1.6], ['Carabayllo', 1.1]] as const

export default function Dashboard({ rol, go }: { rol: Rol; go: (r: string) => void }) {
  const loading = useLoading(800)
  const quick = [['cobros', 'Cobros', 'card'], ['clientes', 'Clientes', 'users'], ['reportes', 'Reportes', 'chart'], ['config', 'Configuración', 'gear']].filter((q) => roles[rol].nav.includes(q[0]))
  const focus = { cobranza: 'Hoy tiene 45 cobros pendientes por gestionar.', admin: 'Todos los servicios operan con normalidad.', gerencia: 'La mora bajó 0.3 puntos frente al mes anterior.', auditor: 'Revise la bitácora de eventos del mes en Reportes.' }[rol]
  return (
    <div>
      <PageHeader title={`Hola, ${roles[rol].nombre.split(' ')[0]}`} sub={`Panel de ${roles[rol].label} · ${focus}`} api={['GET /health', 'GET /auth/me', 'GET /cobros']} />
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}<Skeleton className="h-64 sm:col-span-2" /><Skeleton className="h-64 sm:col-span-2" /></div>
      ) : (
        <div className="anim-page space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Total cobros del mes" value={1842} sub="Diciembre 2024" tone="bg-primary" back="1,842 cobros generados el 01/12 por el lote automático." />
            <Kpi label="Cobros pendientes" value={45} sub="2.4% del total" tone="bg-warning" back="45 pendientes: 28 por vencer, 17 vencidos." />
            <Kpi label="Ingresos recurrentes" value={385000} fmt={money} sub="+3.1% vs. noviembre" tone="bg-success" back="MRR calculado sobre contratos activos." />
            <Kpi label="Mora actual" value={24} fmt={(n) => (n / 10).toFixed(1) + '%'} sub="S/ 9,240 en riesgo" tone="bg-danger" back="Mora a más de 30 días: 1.1%. Mora total: 2.4%." />
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="p-5"><h2 className="mb-4 font-semibold">Distribución por plan</h2><Donut /></Card>
            <Card className="p-5"><h2 className="mb-4 font-semibold">Evolución de cobros (3 meses)</h2><Bars max={2000} data={[{ l: 'Oct', v: 1790 }, { l: 'Nov', v: 1815 }, { l: 'Dic', v: 1842 }]} /></Card>
            <Card className="p-5"><h2 className="mb-4 font-semibold">Morosidad por distrito</h2>
              <ul className="space-y-3">{mora.map(([d, v], i) => <li key={d} className="text-sm"><div className="mb-1 flex justify-between"><span>{d}</span><b className="tabular-nums">{v}%</b></div><div className="h-2 rounded-full bg-surface2"><div className={cx('anim-barx h-2 rounded-full', v > 3 ? 'bg-danger' : v > 2 ? 'bg-warning' : 'bg-success')} style={{ width: (v / 4.5) * 100 + '%', animationDelay: i * 80 + 'ms' }} /></div></li>)}</ul>
            </Card>
          </div>
          <div>
            <h2 className="mb-3 font-semibold">Accesos rápidos</h2>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{quick.map(([id, l, ic]) => <button key={id} onClick={() => go(id)} className="group flex items-center gap-3 rounded-lg border border-line bg-surface p-4 text-left font-medium shadow-sm transition-all duration-200 ease-out hover:-translate-y-1 hover:shadow-lg"><span className="grid size-10 place-items-center rounded-md bg-primary/10 text-primary-fg"><Icon n={ic} /></span>{l}<Icon n="chev" className="ml-auto size-4 text-muted transition-transform group-hover:translate-x-1" /></button>)}</div>
          </div>
        </div>
      )}
    </div>
  )
}
