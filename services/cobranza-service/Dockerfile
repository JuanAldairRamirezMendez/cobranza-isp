# ---- Etapa 1: compilar ----
# El contexto de build es la RAÍZ del repositorio.
FROM node:22-alpine AS build
WORKDIR /app

# package.json y lockfile del monorepo + todos los workspaces del lockfile
COPY package.json package-lock.json ./
COPY services/notificaciones-service/package.json services/notificaciones-service/package.json
COPY services/auth-service/package.json services/auth-service/package.json
COPY services/clientes-service/package.json services/clientes-service/package.json
COPY services/cobranza-service/package.json services/cobranza-service/package.json
COPY packages/comun/package.json packages/comun/package.json
COPY packages/eventos/package.json packages/eventos/package.json

RUN npm install --legacy-peer-deps
# El hoisting de npm puede no crear el node_modules del workspace (todo hoisted a raíz).
# Se garantiza el directorio para que el COPY de la etapa final no falle.
RUN mkdir -p services/cobranza-service/node_modules

COPY . .

# El build del servicio ejecuta: prisma generate -> nest build -> copy-generated.
RUN npm run build -w @cobranza/comun && npm run build -w @cobranza/eventos && npm run build -w services/cobranza-service

# ---- Etapa 2: imagen final ----
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

# Copiar node_modules raíz (deps hoisted) y luego node_modules del workspace (deps específicas como @nestjs/schedule)
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/services/cobranza-service/node_modules ./node_modules
COPY --from=build /app/services/cobranza-service/dist ./dist
COPY --from=build /app/services/cobranza-service/prisma ./prisma
COPY --from=build /app/services/cobranza-service/prisma.config.ts ./prisma.config.ts
COPY --from=build /app/services/cobranza-service/package.json ./package.json
COPY --from=build /app/packages/comun/package.json ./packages/comun/package.json
COPY --from=build /app/packages/comun/dist ./packages/comun/dist
COPY --from=build /app/packages/eventos/package.json ./packages/eventos/package.json
COPY --from=build /app/packages/eventos/dist ./packages/eventos/dist

USER node
EXPOSE 3005

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3005)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
