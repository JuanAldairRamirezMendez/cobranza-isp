import { describe, expect, it, vi, beforeEach } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ToastProvider } from './ui'
import Auth from './pages/Auth'
import Config from './pages/Config'
import { ROLES, estadoLegible, money } from './data'
import { login, logout, fetchPerfil } from './api'

describe('Frontend utilidades y permisos', () => {
  it('formatea montos en soles y estados legibles', () => {
    expect(money(99.9)).toContain('99.90')
    expect(estadoLegible('PENDIENTE')).toBe('Pendiente')
    expect(estadoLegible('PAGADO')).toBe('Total')
  })

  it('restringe navegación por rol', () => {
    expect(ROLES.ADMIN.nav).toContain('config')
    expect(ROLES.ADMIN.nav).toContain('reportes')
    expect(ROLES.GERENCIA.nav).not.toContain('clientes')
    expect(ROLES.AUDITOR.nav).toEqual(['dashboard', 'reportes', 'config'])
  })
})

describe('Cliente API con cookie HttpOnly', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('envía credentials: include en login sin usar localStorage', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ acceso: 'jwt-demo' }), { status: 200 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await login('admin@netandes.pe', 'DemoNetAndes_2026')
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/auth/login'),
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
      }),
    )
  })

  it('cierra sesión llamando a POST /auth/logout con credentials: include', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await logout()
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/auth/logout'),
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    )
  })

  it('devuelve error legible cuando el backend responde 400', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Credenciales inválidas' }), { status: 400 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchPerfil()).rejects.toThrow('Credenciales inválidas')
  })
})

describe('Renderizado de páginas Auth y Config', () => {
  it('renderiza login, recuperación y auto-registro en Auth', () => {
    const html = renderToStaticMarkup(
      <Auth onLogin={async () => ({})} onRegister={async () => {}} />,
    )
    expect(html).toContain('Bienvenido de nuevo')
    expect(html).toContain('¿Olvidó su contraseña?')
    expect(html).toContain('Crear cuenta')
  })

  it('renderiza la sección MFA TOTP activa y pestaña Usuarios para ADMIN en Config', () => {
    const html = renderToStaticMarkup(
      <ToastProvider>
        <Config perfil={{ id: 1, correo: 'admin@netandes.pe', rol: 'ADMIN', mfaHabilitado: false }} />
      </ToastProvider>,
    )
    expect(html).toContain('Autenticación multifactor (TOTP)')
    expect(html).toContain('Configurar MFA')
    expect(html).toContain('Usuarios')
  })

  it('oculta la pestaña Usuarios para GERENCIA en Config', () => {
    const html = renderToStaticMarkup(
      <ToastProvider>
        <Config perfil={{ id: 2, correo: 'gerencia@netandes.pe', rol: 'GERENCIA', mfaHabilitado: true }} />
      </ToastProvider>,
    )
    expect(html).toContain('Activo')
    expect(html).not.toContain('>Usuarios<')
  })
})
