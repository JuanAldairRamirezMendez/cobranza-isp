import { useEffect, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  Field,
  Icon,
  PageHeader,
  TabPanel,
  Tabs,
  TableSkeleton,
  Td,
  Th,
  Toggle,
  Tr,
  useToast,
} from '../ui'
import {
  CANAL_RECORDATORIO,
  RESULTADO_RECORDATORIO,
  TIPO_RECORDATORIO,
  fechaHora,
} from '../data'
import type { ConfigRecordatorio, Notificacion, Rol } from '../api/types'
import {
  actualizarConfigRecordatorio,
  enviarRecordatoriosPendientes,
  generarRecordatorios,
  listarNotificaciones,
  obtenerConfigRecordatorio,
} from '../api'

const tonoResultado = (r: string): 'success' | 'warning' | 'danger' | 'neutral' =>
  r === 'ENVIADO' ? 'success' : r === 'SIMULADO' ? 'warning' : r === 'FALLIDO' ? 'danger' : 'neutral'

const etiquetaResultado = (r: string): string => RESULTADO_RECORDATORIO[r] ?? r

export default function Notificaciones({ rol }: { rol: Rol }) {
  const admin = rol === 'ADMIN'
  const toast = useToast()
  const [tab, setTab] = useState('config')

  const [cfg, setCfg] = useState<ConfigRecordatorio | null>(null)
  const [cargandoCfg, setCargandoCfg] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [generando, setGenerando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [aviso, setAviso] = useState('')
  const [errorCfg, setErrorCfg] = useState('')

  const [hist, setHist] = useState<Notificacion[] | null>(null)
  const [errorHist, setErrorHist] = useState('')
  const [cobroId, setCobroId] = useState('')
  const [recargaHist, setRecargaHist] = useState(0)

  useEffect(() => {
    let vivo = true
    obtenerConfigRecordatorio()
      .then((c) => {
        if (vivo) setCfg(c)
      })
      .catch((err) => {
        if (vivo) setErrorCfg(err instanceof Error ? err.message : 'No se pudo cargar la configuración.')
      })
      .finally(() => {
        if (vivo) setCargandoCfg(false)
      })
    return () => {
      vivo = false
    }
  }, [])

  useEffect(() => {
    let vivo = true
    setHist(null)
    setErrorHist('')
    const id = cobroId.trim() ? Number(cobroId) : undefined
    listarNotificaciones(Number.isFinite(id) ? id : undefined)
      .then((r) => {
        if (vivo) setHist(r)
      })
      .catch((err) => {
        if (vivo) setErrorHist(err instanceof Error ? err.message : 'No se pudo cargar el historial.')
      })
    return () => {
      vivo = false
    }
  }, [cobroId, recargaHist])

  const set = <K extends keyof ConfigRecordatorio>(k: K, v: ConfigRecordatorio[K]) => {
    setCfg((c) => (c ? { ...c, [k]: v } : c))
    setAviso('')
  }

  const guardar = async () => {
    if (!cfg) return
    setErrorCfg('')
    setGuardando(true)
    try {
      const actualizado = await actualizarConfigRecordatorio(cfg)
      setCfg(actualizado)
      toast('success', 'Configuración guardada')
    } catch (err) {
      const m = err instanceof Error ? err.message : 'No se pudo guardar la configuración'
      setErrorCfg(m)
      toast('error', m)
    } finally {
      setGuardando(false)
    }
  }

  const generar = async () => {
    setGenerando(true)
    setAviso('')
    try {
      const r = await generarRecordatorios()
      setAviso(
        `Recordatorios requeridos: ${r.requeridos} · Cobros marcados como vencidos: ${r.vencidos}.`,
      )
      setRecargaHist((n) => n + 1)
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'No se pudieron generar recordatorios')
    } finally {
      setGenerando(false)
    }
  }

  const enviar = async () => {
    setEnviando(true)
    try {
      const r = await enviarRecordatoriosPendientes()
      toast('success', `Recordatorios enviados: ${r.enviados}`)
      setRecargaHist((n) => n + 1)
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'No se pudieron enviar los pendientes')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Recordatorios y notificaciones"
        sub="Configure los avisos automáticos y revise el historial de envíos."
        api={['GET /recordatorios/config', 'PUT /recordatorios/config', 'GET /notificaciones']}
      />
      <Tabs
        tabs={[
          { id: 'config', label: 'Configuración' },
          { id: 'hist', label: 'Historial de envíos' },
        ]}
        value={tab}
        onChange={setTab}
      />
      <TabPanel k={tab}>
        {tab === 'config' ? (
          cargandoCfg ? (
            <Card className="p-5 text-sm text-muted">Cargando configuración…</Card>
          ) : cfg ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="space-y-5 p-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="font-semibold">Recordatorios automáticos</h2>
                    <p className="text-sm text-muted">
                      {cfg.habilitado ? 'Activados' : 'Desactivados'}
                    </p>
                  </div>
                  <Toggle
                    label="Activar recordatorios"
                    checked={cfg.habilitado}
                    onChange={(v) => set('habilitado', v)}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Días de aviso anticipado"
                    type="number"
                    min={0}
                    value={cfg.diasVencimientoAnticipado}
                    onChange={(e) => set('diasVencimientoAnticipado', Number(e.target.value))}
                    hint="Con cuántos días de anticipación se avisa."
                  />
                  <Field
                    label="Días mínimos para recordar"
                    type="number"
                    min={0}
                    value={cfg.diasMinimosParaRecordatorio}
                    onChange={(e) => set('diasMinimosParaRecordatorio', Number(e.target.value))}
                    hint="Umbral mínimo antes del vencimiento."
                  />
                </div>
                {errorCfg && (
                  <p className="rounded-md bg-danger/10 p-3 text-sm text-danger-fg" role="alert">
                    {errorCfg}
                  </p>
                )}
                {aviso && (
                  <p className="rounded-md bg-success/10 p-3 text-sm text-success-fg" role="status">
                    {aviso}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button onClick={guardar} loading={guardando}>
                    Guardar configuración
                  </Button>
                  <Button variant="secondary" icon="send" onClick={generar} loading={generando}>
                    Generar ahora
                  </Button>
                  {admin && (
                    <Button variant="secondary" icon="mail" onClick={enviar} loading={enviando}>
                      Enviar pendientes
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted">
                  La tarea diaria corre a la 1:00 a. m. (Lima). «Generar ahora» aplica la misma lógica
                  de forma manual y es idempotente.
                </p>
              </Card>
              <Card className="space-y-3 p-5">
                <h2 className="font-semibold">Cómo funciona</h2>
                <ul className="list-inside list-disc space-y-2 text-sm text-muted">
                  <li>
                    Se detectan los cobros que vencen hoy o dentro de los{' '}
                    <b className="text-fg">{cfg.diasVencimientoAnticipado} días</b> configurados.
                  </li>
                  <li>
                    Los cobros con fecha de vencimiento pasada se marcan como <b className="text-fg">VENCIDO</b>.
                  </li>
                  <li>
                    El consumidor de notificaciones evita duplicados por cobro y tipo; es seguro
                    ejecutarlo varias veces.
                  </li>
                  <li>
                    Con la demo de AWS activa, el envío usa SESv2 emulado y guarda copia en S3;
                    de lo contrario queda simulado.
                  </li>
                </ul>
                <p className="flex items-center gap-2 rounded-md bg-surface2 p-3 text-sm">
                  <Icon n="bell" className="size-4 shrink-0" />
                  {cfg.habilitado
                    ? 'Los avisos están habilitados.'
                    : 'Los avisos están deshabilitados: «Generar ahora» no creará recordatorios.'}
                </p>
              </Card>
            </div>
          ) : (
            <Card className="p-5 text-sm text-danger-fg">{errorCfg || 'Sin configuración disponible.'}</Card>
          )
        ) : (
          <Card>
            <div className="flex flex-wrap items-end gap-3 p-4">
              <Field
                label="Filtrar por cobro (ID)"
                type="number"
                value={cobroId}
                onChange={(e) => setCobroId(e.target.value)}
                placeholder="Ej. 12"
                className="w-full sm:w-56"
              />
              <Button variant="secondary" onClick={() => setRecargaHist((n) => n + 1)}>
                Actualizar
              </Button>
              {cobroId && (
                <Button variant="ghost" onClick={() => setCobroId('')}>
                  Quitar filtro
                </Button>
              )}
            </div>
            {errorHist && (
              <p className="mx-4 mb-4 rounded-md bg-danger/10 p-3 text-sm text-danger-fg" role="alert">
                {errorHist}
              </p>
            )}
            {hist === null ? (
              <TableSkeleton />
            ) : hist.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted">
                No hay recordatorios registrados{cobroId ? ' para ese cobro' : ''}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px]">
                  <thead className="bg-surface2">
                    <tr>
                      <Th>Cobro</Th>
                      <Th>Tipo</Th>
                      <Th>Canal</Th>
                      <Th>Fecha de envío</Th>
                      <Th>Resultado</Th>
                      <Th>Detalle</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {hist.map((n) => (
                      <Tr key={n.id}>
                        <Td className="font-mono text-xs">#{n.cobroId}</Td>
                        <Td>{TIPO_RECORDATORIO[n.tipo] ?? n.tipo}</Td>
                        <Td>{CANAL_RECORDATORIO[n.canal] ?? n.canal}</Td>
                        <Td>{fechaHora(n.fechaEnvio)}</Td>
                        <Td>
                          <Badge tone={tonoResultado(n.resultado)}>{etiquetaResultado(n.resultado)}</Badge>
                        </Td>
                        <Td className="max-w-[320px] truncate text-muted">{n.detalle || '—'}</Td>
                      </Tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}
      </TabPanel>
    </div>
  )
}
