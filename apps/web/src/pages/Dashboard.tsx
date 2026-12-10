import { useEffect, useState } from 'react'
import { Card, Icon, PageHeader, Skeleton, useCount, cx } from '../ui'
import { ROLES, money } from '../data'
import type { Cobro, Contrato, Plan, ResumenCobros, Rol } from '../api/types'
import { listarContratos, listarCobros, listarPlanes, resumenCobros } from '../api'

function Kpi({
  label,
  value,
  fmt,
  sub,
  tone,
  back,
}: {
  label: string
  value: number
  fmt?: (n: number) => string
  sub: string
  tone: string
  back: string
}) {
  const v = useCount(value)
  const [f, setF] = useState(false)
  return (
    <button
      onClick={() => setF(!f)}
      aria-label={`${label}: ${fmt ? fmt(value) : value}. Activar para ver detalle`}
      className="flip text-left"
    >
      <div className={cx('flip-inner h-full', f && 'on')}>
        <Card hover className="flip-face h-full p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-muted">{label}</p>
            <span className={cx('size-2.5 rounded-full', tone)} />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums">{fmt ? fmt(v) : v.toLocaleString('es-PE')}</p>
          <p className="mt-1 text-sm text-muted">{sub}</p>
        </Card>
        <Card className="flip-face flip-back grid place-items-center bg-primary/10 p-5 text-center text-sm font-medium">
          {back}
        </Card>
      </div>
    </button>
  )
}

const Bars = ({ data, max }: { data: { l: string; v: number }[]; max: number }) => (
  <div
    className="flex h-44 items-end gap-4"
    role="img"
    aria-label={'Estados de cobro: ' + data.map((d) => `${d.l} ${d.v}`).join(', ')}
  >
    {data.map((d, i) => (
      <div key={d.l} className="flex flex-1 flex-col items-center gap-2">
        <span className="text-sm font-semibold tabular-nums">{d.v.toLocaleString('es-PE')}</span>
        <div className="flex w-full flex-1 items-end">
          <div
            className="anim-bar w-full rounded-sm bg-primary"
            style={{
              height: `${max > 0 ? (d.v / max) * 100 : 0}%`,
              animationDelay: i * 100 + 'ms',
              opacity: 0.55 + (i % 3) * 0.2,
            }}
          />
        </div>
        <span className="text-sm text-muted">{d.l}</span>
      </div>
    ))}
  </div>
)

function Donut({ data }: { data: { l: string; v: number; c: string }[] }) {
  const total = data.reduce((a, b) => a + b.v, 0)
  let acc = 0
  const R = 15.9
  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 36 36" className="size-36 -rotate-90" role="img" aria-label="Distribución por plan">
        {data.map((x) => {
          const p = total > 0 ? (x.v / total) * 100 : 0
          const el = (
            <circle
              key={x.l}
              r={R}
              cx="18"
              cy="18"
              fill="none"
              stroke={x.c}
              strokeWidth="5"
              strokeDasharray={`${Math.max(p - 0.6, 0)} ${100 - Math.max(p - 0.6, 0)}`}
              strokeDashoffset={-acc}
              className="transition-all duration-700 ease-out"
            />
          )
          acc += p
          return el
        })}
      </svg>
      <ul className="space-y-2 text-sm">
        {data.map((x) => (
          <li key={x.l} className="flex items-center gap-2">
            <span className="size-3 rounded-sm" style={{ background: x.c }} />
            {x.l}
            <b className="ml-auto pl-4 tabular-nums">
              {total > 0 ? Math.round((x.v / total) * 100) : 0}%
            </b>
          </li>
        ))}
      </ul>
    </div>
  )
}

const COLORES = ['#93c5fd', '#3b82f6', '#1d4ed8', '#1e40af', '#60a5fa', '#2563eb']

export default function Dashboard({ rol, go }: { rol: Rol; go: (r: string) => void }) {
  const [cargando, setCargando] = useState(true)
  const [resumen, setResumen] = useState<ResumenCobros | null>(null)
  const [cobrosMes, setCobrosMes] = useState<Cobro[]>([])
  const [contratos, setContratos] = useState<Contrato[]>([])
  const [planes, setPlanes] = useState<Plan[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    let vivo = true
    const cargar = async () => {
      const ahora = new Date()
      const periodo = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}`
      try {
        const [r, cobros, ctr, pl] = await Promise.all([
          resumenCobros(),
          listarCobros({ periodo, itemsPorPagina: 100 }),
          listarContratos(0, 200),
          listarPlanes(0, 100),
        ])
        if (!vivo) return
        setResumen(r)
        setCobrosMes(cobros.items)
        setContratos(ctr.items)
        setPlanes(pl.items)
      } catch (err) {
        if (vivo) setError(err instanceof Error ? err.message : 'No se pudieron cargar los indicadores.')
      } finally {
        if (vivo) setCargando(false)
      }
    }
    void cargar()
    return () => {
      vivo = false
    }
  }, [])

  const info = ROLES[rol]
  const quick = (
    [
      ['cobros', 'Cobros', 'card'],
      ['clientes', 'Clientes', 'users'],
      ['reportes', 'Reportes', 'chart'],
      ['config', 'Configuración', 'gear'],
    ] as const
  ).filter((q) => info.nav.includes(q[0]))

  const facturado = cobrosMes.reduce((acc, c) => acc + Number(c.monto), 0)
  const conteoPorPlan = new Map<number, number>()
  for (const ctr of contratos) conteoPorPlan.set(ctr.planId, (conteoPorPlan.get(ctr.planId) ?? 0) + 1)
  const distro = [...conteoPorPlan.entries()]
    .map(([planId, v], i) => {
      const plan = planes.find((p) => p.id === planId)
      return { l: plan ? `${plan.nombre}` : `Plan ${planId}`, v, c: COLORES[i % COLORES.length] }
    })
    .sort((a, b) => b.v - a.v)

  const estados = resumen
    ? [
        { l: 'Pendiente', v: resumen.PENDIENTE },
        { l: 'Parcial', v: resumen.PARCIAL },
        { l: 'Pagado', v: resumen.PAGADO },
        { l: 'Vencido', v: resumen.VENCIDO },
        { l: 'Anulado', v: resumen.ANULADO },
      ]
    : []

  return (
    <div>
      <PageHeader
        title={`Hola, ${info.nombre}`}
        sub={`Panel de ${info.label} · Resumen del sistema de cobranza`}
        api={['GET /cobros/resumen', 'GET /cobros', 'GET /contratos']}
      />
      {error && (
        <div className="mb-4 rounded-md border border-danger bg-danger/10 p-4 text-sm text-danger-fg" role="alert">
          {error}
        </div>
      )}
      {cargando ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
          <Skeleton className="h-64 sm:col-span-2" />
          <Skeleton className="h-64 sm:col-span-2" />
        </div>
      ) : (
        <div className="anim-page space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi
              label="Total de cobros"
              value={resumen?.total ?? 0}
              sub="Registrados en el sistema"
              tone="bg-primary"
              back="Cobros emitidos por todos los periodos."
            />
            <Kpi
              label="Cobros pendientes"
              value={resumen?.PENDIENTE ?? 0}
              sub="Por cobrar"
              tone="bg-warning"
              back="Cobros aún no pagados ni vencidos."
            />
            <Kpi
              label="Cobros vencidos"
              value={resumen?.VENCIDO ?? 0}
              sub="Requieren gestión"
              tone="bg-danger"
              back="Cobros con fecha de vencimiento pasada."
            />
            <Kpi
              label="Facturado del mes"
              value={facturado}
              fmt={money}
              sub="Periodo actual"
              tone="bg-success"
              back="Suma de montos de los cobros del mes en curso."
            />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="mb-4 font-semibold">Cobros por estado</h2>
              {estados.length ? (
                <Bars data={estados} max={Math.max(1, ...estados.map((e) => e.v))} />
              ) : (
                <p className="text-sm text-muted">Sin cobros registrados.</p>
              )}
            </Card>
            <Card className="p-5">
              <h2 className="mb-4 font-semibold">Distribución por plan</h2>
              {distro.length ? (
                <Donut data={distro} />
              ) : (
                <p className="text-sm text-muted">Sin contratos registrados.</p>
              )}
            </Card>
          </div>
          <div>
            <h2 className="mb-3 font-semibold">Accesos rápidos</h2>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {quick.map(([id, l, ic]) => (
                <button
                  key={id}
                  onClick={() => go(id)}
                  className="group flex items-center gap-3 rounded-lg border border-line bg-surface p-4 text-left font-medium shadow-sm transition-all duration-200 ease-out hover:-translate-y-1 hover:shadow-lg"
                >
                  <span className="grid size-10 place-items-center rounded-md bg-primary/10 text-primary-fg">
                    <Icon n={ic} />
                  </span>
                  {l}
                  <Icon
                    n="chev"
                    className="ml-auto size-4 text-muted transition-transform group-hover:translate-x-1"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
