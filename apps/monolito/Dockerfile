# ---- Etapa 1: compilar ----
# Monorepo: el contexto de build es la RAÍZ del repositorio
# (docker compose usa context: . + dockerfile: apps/monolito/Dockerfile).
FROM node:22-alpine AS build
WORKDIR /app

# package.json y lockfile del monorepo + los package.json de los workspaces
# (npm ci necesita resolver todos los workspaces del lockfile).
COPY package.json package-lock.json ./
COPY apps/monolito/package.json apps/monolito/package.json
COPY apps/notificaciones-service/package.json apps/notificaciones-service/package.json
COPY apps/auth-service/package.json apps/auth-service/package.json
COPY apps/clientes-service/package.json apps/clientes-service/package.json
COPY apps/cobranza-service/package.json apps/cobranza-service/package.json
COPY packages/eventos/package.json packages/eventos/package.json

RUN npm ci

# Código fuente completo
COPY . .

# El build del monolito ejecuta: prisma generate -> nest build -> copy-generated.
RUN npm run build -w @cobranza/eventos && npm run build -w apps/monolito

# ---- Etapa 2: imagen final ----
# Se reutiliza node_modules de la etapa de compilación (con el cliente Prisma ya
# generado y el CLI de Prisma) para evitar regeneraciones en runtime.
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app/apps/monolito

COPY --from=build /app/node_modules /app/node_modules
COPY --from=build /app/apps/monolito/dist ./dist
COPY --from=build /app/apps/monolito/prisma ./prisma
COPY --from=build /app/apps/monolito/prisma.config.ts ./prisma.config.ts
COPY --from=build /app/apps/monolito/package.json ./package.json
# @cobranza/eventos: node_modules trae el symlink file:../../packages/eventos;
# se copia el paquete compilado para que el import ESM funcione en runtime.
COPY --from=build /app/packages/eventos/package.json /app/packages/eventos/package.json
COPY --from=build /app/packages/eventos/dist /app/packages/eventos/dist

# Ejecutar sin privilegios de root.
USER node
EXPOSE 3000

# Si /health no responde, la plataforma reinicia el contenedor.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Aplica migraciones pendientes y arranca. DATABASE_URL la inyecta Railway.
CMD ["sh", "-c", "/app/node_modules/.bin/prisma migrate deploy && node dist/main.js"]
