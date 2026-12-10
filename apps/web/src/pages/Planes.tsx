import { useEffect, useMemo, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  EstadoBadge,
  Field,
  Modal,
  PageHeader,
  Select,
  Td,
  Th,
  Toggle,
  Tr,
  useToast,
} from '../ui'
import { estadoLegible, money } from '../data'
import type { Cobro, Contrato, Plan } from '../api/types'
import {
  actualizarPlan,
  crearPlan,
  listarContratos,
  listarCobros,
  listarPlanes,
} from '../api'

export default function Planes({
  onCobro,
  puedeEditar,
}: {
  onCobro: () => void
  puedeEditar?: boolean
}) {
  const toast = useToast()
  const [planes, setPlanes] = useState<Plan[]>([])
  const [contratos, setContratos] = useState<Contrato[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [modal, setModal] = useState(false)
  const [recarga, setRecarga] = useState(0)
  const [nombre, setNombre] = useState('')
  const [mbps, setMbps] = useState('')
  const [precio, setPrecio] = useState('')
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)

  const [clienteSel, setClienteSel] = useState<number | null>(null)
  const [cobrosHist, setCobrosHist] = useState<Cobro[]>([])
  const [cargandoHist, setCargandoHist] = useState(false)

  useEffect(() => {
    let vivo = true
    const cargar = async () => {
      setCargando(true)
      setError('')
      try {
        const [pl, ctr] = await Promise.all([listarPlanes(0, 100), listarContratos(0, 200)])
        if (!vivo) return
        setPlanes(pl.items)
        setContratos(ctr.items)
      } catch (err) {
        if (vivo) setError(err instanceof Error ? err.message : 'No se pudieron cargar los planes.')
      } finally {
        if (vivo) setCargando(false)
      }
    }
    void cargar()
    return () => {
      vivo = false
    }
  }, [recarga])

  const conteo = useMemo(() => {
    const m = new Map<number, number>()
    for (const c of contratos) m.set(c.planId, (m.get(c.planId) ?? 0) + 1)
    return m
  }, [contratos])

  const clientes = useMemo(() => {
    const m = new Map<number, string>()
    for (const c of contratos) m.set(c.clienteId, c.cliente.nombres)
    return [...m.entries()]
  }, [contratos])

  const contratoSel = useMemo(() => {
    if (clienteSel == null) return null
    return (
      contratos.find((c) => c.clienteId === clienteSel && c.estado === 'ACTIVO') ??
      contratos.find((c) => c.clienteId === clienteSel) ??
      null
    )
  }, [contratos, clienteSel])

  useEffect(() => {
    if (clienteSel == null) {
      setCobrosHist([])
      return
    }
    let vivo = true
    setCargandoHist(true)
    listarCobros({ clienteId: clienteSel, itemsPorPagina: 20 })
      .then((r) => {
        if (vivo) setCobrosHist(r.items)
      })
      .catch(() => {
        if (vivo) setCobrosHist([])
      })
      .finally(() => {
        if (vivo) setCargandoHist(false)
      })
    return () => {
      vivo = false
    }
  }, [clienteSel])

  const crear = async (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (!nombre || !+mbps || !+precio) return
    setBusy(true)
    try {
      await crearPlan({ nombre, velocidadMbps: +mbps, precioMensual: +precio })
      toast('success', 'Plan creado correctamente')
      setModal(false)
      setNombre('')
      setMbps('')
      setPrecio('')
      setTried(false)
      setRecarga((n) => n + 1)
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'No se pudo crear el plan')
    } finally {
      setBusy(false)
    }
  }

  const toggle = async (p: Plan, activo: boolean) => {
    try {
      await actualizarPlan(p.id, { activo })
      setPlanes((prev) => prev.map((x) => (x.id === p.id ? { ...x, activo } : x)))
      toast('success', `Plan ${activo ? 'activado' : 'desactivado'}`)
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'No se pudo actualizar el plan')
    }
  }

  return (
    <div>
      <PageHeader
        title="Planes y contratos"
        sub="Catálogo de planes de fibra óptica y contratos de clientes."
        api={['GET /planes', 'POST /planes', 'PUT /planes/:id', 'GET /contratos']}
        actions={
          puedeEditar && (
            <Button icon="plus" onClick={() => setModal(true)}>
              Crear plan
            </Button>
          )
        }
      />
      {error && (
        <div className="mb-4 rounded-md border border-danger bg-danger/10 p-4 text-sm text-danger-fg" role="alert">
          {error}
        </div>
      )}
      <Card className="mb-8 overflow-x-auto">
        <table className="w-full min-w-[680px]">
          <thead className="bg-surface2">
            <tr>
              <Th>Plan</Th>
              <Th>Velocidad</Th>
              <Th>Precio mensual</Th>
              <Th>Contratos</Th>
              <Th>Estado</Th>
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr>
                <Td className="text-muted">Cargando planes…</Td>
              </tr>
            ) : (
              planes.map((p) => (
                <Tr key={p.id}>
                  <Td className="font-medium">{p.nombre}</Td>
                  <Td>{p.velocidadMbps} Mbps</Td>
                  <Td>{money(p.precioMensual)}</Td>
                  <Td>{conteo.get(p.id) ?? 0}</Td>
                  <Td>
                    <div className="flex items-center gap-3">
                      <Toggle
                        label={`Plan ${p.nombre} activo`}
                        checked={p.activo}
                        onChange={(v) => (puedeEditar ? void toggle(p, v) : undefined)}
                      />
                      <span className="text-sm">{p.activo ? 'Activo' : 'Inactivo'}</span>
                    </div>
                  </Td>
                </Tr>
              ))
            )}
          </tbody>
        </table>
      </Card>

      <h2 className="mb-3 text-lg font-semibold">Detalle de contrato</h2>
      <Card className="p-5">
        <Select
          label="Seleccione un cliente"
          className="max-w-sm"
          value={clienteSel ?? ''}
          onChange={(e) => setClienteSel(e.target.value ? Number(e.target.value) : null)}
        >
          <option value="">Elegir cliente…</option>
          {clientes.map(([id, nombres]) => (
            <option key={id} value={id}>
              {nombres}
            </option>
          ))}
        </Select>

        {contratoSel && (
          <div className="mt-5 grid gap-6 anim-page lg:grid-cols-2" key={contratoSel.id}>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              {[
                ['Cliente', contratoSel.cliente.nombres],
                ['Plan', contratoSel.plan?.nombre ?? `Plan ${contratoSel.planId}`],
                ['Día de vencimiento', `Día ${contratoSel.diaVencimiento}`],
                ['Contrato', `#${contratoSel.id}`],
                ['Alta', new Date(contratoSel.fechaAlta).toLocaleDateString('es-PE')],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-muted">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
              <div>
                <dt className="text-muted">Estado del contrato</dt>
                <dd>
                  <EstadoBadge e={estadoLegible(contratoSel.estado)} />
                </dd>
              </div>
            </dl>
            <div>
              <h3 className="mb-2 text-sm font-semibold">Historial de cobros</h3>
              {cargandoHist ? (
                <p className="text-sm text-muted">Cargando historial…</p>
              ) : cobrosHist.length === 0 ? (
                <p className="rounded-md bg-surface2 p-4 text-sm text-muted">
                  Aún no hay cobros para este cliente.
                </p>
              ) : (
                <ul className="divide-y divide-line rounded-md border border-line text-sm">
                  {cobrosHist.map((c) => (
                    <li key={c.id} className="flex items-center justify-between px-3 py-2.5">
                      <span>
                        {c.periodo} · {money(c.monto)}
                      </span>
                      <Badge tone={c.estado === 'PAGADO' ? 'success' : c.estado === 'VENCIDO' ? 'danger' : 'info'}>
                        {estadoLegible(c.estado)}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
              <Button variant="secondary" className="mt-3" onClick={onCobro}>
                Ver detalles de cobro
              </Button>
            </div>
          </div>
        )}
      </Card>

      {modal && (
        <Modal title="Crear plan" onClose={() => setModal(false)}>
          <form noValidate onSubmit={crear} className="space-y-4">
            <Field
              label="Nombre del plan"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              error={tried && !nombre ? 'Escriba un nombre para el plan.' : ''}
              placeholder="Ej. Fibra Max 500"
              required
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Velocidad (Mbps)"
                type="number"
                value={mbps}
                onChange={(e) => setMbps(e.target.value)}
                error={tried && !+mbps ? 'Ingrese una velocidad mayor a 0.' : ''}
                placeholder="500"
                required
              />
              <Field
                label="Precio mensual (S/)"
                type="number"
                value={precio}
                onChange={(e) => setPrecio(e.target.value)}
                error={tried && !+precio ? 'Ingrese un precio mayor a 0.' : ''}
                placeholder="249"
                required
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button type="button" variant="secondary" onClick={() => setModal(false)}>
                Cancelar
              </Button>
              <Button type="submit" loading={busy}>
                Crear plan
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
