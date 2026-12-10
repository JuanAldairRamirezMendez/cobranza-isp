import { useEffect, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  Empty,
  EstadoBadge,
  Field,
  Icon,
  Modal,
  PageHeader,
  Select,
  TabPanel,
  Tabs,
  TableSkeleton,
  Td,
  Th,
  Tr,
  useToast,
} from '../ui'
import { ESTADO_LABEL, estadoLegible, fechaCorta, money } from '../data'
import type { Cobro, Contrato, EstadoCobro, MedioPago, Pago, Plan, Rol } from '../api/types'
import {
  generarCobros,
  listarCobros,
  listarContratos,
  listarPagosDeCobro,
  listarPlanes,
  registrarPago,
} from '../api'

const TAM = 10

const MEDIOS: { id: MedioPago; label: string }[] = [
  { id: 'EFECTIVO', label: 'Efectivo' },
  { id: 'TRANSFERENCIA', label: 'Transferencia' },
  { id: 'YAPE', label: 'Yape' },
  { id: 'PLIN', label: 'Plin' },
  { id: 'TARJETA', label: 'Tarjeta' },
  { id: 'OTRO', label: 'Otro' },
]

const medioLabel = (m: string): string => MEDIOS.find((x) => x.id === m)?.label ?? m

const totalPagado = (pagos: Pago[]): number =>
  pagos.reduce((acc, p) => acc + Number(p.monto), 0)

function PagoForm({
  cobro,
  saldo,
  onDone,
}: {
  cobro: Cobro
  saldo: number
  onDone: () => void
}) {
  const toast = useToast()
  const [monto, setMonto] = useState(saldo.toFixed(2))
  const [medio, setMedio] = useState<MedioPago>('TRANSFERENCIA')
  const [ref, setRef] = useState('')
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)

  const mErr = !+monto
    ? 'Ingrese el monto recibido.'
    : +monto <= 0
      ? 'El monto debe ser mayor a cero.'
      : +monto > saldo
        ? `El monto no puede superar el saldo (${money(saldo)}).`
        : ''

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (mErr) return
    setBusy(true)
    try {
      await registrarPago({ cobroId: cobro.id, monto: +monto, medioPago: medio, referencia: ref || undefined })
      toast('success', 'Pago registrado correctamente')
      setMonto('')
      setRef('')
      onDone()
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'No se pudo registrar el pago')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form noValidate onSubmit={enviar} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Medio de pago" value={medio} onChange={(e) => setMedio(e.target.value as MedioPago)}>
          {MEDIOS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </Select>
        <Field
          label="Monto recibido (S/)"
          type="number"
          step="0.01"
          value={monto}
          onChange={(e) => setMonto(e.target.value)}
          error={tried ? mErr : ''}
          ok={!mErr && !!monto}
          required
        />
        <Field
          className="sm:col-span-2"
          label="Referencia / número de operación"
          value={ref}
          onChange={(e) => setRef(e.target.value)}
          placeholder="Ej. OP-00482913"
          hint="Opcional, pero recomendable para conciliar pagos."
        />
      </div>
      <div className="flex justify-end">
        <Button type="submit" icon="card" loading={busy}>
          Registrar pago
        </Button>
      </div>
    </form>
  )
}

function Detalle({
  cobro,
  puedePagar,
  onClose,
  onUpdated,
}: {
  cobro: Cobro
  puedePagar: boolean
  onClose: () => void
  onUpdated: () => void
}) {
  const [pagos, setPagos] = useState<Pago[] | null>(null)
  const [error, setError] = useState('')

  const cargar = () => {
    listarPagosDeCobro(cobro.id)
      .then(setPagos)
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar el historial de pagos.'))
  }

  useEffect(() => {
    cargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cobro.id])

  const monto = Number(cobro.monto)
  const pagado = pagos ? totalPagado(pagos) : 0
  const saldo = Math.max(0, monto - pagado)
  const puedeRegistrar =
    puedePagar && saldo > 0 && cobro.estado !== 'PAGADO' && cobro.estado !== 'ANULADO'

  const datos: [string, string][] = [
    ['Cliente', cobro.contrato.cliente?.nombres ?? '—'],
    ['Documento', cobro.contrato.cliente?.documento ?? '—'],
    ['Plan', cobro.contrato.plan?.nombre ?? `Plan ${cobro.contrato.planId}`],
    ['Periodo', cobro.periodo],
    ['Vencimiento', fechaCorta(cobro.fechaVencimiento)],
    ['Monto total', money(monto)],
    ['Pagado', money(pagado)],
    ['Saldo', money(saldo)],
  ]

  return (
    <Modal title={`Cobro #${cobro.id}`} onClose={onClose} wide>
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-semibold">Detalle del cobro</h3>
          <dl className="space-y-2 text-sm">
            {datos.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-line pb-1.5">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 flex items-center gap-2 text-sm">
            Estado <EstadoBadge e={estadoLegible(cobro.estado)} />
          </p>
          {error && (
            <p className="mt-3 rounded-md bg-danger/10 p-3 text-sm text-danger-fg" role="alert">
              {error}
            </p>
          )}
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold">Historial de pagos</h3>
          {pagos === null ? (
            <p className="text-sm text-muted">Cargando pagos…</p>
          ) : pagos.length === 0 ? (
            <p className="rounded-md bg-surface2 p-4 text-sm text-muted">
              Aún no se registran pagos para este cobro.
            </p>
          ) : (
            <ul className="divide-y divide-line rounded-md border border-line text-sm">
              {pagos.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 p-3">
                  <span>
                    <b>{money(p.monto)}</b>
                    <br />
                    <span className="text-muted">
                      {medioLabel(p.medioPago)}
                      {p.referencia ? ` · ${p.referencia}` : ''}
                    </span>
                  </span>
                  <span className="whitespace-nowrap text-xs text-muted">{fechaCorta(p.fecha)}</span>
                </li>
              ))}
            </ul>
          )}
          {puedeRegistrar ? (
            <div className="mt-4 border-t border-line pt-4">
              <h4 className="mb-3 text-sm font-semibold">Registrar nuevo pago</h4>
              <PagoForm
                cobro={cobro}
                saldo={saldo}
                onDone={() => {
                  cargar()
                  onUpdated()
                }}
              />
            </div>
          ) : (
            !puedePagar && (
              <p className="mt-4 rounded-md bg-surface2 p-3 text-sm text-muted">
                Su rol permite consultar cobros, pero no registrar pagos.
              </p>
            )
          )}
        </div>
      </div>
    </Modal>
  )
}

function Generar({ onGenerated }: { onGenerated: (periodo: string) => void }) {
  const toast = useToast()
  const ahora = new Date()
  const [periodo, setPeriodo] = useState(
    `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}`,
  )
  const [contratos, setContratos] = useState<Contrato[]>([])
  const [planes, setPlanes] = useState<Plan[]>([])
  const [busy, setBusy] = useState(false)
  const [resultado, setResultado] = useState<{ generados: number; omitidos: number; errores: string[] } | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let vivo = true
    Promise.all([listarContratos(0, 200, 'ACTIVO'), listarPlanes(0, 100)])
      .then(([ctr, pl]) => {
        if (!vivo) return
        setContratos(ctr.items)
        setPlanes(pl.items)
      })
      .catch(() => {
        /* la vista previa es informativa; la generación valida por sí sola */
      })
    return () => {
      vivo = false
    }
  }, [])

  const precios = new Map(planes.map((p) => [p.id, Number(p.precioMensual)]))
  const totalPrevisto = contratos.reduce((acc, c) => acc + (precios.get(c.planId) ?? 0), 0)

  const generar = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!/^\d{4}-\d{2}$/.test(periodo)) {
      setError('Indique un periodo válido en formato AAAA-MM.')
      return
    }
    setBusy(true)
    try {
      const r = await generarCobros(periodo)
      setResultado({ generados: r.generados, omitidos: r.omitidos, errores: r.errores ?? [] })
      toast('success', `Cobros generados: ${r.generados}, omitidos: ${r.omitidos}`)
      onGenerated(periodo)
    } catch (err) {
      const mensaje = err instanceof Error ? err.message : 'No se pudieron generar los cobros'
      setError(mensaje)
      toast('error', mensaje)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="space-y-4 p-5">
        <h2 className="font-semibold">Generar cobros mensuales</h2>
        <p className="text-sm text-muted">
          La operación es idempotente: si un contrato ya tiene cobro para ese periodo, se omite.
        </p>
        <form onSubmit={generar} className="space-y-4">
          <Field
            label="Periodo"
            type="month"
            value={periodo}
            onChange={(e) => {
              setPeriodo(e.target.value)
              setResultado(null)
            }}
            required
          />
          {error && (
            <p className="rounded-md bg-danger/10 p-3 text-sm text-danger-fg" role="alert">
              {error}
            </p>
          )}
          {resultado && (
            <div className="space-y-2 rounded-md border border-line bg-surface2 p-4 text-sm" role="status">
              <p className="font-semibold">Resultado de la generación</p>
              <p>
                Generados: <b>{resultado.generados}</b> · Omitidos: <b>{resultado.omitidos}</b>
              </p>
              {resultado.errores.length > 0 && (
                <div className="text-danger-fg">
                  <p className="font-semibold">Errores:</p>
                  <ul className="list-inside list-disc">
                    {resultado.errores.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
          <Button type="submit" icon="layers" loading={busy}>
            Generar cobros
          </Button>
        </form>
      </Card>
      <Card className="space-y-3 p-5">
        <h2 className="font-semibold">Vista previa</h2>
        <p className="text-sm text-muted">Basada en los contratos activos actuales.</p>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between border-b border-line pb-2">
            <dt className="text-muted">Contratos activos</dt>
            <dd className="font-semibold">{contratos.length}</dd>
          </div>
          <div className="flex justify-between border-b border-line pb-2">
            <dt className="text-muted">Cobros a generar</dt>
            <dd className="font-semibold">{contratos.length}</dd>
          </div>
          <div className="flex justify-between border-b border-line pb-2">
            <dt className="text-muted">Total previsto</dt>
            <dd className="font-semibold">{money(totalPrevisto)}</dd>
          </div>
        </dl>
        <p className="text-xs text-muted">
          Los cobros ya existentes para el periodo se omiten y no alteran el total.
        </p>
      </Card>
    </div>
  )
}

export default function Cobros({ rol, initial }: { rol: Rol; initial?: boolean }) {
  const puedePagar = rol === 'ADMIN' || rol === 'COBRANZA'
  const puedeGenerar = rol === 'ADMIN'
  const [tab, setTab] = useState('lista')
  const [estado, setEstado] = useState<EstadoCobro | ''>('')
  const [periodo, setPeriodo] = useState('')
  const [pagina, setPagina] = useState(0)
  const [cobros, setCobros] = useState<Cobro[]>([])
  const [total, setTotal] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [recarga, setRecarga] = useState(0)
  const [sel, setSel] = useState<Cobro | null>(null)

  useEffect(() => {
    let vivo = true
    setCargando(true)
    setError('')
    listarCobros({
      pagina,
      itemsPorPagina: TAM,
      estado: estado || undefined,
      periodo: periodo || undefined,
    })
      .then((r) => {
        if (!vivo) return
        setCobros(r.items)
        setTotal(r.totalItems)
        if (initial && pagina === 0 && r.items.length > 0) setSel(r.items[0])
      })
      .catch((err) => {
        if (vivo) setError(err instanceof Error ? err.message : 'No se pudieron cargar los cobros.')
      })
      .finally(() => {
        if (vivo) setCargando(false)
      })
    return () => {
      vivo = false
    }
  }, [pagina, estado, periodo, recarga, initial])

  const paginas = Math.max(1, Math.ceil(total / TAM))
  const limpiar = () => {
    setEstado('')
    setPeriodo('')
    setPagina(0)
  }

  const tabs = puedeGenerar
    ? [
        { id: 'lista', label: 'Lista de cobros' },
        { id: 'generar', label: 'Generar cobros' },
      ]
    : [{ id: 'lista', label: 'Lista de cobros' }]

  return (
    <div>
      <PageHeader
        title="Cobros y pagos"
        sub={`${total} cobros registrados · ${puedePagar ? 'gestione la cartera y registre pagos.' : 'consulta de cartera.'}`}
        api={['GET /cobros', 'GET /pagos/cobro/:id', ...(puedePagar ? ['POST /pagos'] : []), ...(puedeGenerar ? ['POST /cobros/generar'] : [])]}
      />
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      <TabPanel k={tab}>
        {tab === 'generar' && puedeGenerar ? (
          <Generar
            onGenerated={(p) => {
              setPeriodo(p)
              setPagina(0)
              setRecarga((n) => n + 1)
              setTab('lista')
            }}
          />
        ) : (
          <Card>
            {error && (
              <p className="m-4 rounded-md bg-danger/10 p-3 text-sm text-danger-fg" role="alert">
                {error}
              </p>
            )}
            <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
              <Select
                label="Estado"
                value={estado}
                onChange={(e) => {
                  setEstado(e.target.value as EstadoCobro | '')
                  setPagina(0)
                }}
              >
                <option value="">Todos</option>
                {(Object.keys(ESTADO_LABEL).filter((k) => k !== 'ACTIVO' && k !== 'SUSPENDIDO' && k !== 'CANCELADO') as EstadoCobro[]).map(
                  (e) => (
                    <option key={e} value={e}>
                      {ESTADO_LABEL[e]}
                    </option>
                  ),
                )}
              </Select>
              <Field
                label="Periodo"
                type="month"
                value={periodo}
                onChange={(e) => {
                  setPeriodo(e.target.value)
                  setPagina(0)
                }}
              />
              <div className="flex items-end">
                <Button variant="secondary" className="w-full" onClick={limpiar}>
                  Limpiar filtros
                </Button>
              </div>
            </div>
            {cargando ? (
              <TableSkeleton />
            ) : cobros.length === 0 ? (
              <Empty
                title="Sin cobros para mostrar"
                text="No hay cobros con esos filtros. Pruebe con otro estado o periodo."
                action="Limpiar filtros"
                onAction={limpiar}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px]">
                  <thead className="bg-surface2">
                    <tr>
                      <Th>Cobro</Th>
                      <Th>Cliente</Th>
                      <Th>Plan</Th>
                      <Th>Periodo</Th>
                      <Th>Monto</Th>
                      <Th>Vencimiento</Th>
                      <Th>Estado</Th>
                      <Th className="text-right">Acciones</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {cobros.map((c) => (
                      <Tr key={c.id}>
                        <Td className="font-mono text-xs">#{c.id}</Td>
                        <Td className="font-medium">{c.contrato.cliente?.nombres ?? '—'}</Td>
                        <Td>{c.contrato.plan?.nombre ?? `Plan ${c.contrato.planId}`}</Td>
                        <Td>{c.periodo}</Td>
                        <Td>{money(c.monto)}</Td>
                        <Td>{fechaCorta(c.fechaVencimiento)}</Td>
                        <Td>
                          <EstadoBadge e={estadoLegible(c.estado)} />
                        </Td>
                        <Td className="text-right">
                          <Button variant="ghost" onClick={() => setSel(c)}>
                            Ver detalle
                          </Button>
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm">
              <span className="text-muted">
                Página {pagina + 1} de {paginas} · {total} registros
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>
                  Anterior
                </Button>
                <Button
                  variant="secondary"
                  disabled={pagina + 1 >= paginas}
                  onClick={() => setPagina(pagina + 1)}
                >
                  Siguiente
                </Button>
              </div>
            </div>
          </Card>
        )}
      </TabPanel>
      {sel && (
        <Detalle
          cobro={sel}
          puedePagar={puedePagar}
          onClose={() => setSel(null)}
          onUpdated={() => setRecarga((n) => n + 1)}
        />
      )}
      {!puedePagar && (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted">
          <Icon n="shield" className="size-4" />
          <Badge tone="info">Solo lectura</Badge> Su rol no permite registrar pagos ni generar cobros.
        </p>
      )}
    </div>
  )
}
