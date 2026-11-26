# ---- Etapa 1: compilar ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build

# ---- Etapa 2: imagen final ----
# Se reutiliza node_modules de la etapa de compilación (con @prisma/client ya generado y
# el CLI de Prisma) para evitar regeneraciones que rompen el import ESM de producción.
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/src/generated ./src/generated
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/prisma.config.ts ./prisma.config.ts
COPY --from=build /app/package.json ./package.json

# Ejecutar sin privilegios de root.
USER node
EXPOSE 3000

# Si /health no responde, la plataforma reinicia el contenedor.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Aplica migraciones pendientes y arranca. DATABASE_URL la inyecta Railway.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main"]