import { useState } from 'react'
import { Button, Field, Icon, Select, Tabs, useToast } from '../ui'
import { roles, type Rol } from '../data'

export default function Auth({ onLogin }: { onLogin: (r: Rol) => void }) {
  const [mode, setMode] = useState<'login' | 'register' | 'recover'>('login')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [rol, setRol] = useState<Rol>('cobranza')
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const toast = useToast()
  const eErr = !email ? 'Ingrese su correo corporativo.' : !/^\S+@\S+\.\S+$/.test(email) ? 'El correo no es válido. Ejemplo: juan@netandes.pe' : ''
  const pErr = mode === 'recover' ? '' : !pass ? 'Ingrese su contraseña.' : pass.length < 8 ? 'La contraseña debe tener al menos 8 caracteres.' : ''
  const submit = (e: React.FormEvent) => {
    e.preventDefault(); setTouched(true)
    if (eErr || pErr) return
    setBusy(true)
    setTimeout(() => {
      setBusy(false)
      if (mode === 'recover') { setSent(true); return }
      toast('success', mode === 'login' ? 'Sesión iniciada correctamente' : 'Cuenta creada correctamente')
      onLogin(rol)
    }, 900)
  }
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-blue-700 to-slate-900 p-12 text-white lg:flex">
        <svg className="absolute inset-0 size-full opacity-10" aria-hidden="true"><defs><pattern id="g" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="white" strokeWidth="1" /></pattern></defs><rect width="100%" height="100%" fill="url(#g)" /></svg>
        <div className="relative flex items-center gap-3 text-xl font-bold"><span className="grid size-10 place-items-center rounded-md bg-white/15"><Icon n="wifi" /></span>NetAndes Telecom</div>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-bold leading-tight">Cobranza clara para 1,800 hogares conectados.</h2>
          <p className="mt-4 text-lg text-blue-100">Genere cobros, registre pagos y envíe recordatorios desde un solo lugar. Adiós al Excel.</p>
        </div>
        <p className="relative text-sm text-blue-200">Sistema de Cobranza v2 · Lima Norte</p>
      </aside>
      <main className="grid place-items-center p-6">
        <div className="w-full max-w-md anim-page" key={mode}>
          <h1 className="text-2xl font-bold">{mode === 'login' ? 'Bienvenido de nuevo' : mode === 'register' ? 'Crear cuenta' : 'Recuperar contraseña'}</h1>
          <p className="mt-1 mb-6 text-muted">{mode === 'login' ? 'Ingrese con su cuenta corporativa.' : mode === 'register' ? 'Complete sus datos para solicitar acceso.' : 'Le enviaremos un enlace para restablecerla.'}</p>
          {mode !== 'recover' && <div className="mb-5"><Tabs tabs={[{ id: 'login', label: 'Iniciar sesión' }, { id: 'register', label: 'Registrarse' }]} value={mode} onChange={(v) => { setMode(v as 'login'); setTouched(false) }} /></div>}
          {sent ? (
            <div className="rounded-md border border-success bg-success/10 p-4 text-success-fg" role="status"><p className="flex items-center gap-2 font-semibold"><Icon n="check" />Revise su bandeja</p><p className="mt-1 text-sm">Si {email} existe, recibirá las instrucciones en unos minutos.</p></div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-4">
              {mode === 'register' && <Field label="Nombres completos" placeholder="Ej. Juan Pérez" required />}
              <Field label="Correo electrónico" type="email" placeholder="usuario@netandes.pe" value={email} onChange={(e) => setEmail(e.target.value)} error={touched ? eErr : ''} ok={!eErr && !!email} required autoComplete="email" />
              {mode !== 'recover' && <Field label="Contraseña" type="password" placeholder="Mínimo 8 caracteres" value={pass} onChange={(e) => setPass(e.target.value)} error={touched ? pErr : ''} ok={!pErr && !!pass} required autoComplete="current-password" />}
              {mode !== 'recover' && <Select label="Ingresar como (demo de roles)" value={rol} onChange={(e) => setRol(e.target.value as Rol)}>{Object.entries(roles).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>}
              <Button type="submit" loading={busy} className="w-full">{mode === 'login' ? 'Iniciar sesión' : mode === 'register' ? 'Crear cuenta' : 'Enviar enlace'}</Button>
            </form>
          )}
          <div className="mt-5 text-center text-sm">
            {mode === 'login' && <button className="font-medium text-primary-fg hover:underline" onClick={() => { setMode('recover'); setTouched(false) }}>¿Olvidó su contraseña?</button>}
            {mode === 'recover' && <button className="font-medium text-primary-fg hover:underline" onClick={() => { setMode('login'); setSent(false) }}>Volver a iniciar sesión</button>}
          </div>
          <p className="mt-8 text-center"><code className="rounded-sm bg-surface2 px-2 py-0.5 text-xs text-muted">POST /auth/login · POST /auth/register</code></p>
        </div>
      </main>
    </div>
  )
}
