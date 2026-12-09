# ---- Etapa 1: compilar ----
# Monorepo: el contexto de build es la RAÍZ del repositorio
# (docker compose usa context: . + dockerfile: apps/auth-service/Dockerfile).
FROM node:22-alpine AS build
WORKDIR /app

# package.json y lockfile del monorepo + los package.json de los workspaces
# (npm ci necesita resolver todos los workspaces del lockfile).
COPY package.json package-lock.json ./
COPY apps/notificaciones-service/package.json apps/notificaciones-service/package.json
COPY apps/auth-service/package.json apps/auth-service/package.json
COPY apps/clientes-service/package.json apps/clientes-service/package.json
COPY apps/cobranza-service/package.json apps/cobranza-service/package.json
COPY packages/comun/package.json packages/comun/package.json
COPY packages/eventos/package.json packages/eventos/package.json
COPY packages/comun/package.json packages/comun/package.json

RUN npm ci

# Código fuente completo
COPY . .

# El build del servicio ejecuta: prisma generate -> nest build -> copy-generated.
RUN npm run build -w @cobranza/comun && npm run build -w apps/auth-service

# ---- Etapa 2: imagen final ----
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

# Copiar node_modules raíz (deps hoisted)
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/auth-service/dist ./dist
COPY --from=build /app/apps/auth-service/prisma ./prisma
COPY --from=build /app/apps/auth-service/prisma.config.ts ./prisma.config.ts
COPY --from=build /app/packages/comun/package.json ./packages/comun/package.json
COPY --from=build /app/packages/comun/dist ./packages/comun/dist

# Ejecutar sin privilegios de root.
USER node
EXPOSE 3002

# Si /health no responde, la plataforma reinicia el contenedor.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3002)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Aplica migraciones pendientes y arranca. DATABASE_URL la inyecta Railway.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
