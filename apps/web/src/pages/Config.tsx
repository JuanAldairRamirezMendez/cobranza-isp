import { useEffect, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  Field,
  IconButton,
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
import { ROLES, fechaCorta, type RutaNav } from '../data'
import type { Perfil, Rol, Usuario } from '../api/types'
import {
  activarMfa,
  cambiarContrasena,
  configurarMfa,
  crearUsuario,
  desactivarMfa,
  listarUsuarios,
  redefinirContrasenaUsuario,
} from '../api'

const ROLES_LISTA: Rol[] = ['ADMIN', 'COBRANZA', 'GERENCIA', 'AUDITOR']

const PERMISOS: { id: RutaNav; label: string }[] = [
  { id: 'dashboard', label: 'Panel' },
  { id: 'clientes', label: 'Clientes' },
  { id: 'planes', label: 'Planes' },
  { id: 'cobros', label: 'Cobros' },
  { id: 'notificaciones', label: 'Recordatorios' },
  { id: 'reportes', label: 'Reportes' },
  { id: 'config', label: 'Configuración' },
]

function CambiarContrasena() {
  const toast = useToast()
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [repetir, setRepetir] = useState('')
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const errActual = !actual ? 'Ingrese su contraseña actual.' : ''
  const errNueva =
    nueva.length < 8
      ? 'Use al menos 8 caracteres.'
      : nueva === actual
        ? 'La nueva contraseña debe ser distinta a la actual.'
        : ''
  const errRepetir = repetir && nueva !== repetir ? 'Las contraseñas no coinciden.' : ''

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    setError('')
    if (errActual || errNueva || errRepetir || nueva !== repetir) return
    setBusy(true)
    try {
      await cambiarContrasena(actual, nueva)
      toast('success', 'Contraseña actualizada correctamente')
      setActual('')
      setNueva('')
      setRepetir('')
      setTried(false)
    } catch (err) {
      const m = err instanceof Error ? err.message : 'No se pudo cambiar la contraseña'
      setError(m)
      toast('error', m)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="space-y-4 p-5">
      <h2 className="font-semibold">Cambiar contraseña</h2>
      <form noValidate onSubmit={enviar} className="space-y-4">
        <Field
          label="Contraseña actual"
          type="password"
          value={actual}
          onChange={(e) => setActual(e.target.value)}
          error={tried ? errActual : ''}
          required
          autoComplete="current-password"
        />
        <Field
          label="Nueva contraseña"
          type="password"
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
          error={tried ? errNueva : ''}
          ok={!errNueva && nueva.length >= 8}
          required
          autoComplete="new-password"
        />
        <Field
          label="Repetir nueva contraseña"
          type="password"
          value={repetir}
          onChange={(e) => setRepetir(e.target.value)}
          error={tried ? errRepetir : ''}
          required
          autoComplete="new-password"
        />
        {error && (
          <p className="rounded-md bg-danger/10 p-3 text-sm text-danger-fg" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" loading={busy}>
          Actualizar contraseña
        </Button>
      </form>
    </Card>
  )
}

function UsuarioModal({
  usuario,
  onClose,
  onSaved,
}: {
  usuario?: Usuario
  onClose: () => void
  onSaved: () => void
}) {
  const toast = useToast()
  const esReset = Boolean(usuario)
  const [correo, setCorreo] = useState('')
  const [nombre, setNombre] = useState('')
  const [rol, setRol] = useState<Rol>('COBRANZA')
  const [contrasena, setContrasena] = useState('')
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const errCorreo = !esReset && !/^\S+@\S+\.\S+$/.test(correo) ? 'Ingrese un correo válido.' : ''
  const errPass = contrasena.length < 8 ? 'Use al menos 8 caracteres.' : ''

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    setError('')
    if (errCorreo || errPass) return
    setBusy(true)
    try {
      if (usuario) {
        await redefinirContrasenaUsuario(usuario.id, contrasena)
        toast('success', `Contraseña redefinida para ${usuario.correo}`)
      } else {
        await crearUsuario({ correo, contrasena, rol, nombre: nombre || undefined })
        toast('success', 'Usuario creado correctamente')
      }
      onSaved()
      onClose()
    } catch (err) {
      const m = err instanceof Error ? err.message : 'No se pudo guardar el usuario'
      setError(m)
      toast('error', m)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={usuario ? `Redefinir contraseña · ${usuario.correo}` : 'Nuevo usuario'}
      onClose={onClose}
    >
      <form noValidate autoComplete="off" onSubmit={guardar} className="space-y-4">
        {!esReset && (
          <>
            <Field
              label="Correo electrónico"
              name="nuevo-usuario-correo"
              type="email"
              autoComplete="off"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              error={tried ? errCorreo : ''}
              required
            />
            <Field
              label="Nombre"
              name="nuevo-usuario-nombre"
              autoComplete="off"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Nombre visible (opcional)"
            />
            <Select label="Rol" value={rol} onChange={(e) => setRol(e.target.value as Rol)}>
              {ROLES_LISTA.map((r) => (
                <option key={r} value={r}>
                  {ROLES[r].label}
                </option>
              ))}
            </Select>
          </>
        )}
        <Field
          label={esReset ? 'Nueva contraseña' : 'Contraseña'}
          type="password"
          value={contrasena}
          onChange={(e) => setContrasena(e.target.value)}
          error={tried ? errPass : ''}
          ok={!errPass && contrasena.length >= 8}
          required
          autoComplete="new-password"
        />
        {error && (
          <p className="rounded-md bg-danger/10 p-3 text-sm text-danger-fg" role="alert">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={busy}>
            {esReset ? 'Redefinir' : 'Crear usuario'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function Usuarios() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [recarga, setRecarga] = useState(0)
  const [modal, setModal] = useState<Usuario | 'new' | null>(null)

  useEffect(() => {
    let vivo = true
    setCargando(true)
    setError('')
    listarUsuarios(0, 100)
      .then((r) => {
        if (vivo) setUsuarios(r.items)
      })
      .catch((err) => {
        if (vivo) setError(err instanceof Error ? err.message : 'No se pudieron cargar los usuarios.')
      })
      .finally(() => {
        if (vivo) setCargando(false)
      })
    return () => {
      vivo = false
    }
  }, [recarga])

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="font-semibold">Usuarios del sistema</h2>
          <p className="text-sm text-muted">{usuarios.length} usuarios registrados en auth-service.</p>
        </div>
        <Button icon="plus" onClick={() => setModal('new')}>
          Crear usuario
        </Button>
      </div>
      {error && (
        <p className="mx-4 mb-4 rounded-md bg-danger/10 p-3 text-sm text-danger-fg" role="alert">
          {error}
        </p>
      )}
      {cargando ? (
        <TableSkeleton />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead className="bg-surface2">
              <tr>
                <Th>Usuario</Th>
                <Th>Rol</Th>
                <Th>Alta</Th>
                <Th>Estado</Th>
                <Th className="text-right">Acciones</Th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((u) => (
                <Tr key={u.id}>
                  <Td>
                    <p className="font-medium">{u.nombre || u.correo}</p>
                    <p className="text-xs text-muted">{u.correo}</p>
                  </Td>
                  <Td>
                    <Badge tone="info">{ROLES[u.rol]?.label ?? u.rol}</Badge>
                  </Td>
                  <Td>{fechaCorta(u.creadoEn)}</Td>
                  <Td>
                    <Badge tone={u.activo ? 'success' : 'neutral'}>
                      {u.activo ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </Td>
                  <Td className="text-right">
                    <IconButton
                      n="shield"
                      label={`Redefinir contraseña de ${u.correo}`}
                      onClick={() => setModal(u)}
                    />
                  </Td>
                </Tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {modal && (
        <UsuarioModal
          usuario={modal === 'new' ? undefined : modal}
          onClose={() => setModal(null)}
          onSaved={() => setRecarga((n) => n + 1)}
        />
      )}
    </Card>
  )
}

function TarjetaMfa({ perfil }: { perfil: Perfil }) {
  const toast = useToast()
  const [habilitado, setHabilitado] = useState(Boolean(perfil.mfaHabilitado))
  const [setup, setSetup] = useState<{ secreto: string; otpauthUrl: string } | null>(null)
  const [codigo, setCodigo] = useState('')
  const [busy, setBusy] = useState(false)

  const iniciarConfig = async () => {
    setBusy(true)
    try {
      const res = await configurarMfa()
      setSetup(res)
      setCodigo('')
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'No se pudo iniciar MFA')
    } finally {
      setBusy(false)
    }
  }

  const confirmarActivacion = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await activarMfa(codigo.trim())
      setHabilitado(true)
      setSetup(null)
      setCodigo('')
      toast('success', 'MFA TOTP activado en su cuenta')
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Código inválido')
    } finally {
      setBusy(false)
    }
  }

  const confirmarDesactivacion = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await desactivarMfa(codigo.trim())
      setHabilitado(false)
      setCodigo('')
      toast('success', 'MFA desactivado')
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Código inválido')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="space-y-4 p-5 lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Autenticación multifactor (TOTP)</h2>
          <p className="text-sm text-muted">
            Proteja su cuenta con códigos de 6 dígitos (Google Authenticator, Authy o 1Password).
          </p>
        </div>
        <Badge tone={habilitado ? 'success' : 'neutral'}>
          {habilitado ? 'Activo' : 'Inactivo'}
        </Badge>
      </div>

      {!habilitado && !setup && (
        <Button variant="secondary" loading={busy} onClick={iniciarConfig}>
          Configurar MFA
        </Button>
      )}

      {!habilitado && setup && (
        <form onSubmit={confirmarActivacion} className="space-y-3 rounded-md border border-line p-4">
          <p className="text-sm">
            Agregue esta clave secreta en su aplicación autenticadora:
          </p>
          <p className="rounded bg-surface2 px-3 py-2 font-mono text-sm select-all">
            {setup.secreto}
          </p>
          <p className="break-all font-mono text-xs text-muted">{setup.otpauthUrl}</p>
          <div className="flex flex-wrap items-end gap-3">
            <Field
              label="Código de verificación (6 dígitos)"
              placeholder="123456"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              required
            />
            <Button type="submit" loading={busy}>
              Activar MFA
            </Button>
            <Button type="button" variant="secondary" onClick={() => setSetup(null)}>
              Cancelar
            </Button>
          </div>
        </form>
      )}

      {habilitado && (
        <form onSubmit={confirmarDesactivacion} className="flex flex-wrap items-end gap-3">
          <Field
            label="Código TOTP para desactivar"
            placeholder="123456"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            required
          />
          <Button type="submit" variant="secondary" loading={busy}>
            Desactivar MFA
          </Button>
        </form>
      )}
    </Card>
  )
}

export default function Config({ perfil }: { perfil: Perfil }) {
  const admin = perfil.rol === 'ADMIN'
  const [tab, setTab] = useState('perfil')
  const info = ROLES[perfil.rol]
  const tabs = [
    { id: 'perfil', label: 'Mi perfil' },
    ...(admin ? [{ id: 'usuarios', label: 'Usuarios' }] : []),
  ]

  return (
    <div>
      <PageHeader
        title="Configuración"
        sub="Su cuenta, la seguridad y la administración del sistema."
        api={['GET /auth/perfil', 'PUT /auth/contrasena', ...(admin ? ['GET /auth/usuarios'] : [])]}
      />
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      <TabPanel k={tab}>
        {tab === 'usuarios' && admin ? (
          <Usuarios />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="space-y-4 p-5">
              <h2 className="font-semibold">Datos de la cuenta</h2>
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-muted">Correo</dt>
                  <dd className="font-medium">{perfil.correo}</dd>
                </div>
                <div>
                  <dt className="text-muted">Rol</dt>
                  <dd className="mt-1">
                    <Badge tone="info">{info.label}</Badge>
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Identificador</dt>
                  <dd className="font-mono text-xs">#{perfil.id}</dd>
                </div>
              </dl>
              <p className="rounded-md bg-surface2 p-3 text-sm text-muted">
                El correo y el rol se administran desde auth-service. Un administrador puede crear
                usuarios y redefinir contraseñas.
              </p>
            </Card>
            <CambiarContrasena />
            <Card className="p-5 lg:col-span-2">
              <h2 className="mb-3 font-semibold">Roles y permisos</h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="text-left text-muted">
                      <th className="py-2">Rol</th>
                      {PERMISOS.map((p) => (
                        <th key={p.id} className="px-2 py-2">
                          {p.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {ROLES_LISTA.map((r) => (
                      <tr key={r} className="border-t border-line">
                        <td className="py-2.5 font-medium">{ROLES[r].label}</td>
                        {PERMISOS.map((p) => (
                          <td key={p.id} className="px-2 py-2.5">
                            {ROLES[r].nav.includes(p.id) ? (
                              <Badge tone="success">Sí</Badge>
                            ) : (
                              <Badge>No</Badge>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
            <TarjetaMfa perfil={perfil} />
          </div>
        )}
      </TabPanel>
    </div>
  )
}
