# ---- Etapa 1: compilar ----
# Monorepo: se copian los workspaces (monolito, notificaciones-service, packages/eventos)
# para poder resolver @cobranza/eventos durante el build de notificaciones-service.
FROM node:22-alpine AS build
WORKDIR /app

# package.json y lockfile del monorepo
COPY package.json package-lock.json ./
# Todos los package.json de los workspaces (necesarios para que npm ci resuelva el lock)
COPY services/notificaciones-service/package.json services/notificaciones-service/package.json
COPY services/auth-service/package.json services/auth-service/package.json
COPY services/clientes-service/package.json services/clientes-service/package.json
COPY services/cobranza-service/package.json services/cobranza-service/package.json
COPY packages/comun/package.json packages/comun/package.json
COPY packages/eventos/package.json packages/eventos/package.json

RUN npm ci

# Código fuente completo
COPY . .

# El build del servicio ejecuta: prisma generate -> nest build -> copy-generated.
RUN npm run build -w @cobranza/comun && npm run build -w @cobranza/eventos && npm run build -w services/notificaciones-service

# ---- Etapa 2: imagen final ----
# Reutiliza node_modules de la etapa de compilación (con @prisma/client ya generado
# y el CLI de Prisma) para evitar regeneraciones que rompen el import ESM.
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

# Copiar node_modules raíz (deps hoisted) y luego node_modules del workspace (deps específicas como @nestjs/pino)
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/services/notificaciones-service/dist ./dist
COPY --from=build /app/services/notificaciones-service/prisma ./prisma
COPY --from=build /app/services/notificaciones-service/prisma.config.ts ./prisma.config.ts
# @cobranza/eventos: el node_modules trae el symlink file:../../packages/eventos;
# se copia el paquete compilado para que el import ESM funcione en runtime.
COPY --from=build /app/packages/comun/package.json ./packages/comun/package.json
COPY --from=build /app/packages/comun/dist ./packages/comun/dist
COPY --from=build /app/packages/eventos/package.json ./packages/eventos/package.json
COPY --from=build /app/packages/eventos/dist ./packages/eventos/dist

# Ejecutar sin privilegios de root.
USER node
EXPOSE 3001

# Si /notificaciones no responde, la plataforma reinicia el contenedor.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3001)+'/notificaciones').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Aplica migraciones pendientes y arranca. DATABASE_URL la inyecta Railway.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]