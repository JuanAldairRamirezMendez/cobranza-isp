import { useMemo, useState } from 'react'
import { Button, Field, Icon, cx } from '../ui'
import { definirContrasena, recuperarContrasena } from '../api'

type Modo = 'login' | 'register' | 'recover' | 'reset'

function tokenDeUrl(): string {
  if (typeof window === 'undefined') return ''
  const params = new URLSearchParams(window.location.search)
  return params.get('token') ?? ''
}

function limpiarTokenDeUrl(): void {
  if (typeof window === 'undefined') return
  const url = new URL(window.location.href)
  url.searchParams.delete('token')
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
}

export default function Auth({
  onLogin,
  onRegister,
}: {
  onLogin: (correo: string, contrasena: string, codigoMfa?: string) => Promise<{ requiereMfa?: boolean }>
  onRegister: (nombre: string, correo: string, contrasena: string) => Promise<void>
}) {
  const tokenUrl = useMemo(tokenDeUrl, [])
  const [modo, setModo] = useState<Modo>(tokenUrl ? 'reset' : 'login')
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [pass2, setPass2] = useState('')
  const [codigoMfa, setCodigoMfa] = useState('')
  const [requiereMfa, setRequiereMfa] = useState(false)
  const [token, setToken] = useState(tokenUrl)
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  const nErr =
    modo === 'register' && nombre.trim().length < 2
      ? 'Ingrese su nombre completo (mínimo 2 caracteres).'
      : ''

  const eErr = !email
    ? 'Ingrese su correo corporativo.'
    : !/^\S+@\S+\.\S+$/.test(email)
      ? 'El correo no es válido. Ejemplo: usuario@netandes.pe'
      : ''
  const pErr =
    modo === 'login'
      ? !pass
        ? 'Ingrese su contraseña.'
        : ''
      : pass.length < 8
        ? 'La contraseña debe tener al menos 8 caracteres.'
        : !pass2
          ? 'Repita la contraseña.'
          : pass !== pass2
            ? 'Las contraseñas no coinciden.'
            : ''
  const tErr = modo === 'reset' && !token ? 'El token es obligatorio.' : ''

  const limpiar = () => {
    setError('')
    setAviso('')
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    limpiar()

    if (modo === 'login') {
      if (eErr || pErr) return
      if (requiereMfa && !/^\d{6}$/.test(codigoMfa.trim())) {
        setError('Ingrese el código de 6 dígitos de su autenticador.')
        return
      }
      setBusy(true)
      try {
        const res = await onLogin(email.trim(), pass, requiereMfa ? codigoMfa.trim() : undefined)
        if (res?.requiereMfa) {
          setRequiereMfa(true)
          setTouched(false)
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.')
      } finally {
        setBusy(false)
      }
      return
    }

    if (modo === 'register') {
      if (nErr || eErr || pErr) return
      setBusy(true)
      try {
        await onRegister(nombre.trim(), email.trim(), pass)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No se pudo registrar la cuenta.')
      } finally {
        setBusy(false)
      }
      return
    }

    if (modo === 'recover') {
      if (eErr) return
      setBusy(true)
      try {
        const r = await recuperarContrasena(email.trim())
        setAviso(r.mensaje)
      } catch (err) {
        // Por seguridad el backend responde genérico; mostramos el error de red.
        setError(err instanceof Error ? err.message : 'No se pudo procesar la solicitud.')
      } finally {
        setBusy(false)
      }
      return
    }

    // reset
    if (tErr || pErr || pass !== pass2) return
    setBusy(true)
    try {
      const r = await definirContrasena(token.trim(), pass)
      setAviso(r.mensaje)
      setModo('login')
      setPass('')
      setPass2('')
      limpiarTokenDeUrl()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo definir la contraseña.')
    } finally {
      setBusy(false)
    }
  }

  const titulo =
    modo === 'login'
      ? requiereMfa
        ? 'Verificación en dos pasos'
        : 'Bienvenido de nuevo'
      : modo === 'register'
        ? 'Crear cuenta'
        : modo === 'recover'
          ? 'Recuperar contraseña'
          : 'Definir nueva contraseña'
  const subtitulo =
    modo === 'login'
      ? requiereMfa
        ? 'Ingrese el código de 6 dígitos de su aplicación autenticadora.'
        : 'Ingrese con su cuenta corporativa.'
      : modo === 'register'
        ? 'Registro público con rol inicial de consulta (Gerencia).'
        : modo === 'recover'
          ? 'Le enviaremos un enlace si el correo está registrado.'
          : 'Elija una nueva contraseña de al menos 8 caracteres.'

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-blue-700 to-slate-900 p-12 text-white lg:flex">
        <svg className="absolute inset-0 size-full opacity-10" aria-hidden="true">
          <defs>
            <pattern id="g" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M40 0H0V40" fill="none" stroke="white" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#g)" />
        </svg>
        <div className="relative flex items-center gap-3 text-xl font-bold">
          <span className="grid size-10 place-items-center rounded-md bg-white/15">
            <Icon n="wifi" />
          </span>
          NetAndes Telecom
        </div>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-bold leading-tight">
            Cobranza clara para 1,800 hogares conectados.
          </h2>
          <p className="mt-4 text-lg text-blue-100">
            Genere cobros, registre pagos y envíe recordatorios desde un solo lugar. Adiós al Excel.
          </p>
        </div>
        <p className="relative text-sm text-blue-200">Sistema de Cobranza v2 · Lima Norte</p>
      </aside>
      <main className="grid place-items-center p-6">
        <div className="w-full max-w-md anim-page" key={modo}>
          <h1 className="text-2xl font-bold">{titulo}</h1>
          <p className="mt-1 mb-6 text-muted">{subtitulo}</p>

          {aviso && (
            <div
              className="mb-5 rounded-md border border-success bg-success/10 p-4 text-sm text-success-fg"
              role="status"
            >
              <p className="flex items-center gap-2 font-semibold">
                <Icon n="check" /> Listo
              </p>
              <p className="mt-1">{aviso}</p>
            </div>
          )}
          {error && (
            <div
              className="mb-5 rounded-md border border-danger bg-danger/10 p-4 text-sm text-danger-fg"
              role="alert"
            >
              {error}
            </div>
          )}

          {modo === 'recover' && aviso ? (
            <Button variant="secondary" className="w-full" onClick={() => { setModo('login'); limpiar() }}>
              Volver a iniciar sesión
            </Button>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-4">
              {modo === 'register' && (
                <Field
                  label="Nombre completo"
                  placeholder="Ana Torres"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  error={touched ? nErr : ''}
                  ok={!nErr && nombre.trim().length >= 2}
                  required
                  autoComplete="name"
                />
              )}
              {modo !== 'reset' && (
                <Field
                  label="Correo electrónico"
                  type="email"
                  placeholder="usuario@netandes.pe"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={touched ? eErr : ''}
                  ok={!eErr && !!email}
                  required
                  autoComplete="email"
                />
              )}
              {(modo === 'login' || modo === 'register') && (
                <Field
                  label="Contraseña"
                  type="password"
                  placeholder={modo === 'register' ? 'Mínimo 8 caracteres' : 'Su contraseña'}
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                  error={touched ? pErr : ''}
                  required
                  autoComplete={modo === 'register' ? 'new-password' : 'current-password'}
                />
              )}
              {modo === 'register' && (
                <Field
                  label="Repetir contraseña"
                  type="password"
                  value={pass2}
                  onChange={(e) => setPass2(e.target.value)}
                  error={touched && pass2 && pass !== pass2 ? 'Las contraseñas no coinciden.' : ''}
                  required
                  autoComplete="new-password"
                />
              )}
              {modo === 'login' && requiereMfa && (
                <Field
                  label="Código MFA (6 dígitos)"
                  placeholder="123456"
                  value={codigoMfa}
                  onChange={(e) => setCodigoMfa(e.target.value)}
                  required
                  autoComplete="one-time-code"
                />
              )}
              {modo === 'reset' && (
                <>
                  <Field
                    label="Token de recuperación"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    error={touched ? tErr : ''}
                    required
                  />
                  <Field
                    label="Nueva contraseña"
                    type="password"
                    placeholder="Mínimo 8 caracteres"
                    value={pass}
                    onChange={(e) => setPass(e.target.value)}
                    error={touched ? pErr : ''}
                    required
                    autoComplete="new-password"
                  />
                  <Field
                    label="Repetir contraseña"
                    type="password"
                    value={pass2}
                    onChange={(e) => setPass2(e.target.value)}
                    error={touched && pass2 && pass !== pass2 ? 'Las contraseñas no coinciden.' : ''}
                    required
                    autoComplete="new-password"
                  />
                </>
              )}
              <Button type="submit" loading={busy} className="w-full">
                {modo === 'login'
                  ? requiereMfa
                    ? 'Verificar código'
                    : 'Iniciar sesión'
                  : modo === 'register'
                    ? 'Crear cuenta'
                    : modo === 'recover'
                      ? 'Enviar enlace'
                      : 'Guardar contraseña'}
              </Button>
            </form>
          )}

          <div className="mt-5 flex flex-wrap justify-center gap-4 text-sm">
            {modo === 'login' && (
              <>
                <button
                  className={cx('font-medium text-primary-fg hover:underline')}
                  onClick={() => { setModo('recover'); setRequiereMfa(false); setTouched(false); limpiar() }}
                >
                  ¿Olvidó su contraseña?
                </button>
                <button
                  className={cx('font-medium text-primary-fg hover:underline')}
                  onClick={() => { setModo('register'); setRequiereMfa(false); setTouched(false); limpiar() }}
                >
                  Crear cuenta
                </button>
              </>
            )}
            {modo !== 'login' && (
              <button
                className="font-medium text-primary-fg hover:underline"
                onClick={() => { setModo('login'); setRequiereMfa(false); setTouched(false); limpiar() }}
              >
                Volver a iniciar sesión
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
