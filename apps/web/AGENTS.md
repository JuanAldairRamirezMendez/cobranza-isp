# apps/web - NetAndes Telecom Frontend

React 19 + Vite + Tailwind CSS v4 proyecto frontend del sistema de cobranza ISP.

## Development Server

```
npm run dev
```
Servidor en `http://127.0.0.1:8443` por defecto. El frontend se conecta al gateway en `http://127.0.0.1:3100` (demo) o a la URL configurada en `VITE_API_URL`.

- Hot reload: Cambios en fuente se reflejan inmediatamente.
- Proxy al gateway: `VITE_API_URL=http://127.0.0.1:3100` en modo demo.

## Project Structure

- `src/main.tsx` - React entrypoint; importa `src/index.css` y monta `src/App.tsx` en `#root`
- `src/App.tsx` - Componente principal de la aplicación y punto de partida usual para UI
- `src/index.css` - Punto de entrada global CSS e import de Tailwind CSS v4
- `index.html` - Capa HTML de Vite con `#root` y carga de `src/main.tsx`
- `package.json` - Dependencias y scripts de Vite build/serve/preview
- `vite.config.ts` - Configuración mínima Vite: React, Tailwind v4, alias `@` para `src`
- `tsconfig.json` - Configuración TypeScript con paths `@/*` → `src/*`

## Dependencies

- Runtime: React 19 y React DOM 19
- Styling: Tailwind CSS v4 con el plugin `@tailwindcss/vite`
- Build tooling: Vite 8, TypeScript 5.7, `@vitejs/plugin-react`
- Formatting: oxfmt

## Dependencias por slice (estado actual)

- W3: vite.config.ts sin Figma, proxy VITE_API_URL configurado.
- W4: api/client.ts, types.ts, endpoints.ts conectados al backend real.
- W5: páginas con datos reales (Dashboard, Clientes, Planes, Cobros, etc.).

## Styling

Tailwind CSS v4 a través del plugin `@tailwindcss/vite` en `vite.config.ts`.
`src/index.css` importa Tailwind con `@import 'tailwindcss'`. Usar clases utility directamente en JSX.
Capas global: `@layer base { ... }` para estilos de elemento, resets y defaults de `body`, `button`, `input`.

Type-check: `npx tsc --noEmit` desde la raíz del monorepo.
Build: `npm run build -w apps/web` o `npx vite build` dentro de `apps/web/`.