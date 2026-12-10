import { useEffect, useState } from 'react'
import { Icon, IconButton, ToastProvider, cx, useToast } from './ui'
import { ROLES, type RutaNav } from './data'
import type { Perfil } from './api/types'
import { fetchPerfil, login, logout, registrarCuenta } from './api'
import Auth from './pages/Auth'
import Dashboard from './pages/Dashboard'
import Clientes from './pages/Clientes'
import Planes from './pages/Planes'
import Cobros from './pages/Cobros'
import Notificaciones from './pages/Notificaciones'
import Reportes from './pages/Reportes'
import Config from './pages/Config'

const NAV: Record<RutaNav, [string, string]> = {
  dashboard: ['Dashboard', 'home'],
  clientes: ['Clientes', 'users'],
  planes: ['Planes y contratos', 'layers'],
  cobros: ['Cobros y pagos', 'card'],
  notificaciones: ['Recordatorios', 'bell'],
  reportes: ['Reportes y auditoría', 'chart'],
  config: ['Configuración', 'gear'],
}

export default function App() {
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    let activo = true
    const restaurar = async () => {
      try {
        const p = await fetchPerfil()
        if (activo) setPerfil(p)
      } catch {
        if (activo) setPerfil(null)
      } finally {
        if (activo) setCargando(false)
      }
    }
    void restaurar()
    const alExpirar = () => setPerfil(null)
    window.addEventListener('sessionexpired', alExpirar)
    return () => {
      activo = false
      window.removeEventListener('sessionexpired', alExpirar)
    }
  }, [])

  const handleLogin = async (
    correo: string,
    contrasena: string,
    codigoMfa?: string,
  ): Promise<{ requiereMfa?: boolean }> => {
    const res = await login(correo, contrasena, codigoMfa)
    if (res.requiereMfa) {
      return { requiereMfa: true }
    }
    const p = await fetchPerfil()
    setPerfil(p)
    return {}
  }

  const handleRegister = async (nombre: string, correo: string, contrasena: string) => {
    await registrarCuenta(nombre, correo, contrasena)
    const p = await fetchPerfil()
    setPerfil(p)
  }

  const handleLogout = () => {
    void logout()
    setPerfil(null)
  }

  if (cargando) {
    return (
      <div className="grid min-h-screen place-items-center text-muted">Cargando…</div>
    )
  }

  return (
    <ToastProvider>
      {perfil ? (
        <Shell perfil={perfil} onLogout={handleLogout} />
      ) : (
        <Auth onLogin={handleLogin} onRegister={handleRegister} />
      )}
    </ToastProvider>
  )
}

function Shell({
  perfil,
  onLogout,
}: {
  perfil: Perfil
  onLogout: () => void
}) {
  const rol = perfil.rol
  const info = ROLES[rol]
  const rutas = info.nav
  const [ruta, setRuta] = useState<RutaNav>(rutas[0] ?? 'dashboard')
  const [collapsed, setCollapsed] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [dark, setDark] = useState(false)
  const [menu, setMenu] = useState(false)
  const [detail, setDetail] = useState(false)
  const toast = useToast()

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  const go = (r: string, d = false) => {
    if (rutas.includes(r as RutaNav)) setRuta(r as RutaNav)
    setDetail(d)
    setMobile(false)
    setMenu(false)
    window.scrollTo(0, 0)
  }

  const side = (
    <nav aria-label="Principal" className="flex-1 space-y-1 p-3">
      {rutas.map((id) => (
        <button
          key={id}
          onClick={() => go(id)}
          aria-current={ruta === id ? 'page' : undefined}
          title={NAV[id][0]}
          className={cx(
            'flex w-full items-center gap-3 rounded-md px-3 min-h-10 text-sm font-medium transition-all duration-200 ease-out',
            ruta === id
              ? 'bg-primary text-white shadow-sm'
              : 'text-slate-300 hover:bg-white/10 hover:text-white',
          )}
        >
          <Icon n={NAV[id][1]} className="size-5 shrink-0" />
          <span className={cx('truncate', collapsed && 'lg:hidden')}>{NAV[id][0]}</span>
        </button>
      ))}
    </nav>
  )

  const Page = {
    dashboard: <Dashboard rol={rol} go={go} />,
    clientes: <Clientes readOnly={rol !== 'COBRANZA' && rol !== 'ADMIN'} puedeEliminar={rol === 'ADMIN'} />,
    planes: <Planes onCobro={() => go('cobros', true)} puedeEditar={rol === 'ADMIN' || rol === 'COBRANZA'} />,
    cobros: <Cobros key={String(detail)} initial={detail} rol={rol} />,
    notificaciones: <Notificaciones rol={rol} />,
    reportes: <Reportes rol={rol} />,
    config: <Config perfil={perfil} />,
  }[ruta]

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[70] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-white"
      >
        Saltar al contenido
      </a>
      {mobile && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setMobile(false)}
        ></div>
      )}
      <aside
        className={cx(
          'fixed inset-y-0 left-0 z-40 flex flex-col bg-slate-900 transition-all duration-300 ease-out',
          collapsed ? 'lg:w-[72px]' : 'lg:w-64',
          'w-64',
          mobile ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
      >
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-4 text-white">
          <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary">
            <Icon n="wifi" />
          </span>
          <span className={cx('font-bold', collapsed && 'lg:hidden')}>NetAndes</span>
        </div>
        {side}
        <button
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? 'Expandir menú' : 'Contraer menú'}
          className="hidden h-12 items-center gap-3 border-t border-white/10 px-6 text-slate-300 hover:text-white lg:flex"
        >
          <Icon
            n={collapsed ? 'left' : 'right'}
            className={cx('size-5 transition-transform duration-300', collapsed && 'rotate-180')}
          />
          <span className={cx('text-sm', collapsed && 'hidden')}>Contraer</span>
        </button>
      </aside>
      <div className={cx('transition-all duration-300 ease-out', collapsed ? 'lg:pl-[72px]' : 'lg:pl-64')}>
        <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
          <div className="flex h-16 items-center gap-2 px-4 sm:px-6">
            <IconButton
              n="menu"
              label="Abrir menú"
              className="lg:hidden"
              onClick={() => setMobile(true)}
            />
            <nav aria-label="Migas de pan" className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-muted sm:inline">NetAndes</span>
              <Icon n="chev" className="hidden size-4 text-muted sm:block" />
              <span key={ruta} className="truncate font-semibold anim-page">
                {NAV[ruta]?.[0] || ruta}
              </span>
            </nav>
            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              <IconButton
                n={dark ? 'sun' : 'moon'}
                label={dark ? 'Usar modo claro' : 'Usar modo oscuro'}
                onClick={() => setDark(!dark)}
              />
              <div className="relative">
                <button
                  onClick={() => setMenu(!menu)}
                  aria-expanded={menu}
                  aria-haspopup="menu"
                  className="flex min-h-10 items-center gap-2 rounded-md px-2 transition-colors hover:bg-surface2"
                >
                  <span className="grid size-8 place-items-center rounded-full bg-primary text-sm font-semibold text-white">
                    {(perfil.correo[0] ?? '?').toUpperCase()}
                  </span>
                  <span className="hidden text-left text-sm leading-tight md:block">
                    <b className="block">{info.label}</b>
                    <span className="text-muted">{perfil.correo}</span>
                  </span>
                  <Icon n="down" className="size-4" />
                </button>
                {menu && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-56 rounded-md border border-line bg-surface p-1 shadow-lg anim-modal"
                  >
                    <p className="px-3 py-2 text-xs text-muted">{perfil.correo}</p>
                    <button
                      role="menuitem"
                      className="flex w-full items-center gap-2 rounded-sm px-3 py-2 text-sm hover:bg-surface2"
                      onClick={() => go('config')}
                    >
                      <Icon n="users" className="size-4" /> Mi perfil
                    </button>
                    <button
                      role="menuitem"
                      className="flex w-full items-center gap-2 rounded-sm px-3 py-2 text-sm text-danger-fg hover:bg-surface2"
                      onClick={() => {
                        toast('success', 'Sesión cerrada')
                        onLogout()
                      }}
                    >
                      <Icon n="logout" className="size-4" /> Cerrar sesión
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>
        <main id="main" key={ruta} className="mx-auto max-w-[1600px] p-4 sm:p-6 anim-page">
          {Page}
        </main>
      </div>
    </div>
  )
}
