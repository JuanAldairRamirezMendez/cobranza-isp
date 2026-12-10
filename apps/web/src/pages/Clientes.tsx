import { useEffect, useMemo, useState } from 'react'
import {
  Button,
  Card,
  Empty,
  Field,
  IconButton,
  Icon,
  Modal,
  PageHeader,
  Select,
  TableSkeleton,
  Td,
  Th,
  Tr,
  useToast,
} from '../ui'
import { fechaCorta } from '../data'
import type { Cliente, Plan, TipoDocumento } from '../api/types'
import {
  actualizarCliente,
  crearCliente,
  crearContrato,
  listarClientes,
  listarPlanes,
} from '../api'

const TAM = 10

type FormCliente = {
  tipoDocumento: TipoDocumento
  documento: string
  nombres: string
  direccion: string
  telefono: string
  correo: string
  planId: string
  diaVencimiento: string
}

function ClienteModal({
  c,
  planes,
  onClose,
  onSaved,
}: {
  c?: Cliente
  planes: Plan[]
  onClose: () => void
  onSaved: () => void
}) {
  const toast = useToast()
  const [form, setForm] = useState<FormCliente>({
    tipoDocumento: c?.tipoDocumento ?? 'DNI',
    documento: c?.documento ?? '',
    nombres: c?.nombres ?? '',
    direccion: c?.direccion ?? '',
    telefono: c?.telefono ?? '',
    correo: c?.correo ?? '',
    planId: '',
    diaVencimiento: '10',
  })
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof FormCliente, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const docErr = !form.documento
    ? 'Ingrese el documento.'
    : form.tipoDocumento === 'DNI' && !/^\d{8}$/.test(form.documento)
      ? 'El DNI debe tener 8 dígitos.'
      : form.tipoDocumento === 'RUC' && !/^\d{11}$/.test(form.documento)
        ? 'El RUC debe tener 11 dígitos.'
        : ''
  const nomErr = !form.nombres ? 'Ingrese los nombres completos.' : ''
  const telErr =
    form.telefono && !/^\d{9}$/.test(form.telefono)
      ? 'El teléfono debe tener 9 dígitos (Perú).'
      : ''
  const correoErr =
    form.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.correo)
      ? 'Ingrese un correo electrónico válido.'
      : ''

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (docErr || nomErr || telErr || correoErr) return
    setBusy(true)
    try {
      if (c) {
        await actualizarCliente(c.id, {
          tipoDocumento: form.tipoDocumento,
          documento: form.documento,
          nombres: form.nombres,
          direccion: form.direccion,
          telefono: form.telefono,
          correo: form.correo,
        })
        if (form.planId) {
          await crearContrato({
            clienteId: c.id,
            planId: Number(form.planId),
            diaVencimiento: Number(form.diaVencimiento),
          })
        }
        toast('success', form.planId ? 'Cliente actualizado y contrato asignado' : 'Cliente actualizado correctamente')
      } else {
        const creado = await crearCliente({
          tipoDocumento: form.tipoDocumento,
          documento: form.documento,
          nombres: form.nombres,
          direccion: form.direccion,
          telefono: form.telefono,
          correo: form.correo,
        })
        if (form.planId) {
          await crearContrato({
            clienteId: creado.id,
            planId: Number(form.planId),
            diaVencimiento: Number(form.diaVencimiento),
          })
        }
        toast('success', 'Cliente creado correctamente')
      }
      onSaved()
      onClose()
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'No se pudo guardar el cliente')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={c ? 'Editar cliente' : 'Nuevo cliente'} onClose={onClose} wide>
      <form noValidate onSubmit={guardar} className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Tipo de documento"
          value={form.tipoDocumento}
          onChange={(e) => set('tipoDocumento', e.target.value)}
        >
          <option value="DNI">DNI</option>
          <option value="RUC">RUC</option>
          <option value="CE">Carné de extranjería</option>
        </Select>
        <Field
          label="Número de documento"
          value={form.documento}
          onChange={(e) => set('documento', e.target.value.replace(/\D/g, '').slice(0, 11))}
          error={tried || form.documento ? docErr : ''}
          required
          inputMode="numeric"
        />
        <Field
          className="sm:col-span-2"
          label="Nombres completos"
          value={form.nombres}
          onChange={(e) => set('nombres', e.target.value)}
          error={tried ? nomErr : ''}
          required
        />
        <Field
          className="sm:col-span-2"
          label="Dirección"
          value={form.direccion}
          onChange={(e) => set('direccion', e.target.value)}
          placeholder="Av., número, distrito"
        />
        <Field
          label="Teléfono"
          value={form.telefono}
          onChange={(e) => set('telefono', e.target.value.replace(/\D/g, '').slice(0, 9))}
          error={tried || form.telefono ? telErr : ''}
          inputMode="numeric"
          maxLength={9}
          pattern="\d{9}"
          placeholder="9XXXXXXXX"
        />
        <Field
          label="Correo electrónico"
          type="email"
          value={form.correo}
          onChange={(e) => set('correo', e.target.value.trim())}
          error={tried || form.correo ? correoErr : ''}
          pattern="^[^\s@]+@[^\s@]+\.[^\s@]+$"
          placeholder="cliente@correo.com"
        />
        <Select label={c ? 'Asignar nuevo plan (opcional)' : 'Plan (opcional)'} value={form.planId} onChange={(e) => set('planId', e.target.value)}>
          <option value="">Sin contrato por ahora</option>
          {planes
            .filter((p) => p.activo)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre} · S/ {p.precioMensual}
              </option>
            ))}
        </Select>
        <Select
          label="Día de vencimiento"
          value={form.diaVencimiento}
          onChange={(e) => set('diaVencimiento', e.target.value)}
          disabled={!form.planId}
        >
          {[5, 10, 15, 20, 25, 30].map((d) => (
            <option key={d} value={d}>
              Día {d} de cada mes
            </option>
          ))}
        </Select>
        <div className="sm:col-span-2 flex justify-end gap-2 border-t border-line pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={busy}>
            {c ? 'Guardar cambios' : 'Crear cliente'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function Clientes({ readOnly, puedeEliminar }: { readOnly?: boolean; puedeEliminar?: boolean }) {
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [planes, setPlanes] = useState<Plan[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [est, setEst] = useState('')
  const [modal, setModal] = useState<Cliente | 'new' | null>(null)
  const [recarga, setRecarga] = useState(0)
  const toast = useToast()

  useEffect(() => {
    let vivo = true
    const cargar = async () => {
      setCargando(true)
      setError('')
      try {
        const [res, pl] = await Promise.all([listarClientes(page, TAM), listarPlanes(0, 100)])
        if (!vivo) return
        setClientes(res.items)
        setTotal(res.totalItems)
        setPlanes(pl.items)
      } catch (err) {
        if (vivo) setError(err instanceof Error ? err.message : 'No se pudieron cargar los clientes.')
      } finally {
        if (vivo) setCargando(false)
      }
    }
    void cargar()
    return () => {
      vivo = false
    }
  }, [page, recarga])

  const filtrados = useMemo(() => {
    const texto = q.trim().toLowerCase()
    return clientes.filter((c) => {
      if (est === 'activo' && !c.activo) return false
      if (est === 'inactivo' && c.activo) return false
      if (!texto) return true
      return `${c.documento} ${c.nombres} ${c.direccion ?? ''}`.toLowerCase().includes(texto)
    })
  }, [clientes, q, est])

  const paginas = Math.max(1, Math.ceil(total / TAM))
  const reset = () => {
    setQ('')
    setEst('')
    setPage(0)
  }

  const inactivar = async (c: Cliente) => {
    try {
      await actualizarCliente(c.id, { activo: false })
      toast('success', `Cliente ${c.nombres} inactivado`)
      setRecarga((n) => n + 1)
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'No se pudo inactivar el cliente')
    }
  }

  return (
    <div>
      <PageHeader
        title="Clientes"
        sub={`${total} clientes registrados`}
        api={['GET /clientes', 'POST /clientes', 'PUT /clientes/:id', 'POST /contratos']}
        actions={
          !readOnly && (
            <Button icon="plus" onClick={() => setModal('new')}>
              Crear cliente
            </Button>
          )
        }
      />
      {error && (
        <div className="mb-4 rounded-md border border-danger bg-danger/10 p-4 text-sm text-danger-fg" role="alert">
          {error}
        </div>
      )}
      <Card>
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-4">
            <label htmlFor="q" className="sr-only">
              Buscar
            </label>
            <div className="relative">
              <Icon n="search" className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" />
              <input
                id="q"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar por documento, nombre o dirección (en esta página)"
                className="min-h-10 w-full rounded-md border border-line bg-surface pl-10 pr-3 transition-all duration-200 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/20"
              />
            </div>
          </div>
          <Select label="Estado" value={est} onChange={(e) => setEst(e.target.value)}>
            <option value="">Todos</option>
            <option value="activo">Activos</option>
            <option value="inactivo">Inactivos</option>
          </Select>
          <div className="flex items-end">
            <Button variant="secondary" onClick={reset} className="w-full">
              Limpiar filtros
            </Button>
          </div>
        </div>
        {cargando ? (
          <TableSkeleton />
        ) : filtrados.length === 0 ? (
          <Empty
            title="No encontramos clientes"
            text="Pruebe con otro documento o quite algún filtro."
            action="Limpiar filtros"
            onAction={reset}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="bg-surface2">
                <tr>
                  <Th>Cliente</Th>
                  <Th>Contacto</Th>
                  <Th>Dirección</Th>
                  <Th>Alta</Th>
                  <Th>Estado</Th>
                  <Th className="text-right">Acciones</Th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((c) => (
                  <Tr key={c.id}>
                    <Td>
                      <p className="font-medium">{c.nombres}</p>
                      <p className="text-xs text-muted">
                        {c.tipoDocumento} {c.documento}
                      </p>
                    </Td>
                    <Td>
                      <p>{c.correo || '—'}</p>
                      <p className="text-xs text-muted">{c.telefono || '—'}</p>
                    </Td>
                    <Td>{c.direccion || '—'}</Td>
                    <Td>{fechaCorta(c.creadoEn)}</Td>
                    <Td>
                      <span
                        className={
                          c.activo
                            ? 'rounded-sm bg-success/15 px-2 py-0.5 text-xs font-semibold text-success-fg'
                            : 'rounded-sm bg-surface2 px-2 py-0.5 text-xs font-semibold text-muted'
                        }
                      >
                        {c.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </Td>
                    <Td className="text-right">
                      <IconButton
                        n="edit"
                        label={`Editar ${c.nombres}`}
                        onClick={() => setModal(c)}
                        disabled={readOnly}
                      />
                      {puedeEliminar && (
                        <IconButton
                          n="x"
                          label={`Inactivar ${c.nombres}`}
                          onClick={() => void inactivar(c)}
                          disabled={!c.activo}
                        />
                      )}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm">
          <span className="text-muted">
            Página {page + 1} de {paginas} · {total} registros
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>
              Anterior
            </Button>
            <Button variant="secondary" disabled={page + 1 >= paginas} onClick={() => setPage(page + 1)}>
              Siguiente
            </Button>
          </div>
        </div>
      </Card>
      {modal && (
        <ClienteModal
          c={modal === 'new' ? undefined : modal}
          planes={planes}
          onClose={() => setModal(null)}
          onSaved={() => setRecarga((n) => n + 1)}
        />
      )}
    </div>
  )
}
