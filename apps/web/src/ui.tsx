import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'

const P: Record<string, string> = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  users: 'M16 11a4 4 0 10-8 0 4 4 0 008 0zM4 21a8 8 0 0116 0',
  layers: 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5',
  card: 'M3 6h18v12H3zM3 10h18M7 15h3',
  bell: 'M6 16V11a6 6 0 1112 0v5l2 2H4l2-2zM10 21h4',
  chart: 'M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2-1-2-4-2 1-2-1-1-2h-4l-1 2-2 1-2-1-2 4 2 1v2l-2 1 2 4 2-1 2 1 1 2h4l1-2 2-1 2 1 2-4-2-1z',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5',
  plus: 'M12 5v14M5 12h14',
  x: 'M6 6l12 12M18 6L6 18',
  check: 'M5 13l4 4L19 7',
  warn: 'M12 3l10 18H2L12 3zM12 10v5M12 18v.01',
  menu: 'M4 6h16M4 12h16M4 18h16',
  chev: 'M9 6l6 6-6 6',
  down: 'M6 9l6 6 6-6',
  left: 'M15 6l-6 6 6 6',
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
  moon: 'M20 14A8 8 0 019.5 4 8 8 0 1020 14z',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  eyeoff: 'M3 3l18 18M10 6a9 9 0 0112 6 12 12 0 01-3 3.5M6.5 7.5A12 12 0 002 12s4 7 10 7a9 9 0 004-1',
  edit: 'M4 20h4L19 9l-4-4L4 16v4z',
  download: 'M12 4v12M7 11l5 5 5-5M5 20h14',
  upload: 'M12 16V4M7 9l5-5 5 5M5 20h14',
  send: 'M3 11l18-8-8 18-2-8-8-2z',
  logout: 'M9 4H4v16h5M16 8l4 4-4 4M20 12H9',
  server: 'M4 4h16v6H4zM4 14h16v6H4zM8 7v.01M8 17v.01',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z',
  inbox: 'M3 13l3-8h12l3 8v6H3v-6zM3 13h5l1 3h6l1-3h5',
  wifi: 'M2 9a15 15 0 0120 0M5 13a10 10 0 0114 0M8.5 16.5a5 5 0 017 0M12 20v.01',
}
export const Icon = ({ n, className = 'size-5' }: { n: keyof typeof P | string; className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true"><path d={P[n]} /></svg>
)
export const cx = (...a: (string | false | undefined | null)[]) => a.filter(Boolean).join(' ')

type BV = 'primary' | 'secondary' | 'ghost' | 'danger'
export function Button({ variant = 'primary', loading, icon, children, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BV; loading?: boolean; icon?: string }) {
  const v = {
    primary: 'bg-primary text-white hover:bg-primary-hover hover:shadow-md',
    secondary: 'bg-surface border border-line text-fg hover:bg-surface2',
    ghost: 'text-fg hover:bg-surface2',
    danger: 'bg-danger text-white hover:brightness-90',
  }[variant]
  return (
    <button {...p} disabled={p.disabled || loading} className={cx('inline-flex items-center justify-center gap-2 rounded-md px-4 min-h-10 text-sm font-medium transition-all duration-200 ease-out hover:-translate-y-px active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none', v, className)}>
      {loading ? <Spinner size="sm" /> : icon && <Icon n={icon} className="size-4" />}
      {children}
    </button>
  )
}
export function IconButton({ n, label, ...p }: { n: string; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...p} aria-label={label} title={label} className={cx('grid place-items-center size-10 rounded-md text-muted hover:text-fg hover:bg-surface2 transition-all duration-200 ease-out active:scale-95', p.className)}><Icon n={n} /></button>
}
export function Spinner({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const s = { sm: 'size-4 border-2', md: 'size-6 border-2', lg: 'size-10 border-[3px]' }[size]
  return <span role="status" aria-label="Cargando" className={cx('inline-block rounded-full border-current border-t-transparent animate-spin', s)} />
}

export function Field({ label, error, ok, hint, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; ok?: boolean; hint?: string }) {
  const id = 'f-' + label.replace(/\W/g, '')
  const [k, setK] = useState(0)
  useEffect(() => { if (error) setK((x) => x + 1) }, [error])
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium mb-1.5">{label}{p.required && <span className="text-danger-fg"> *</span>}</label>
      <div className="relative">
        <input id={id} {...p} aria-invalid={!!error} aria-describedby={error ? id + '-e' : undefined} key={k}
          className={cx('w-full min-h-10 rounded-md border bg-surface px-3 text-base placeholder:text-muted/70 transition-all duration-200 ease-out focus:outline-none focus:ring-4', error ? 'border-danger focus:ring-danger/20 anim-shake' : ok ? 'border-success focus:ring-success/20' : 'border-line focus:border-primary focus:ring-primary/20')} />
        {ok && !error && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-success-fg anim-pop"><Icon n="check" className="size-4" /></span>}
      </div>
      {error && <p id={id + '-e'} role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm text-danger-fg"><Icon n="warn" className="size-4 shrink-0" />{error}</p>}
      {hint && !error && <p className="mt-1.5 text-sm text-muted">{hint}</p>}
    </div>
  )
}
export function Select({ label, children, className, ...p }: { label: string; className?: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = 's-' + label.replace(/\W/g, '')
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium mb-1.5">{label}</label>
      <select id={id} {...p} className="w-full min-h-10 rounded-md border border-line bg-surface px-3 text-base transition-all duration-200 focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/20">{children}</select>
    </div>
  )
}
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cx('relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ease-out', checked ? 'bg-primary' : 'bg-line')}>
      <span className={cx('absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out', checked && 'translate-x-5')} />
    </button>
  )
}
export const Card = ({ children, className, hover }: { children: ReactNode; className?: string; hover?: boolean }) => (
  <div className={cx('rounded-lg border border-line bg-surface shadow-sm', hover && 'transition-all duration-200 ease-out hover:-translate-y-1 hover:shadow-lg', className)}>{children}</div>
)
const tones = { success: 'bg-success/15 text-success-fg', warning: 'bg-warning/20 text-warning-fg', danger: 'bg-danger/15 text-danger-fg', info: 'bg-primary/15 text-primary-fg', neutral: 'bg-surface2 text-muted' }
export const Badge = ({ tone = 'neutral', children }: { tone?: keyof typeof tones; children: ReactNode }) => (
  <span className={cx('inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-xs font-semibold', tones[tone])}><span className="size-1.5 rounded-full bg-current" />{children}</span>
)
export const estadoTone = (e: string) => ({ activo: 'success', Total: 'success', Enviado: 'success', suspendido: 'warning', Parcial: 'warning', Pendiente: 'info', moroso: 'danger', Vencido: 'danger', Error: 'danger', Rechazado: 'warning' }[e] as keyof typeof tones) ?? 'neutral'
export const EstadoBadge = ({ e }: { e: string }) => <Badge tone={estadoTone(e)}>{e.charAt(0).toUpperCase() + e.slice(1)}</Badge>

export function Progress({ value, label }: { value?: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-2 w-full overflow-hidden rounded-full bg-surface2">
      {value === undefined ? <div className="h-full w-1/4 rounded-full bg-primary indeterminate" /> : <div className="h-full rounded-full bg-primary transition-all duration-300 ease-out" style={{ width: value + '%' }} />}
    </div>
  )
}
export const Skeleton = ({ className }: { className?: string }) => <div className={cx('skeleton', className)} />
export const TableSkeleton = ({ rows = 6 }: { rows?: number }) => (
  <div className="p-4 space-y-3" aria-busy="true" aria-label="Cargando tabla">{Array.from({ length: rows }, (_, i) => <div key={i} className="flex gap-4"><Skeleton className="h-9 w-1/4" /><Skeleton className="h-9 w-1/6" /><Skeleton className="h-9 flex-1" /><Skeleton className="h-9 w-20" /></div>)}</div>
)
export function Empty({ title, text, action, onAction }: { title: string; text: string; action?: string; onAction?: () => void }) {
  return (
    <div className="grid place-items-center gap-3 px-6 py-14 text-center">
      <svg viewBox="0 0 120 90" className="w-32" aria-hidden="true"><rect x="10" y="20" width="100" height="60" rx="8" fill="var(--surface-2)" stroke="var(--border)" strokeWidth="2" /><path d="M10 50h30l8 12h24l8-12h30" fill="none" stroke="var(--border)" strokeWidth="2" /><circle cx="90" cy="20" r="14" fill="var(--primary)" opacity=".15" /><path d="M84 20h12M90 14v12" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" /></svg>
      <h3 className="text-lg font-semibold">{title}</h3><p className="max-w-sm text-muted">{text}</p>
      {action && <Button icon="plus" onClick={onAction}>{action}</Button>}
    </div>
  )
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    const el = ref.current!
    const f = () => Array.from(el.querySelectorAll<HTMLElement>('button,input,select,textarea,a[href],[tabindex]:not([tabindex="-1"])')).filter((x) => !(x as HTMLButtonElement).disabled)
    f()[1]?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab') { const l = f(); const a = l[0], z = l[l.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() } }
    }
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('keydown', key); prev?.focus() }
  }, [])
  const contenido = (
    <div className="fixed inset-0 z-50 grid place-items-start justify-items-center overflow-y-auto bg-slate-900/60 p-4 sm:py-12 anim-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={cx('w-full rounded-lg bg-surface shadow-lg anim-modal', wide ? 'max-w-3xl' : 'max-w-xl')}>
        <div className="flex items-center justify-between border-b border-line px-6 py-4"><h2 className="text-xl font-semibold">{title}</h2><IconButton n="x" label="Cerrar" onClick={onClose} /></div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
  return typeof document !== 'undefined' ? createPortal(contenido, document.body) : contenido
}
export function Tabs({ tabs, value, onChange }: { tabs: { id: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)} className={cx('relative whitespace-nowrap px-4 py-3 text-sm font-medium transition-colors duration-200', value === t.id ? 'text-primary-fg' : 'text-muted hover:text-fg')}>
          {t.label}<span className={cx('absolute inset-x-0 -bottom-px h-0.5 origin-left bg-primary transition-transform duration-300 ease-out', value === t.id ? 'scale-x-100' : 'scale-x-0')} />
        </button>
      ))}
    </div>
  )
}
export const TabPanel = ({ k, children }: { k: string; children: ReactNode }) => <div key={k} role="tabpanel" className="pt-5 anim-page">{children}</div>

export const PageHeader = ({ title, sub, actions, api }: { title: string; sub: string; actions?: ReactNode; api?: string[] }) => (
  <div className="mb-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-bold tracking-tight">{title}</h1><p className="mt-1 text-muted">{sub}</p></div>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </div>
    {api && <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Endpoints de API"><span className="text-xs font-semibold uppercase tracking-wide text-muted">API</span>{api.map((a) => <code key={a} className="rounded-sm bg-surface2 px-2 py-0.5 text-xs text-muted">{a}</code>)}</div>}
  </div>
)

type TT = 'success' | 'error' | 'warning'
const ToastCtx = createContext<(t: TT, m: string) => void>(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, set] = useState<{ id: number; t: TT; m: string }[]>([])
  const push = (t: TT, m: string) => { const id = Date.now() + Math.random(); set((x) => [...x, { id, t, m }]); setTimeout(() => set((x) => x.filter((i) => i.id !== id)), 4000) }
  const c = { success: 'border-success text-success-fg', error: 'border-danger text-danger-fg', warning: 'border-warning text-warning-fg' }
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed right-4 top-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2" role="status" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className={cx('flex items-start gap-3 rounded-md border-l-4 bg-surface p-4 shadow-lg anim-toast', c[i.t])}>
            <Icon n={i.t === 'success' ? 'check' : 'warn'} /><p className="flex-1 text-sm font-medium text-fg">{i.m}</p>
            <button aria-label="Cerrar aviso" className="text-muted hover:text-fg" onClick={() => set((x) => x.filter((y) => y.id !== i.id))}><Icon n="x" className="size-4" /></button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
export function useLoading(ms = 700, dep?: unknown) {
  const [l, set] = useState(true)
  useEffect(() => { set(true); const t = setTimeout(() => set(false), ms); return () => clearTimeout(t) }, [dep])
  return l
}
export function useCount(to: number, ms = 900) {
  const [v, set] = useState(0)
  useEffect(() => { let s: number | undefined, r: number; const f = (t: number) => { s ??= t; const p = Math.min((t - s) / ms, 1); set(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) r = requestAnimationFrame(f) }; r = requestAnimationFrame(f); return () => cancelAnimationFrame(r) }, [to])
  return v
}
export const Th = ({ children, className }: { children?: ReactNode; className?: string }) => <th scope="col" className={cx('px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted whitespace-nowrap', className)}>{children}</th>
export const Td = ({ children, className }: { children?: ReactNode; className?: string }) => <td className={cx('px-4 py-3 text-sm', className)}>{children}</td>
export const Tr = ({ children, onClick }: { children: ReactNode; onClick?: () => void }) => <tr onClick={onClick} className="border-t border-line transition-colors duration-150 hover:bg-primary/5">{children}</tr>
