import { useEffect, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  Empty,
  Field,
  PageHeader,
  TabPanel,
  Tabs,
  TableSkeleton,
  Td,
  Th,
  Tr,
  useToast,
} from '../ui'
import { ESTADO_LABEL, estadoLegible, fechaCorta, fechaHora, money } from '../data'
import type { Auditoria, Cobro, ResumenCobros, Rol } from '../api/types'
import { listarAuditoria, listarCobros, resumenCobros } from '../api'

const TAM_AUDIT = 20

function descargarCsv(nombre: string, filas: (string | number)[][]): void {
  const contenido = filas
    .map((fila) => fila.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
    .join('\r\n')
  const blob = new Blob(['\uFEFF' + contenido], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  URL.revokeObjectURL(url)
}

function ReporteCobros() {
  const toast = useToast()
  const ahora = new Date()
  const [periodo, setPeriodo] = useState(
    `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}`,
  )
  const [resumen, setResumen] = useState<ResumenCobros | null>(null)
  const [cobros, setCobros] = useState<Cobro[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let vivo = true
    setCargando(true)
    setError('')
    Promise.all([resumenCobros(), listarCobros({ periodo: periodo || undefined, itemsPorPagina: 200 })])
      .then(([r, lista]) => {
        if (!vivo) return
        setResumen(r)
        setCobros(lista.items)
      })
      .catch((err) => {
        if (vivo) setError(err instanceof Error ? err.message : 'No se pudo cargar el reporte.')
      })
      .finally(() => {
        if (vivo) setCargando(false)
      })
    return () => {
      vivo = false
    }
  }, [periodo])

  const facturado = cobros.reduce((a, c) => a + Number(c.monto), 0)
  const recaudado = cobros
    .filter((c) => c.estado === 'PAGADO')
    .reduce((a, c) => a + Number(c.monto), 0)
  const porCobrar = cobros
    .filter((c) => c.estado === 'PENDIENTE' || c.estado === 'PARCIAL')
    .reduce((a, c) => a + Number(c.monto), 0)
  const vencido = cobros
    .filter((c) => c.estado === 'VENCIDO')
    .reduce((a, c) => a + Number(c.monto), 0)
  const tasa = facturado > 0 ? (recaudado / facturado) * 100 : 0

  const exportar = () => {
    if (cobros.length === 0) {
      toast('warning', 'No hay cobros para exportar en ese periodo')
      return
    }
    descargarCsv(`cobros-${periodo || 'todos'}.csv`, [
      ['Cobro', 'Cliente', 'Documento', 'Plan', 'Periodo', 'Monto', 'Vencimiento', 'Estado'],
      ...cobros.map((c) => [
        c.id,
        c.contrato.cliente?.nombres ?? '',
        c.contrato.cliente?.documento ?? '',
        c.contrato.plan?.nombre ?? '',
        c.periodo,
        Number(c.monto).toFixed(2),
        fechaCorta(c.fechaVencimiento),
        ESTADO_LABEL[c.estado] ?? c.estado,
      ]),
    ])
    toast('success', 'Exportación CSV generada')
  }

  const porEstado = resumen
    ? (Object.keys(ESTADO_LABEL) as string[])
        .filter((k) => k in resumen)
        .map((k) => ({ estado: k, cantidad: (resumen as unknown as Record<string, number>)[k] ?? 0 }))
    : []

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-end gap-3 p-4">
        <Field
          label="Periodo"
          type="month"
          value={periodo}
          onChange={(e) => setPeriodo(e.target.value)}
          className="w-full sm:w-56"
        />
        <Button variant="secondary" icon="download" onClick={exportar}>
          Exportar CSV
        </Button>
      </Card>
      {error && (
        <p className="rounded-md bg-danger/10 p-3 text-sm text-danger-fg" role="alert">
          {error}
        </p>
      )}
      {cargando ? (
        <TableSkeleton rows={4} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Facturado', money(facturado), `${cobros.length} cobros`],
              ['Recaudado', money(recaudado), `${tasa.toFixed(1)}% del total`],
              ['Por cobrar', money(porCobrar), 'Pendientes y parciales'],
              ['Vencido', money(vencido), 'Requiere gestión'],
            ].map(([k, v, sub]) => (
              <Card key={k} hover className="p-5">
                <p className="text-sm text-muted">{k}</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">{v}</p>
                <p className="mt-1 text-xs text-muted">{sub}</p>
              </Card>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="mb-3 font-semibold">Totales por estado (histórico)</h2>
              <ul className="divide-y divide-line text-sm">
                {porEstado.map((e) => (
                  <li key={e.estado} className="flex items-center justify-between py-2.5">
                    <span>{ESTADO_LABEL[e.estado] ?? e.estado}</span>
                    <b className="tabular-nums">{e.cantidad.toLocaleString('es-PE')}</b>
                  </li>
                ))}
              </ul>
            </Card>
            <Card className="p-5">
              <h2 className="mb-2 font-semibold">Detalle del periodo {periodo || '—'}</h2>
              {cobros.length === 0 ? (
                <p className="text-sm text-muted">No hay cobros emitidos en ese periodo.</p>
              ) : (
                <div className="max-h-72 overflow-auto rounded-md border border-line">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-surface2">
                      <tr>
                        <Th>Cliente</Th>
                        <Th>Monto</Th>
                        <Th>Estado</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {cobros.map((c) => (
                        <Tr key={c.id}>
                          <Td>{c.contrato.cliente?.nombres ?? `Contrato ${c.contratoId}`}</Td>
                          <Td>{money(c.monto)}</Td>
                          <Td>{estadoLegible(c.estado)}</Td>
                        </Tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  )
}

function Bitacora() {
  const toast = useToast()
  const [usuario, setUsuario] = useState('')
  const [fechaInicio, setFechaInicio] = useState('')
  const [fechaFin, setFechaFin] = useState('')
  const [pagina, setPagina] = useState(0)
  const [filas, setFilas] = useState<Auditoria[]>([])
  const [total, setTotal] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let vivo = true
    setCargando(true)
    setError('')
    listarAuditoria({
      pagina,
      itemsPorPagina: TAM_AUDIT,
      usuario: usuario || undefined,
      fechaInicio: fechaInicio || undefined,
      fechaFin: fechaFin || undefined,
    })
      .then((r) => {
        if (!vivo) return
        setFilas(r.items)
        setTotal(r.totalItems)
      })
      .catch((err) => {
        if (vivo) setError(err instanceof Error ? err.message : 'No se pudo cargar la bitácora.')
      })
      .finally(() => {
        if (vivo) setCargando(false)
      })
    return () => {
      vivo = false
    }
  }, [pagina, usuario, fechaInicio, fechaFin])

  const paginas = Math.max(1, Math.ceil(total / TAM_AUDIT))

  const exportar = () => {
    if (filas.length === 0) {
      toast('warning', 'No hay registros para exportar')
      return
    }
    descargarCsv('auditoria.csv', [
      ['Fecha', 'Usuario', 'Rol', 'Método', 'Ruta', 'Estado', 'IP'],
      ...filas.map((a) => [
        fechaHora(a.fecha),
        a.usuario,
        a.rol ?? '',
        a.metodo,
        a.ruta,
        a.estado,
        a.ip ?? '',
      ]),
    ])
    toast('success', 'Exportación de bitácora generada')
  }

  const limpiar = () => {
    setUsuario('')
    setFechaInicio('')
    setFechaFin('')
    setPagina(0)
  }

  return (
    <Card>
      <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Field
          label="Usuario"
          value={usuario}
          onChange={(e) => {
            setUsuario(e.target.value)
            setPagina(0)
          }}
          placeholder="Correo o nombre"
        />
        <Field
          label="Desde"
          type="date"
          value={fechaInicio}
          onChange={(e) => {
            setFechaInicio(e.target.value)
            setPagina(0)
          }}
        />
        <Field
          label="Hasta"
          type="date"
          value={fechaFin}
          onChange={(e) => {
            setFechaFin(e.target.value)
            setPagina(0)
          }}
        />
        <div className="flex items-end">
          <Button variant="secondary" className="w-full" onClick={limpiar}>
            Limpiar
          </Button>
        </div>
        <div className="flex items-end">
          <Button variant="secondary" icon="download" className="w-full" onClick={exportar}>
            Exportar página
          </Button>
        </div>
      </div>
      {error && (
        <p className="mx-4 mb-4 rounded-md bg-danger/10 p-3 text-sm text-danger-fg" role="alert">
          {error}
        </p>
      )}
      {cargando ? (
        <TableSkeleton rows={8} />
      ) : filas.length === 0 ? (
        <Empty
          title="Sin registros de auditoría"
          text="No hay operaciones que coincidan con los filtros."
          action="Limpiar filtros"
          onAction={limpiar}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px]">
            <thead className="bg-surface2">
              <tr>
                <Th>Fecha</Th>
                <Th>Usuario</Th>
                <Th>Rol</Th>
                <Th>Método</Th>
                <Th>Ruta</Th>
                <Th>Estado</Th>
                <Th>IP</Th>
              </tr>
            </thead>
            <tbody>
              {filas.map((a) => (
                <Tr key={a.id}>
                  <Td className="whitespace-nowrap">{fechaHora(a.fecha)}</Td>
                  <Td className="font-medium">{a.usuario}</Td>
                  <Td>{a.rol ?? '—'}</Td>
                  <Td className="font-mono text-xs">{a.metodo}</Td>
                  <Td className="max-w-[260px] truncate font-mono text-xs">{a.ruta}</Td>
                  <Td>
                    <Badge tone={a.estado < 400 ? 'success' : a.estado < 500 ? 'warning' : 'danger'}>
                      {a.estado}
                    </Badge>
                  </Td>
                  <Td className="font-mono text-xs text-muted">{a.ip ?? '—'}</Td>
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
  )
}

export default function Reportes({ rol }: { rol: Rol }) {
  const puedeAuditar = rol === 'ADMIN' || rol === 'AUDITOR'
  const [tab, setTab] = useState('cobros')
  const tabs = [
    { id: 'cobros', label: 'Reporte de cobros' },
    ...(puedeAuditar ? [{ id: 'audit', label: 'Bitácora de auditoría' }] : []),
  ]

  return (
    <div>
      <PageHeader
        title="Reportes y auditoría"
        sub="Indicadores de cobranza y trazabilidad de operaciones."
        api={['GET /cobros', 'GET /cobros/resumen', ...(puedeAuditar ? ['GET /auditoria'] : [])]}
      />
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      <TabPanel k={tab}>
        {tab === 'audit' && puedeAuditar ? <Bitacora /> : <ReporteCobros />}
      </TabPanel>
    </div>
  )
}
