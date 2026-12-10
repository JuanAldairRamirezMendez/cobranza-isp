# ---- Etapa 1: compilar ----
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY services/gateway-service/package.json services/gateway-service/package.json
COPY packages/comun/package.json packages/comun/package.json
COPY packages/comun/tsconfig.json packages/comun/tsconfig.json
COPY packages/comun/src packages/comun/src

RUN npm install --legacy-peer-deps

# Compilar @cobranza/comun primero
RUN npm run build -w packages/comun

COPY . .

RUN npm run build -w services/gateway-service

# ---- Etapa 2: imagen final ----
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/services/gateway-service/dist ./dist
COPY --from=build /app/services/gateway-service/prisma ./prisma
COPY --from=build /app/services/gateway-service/prisma.config.ts ./prisma.config.ts
# @cobranza/comun: copiar el paquete compilado para que el import ESM funcione en runtime
COPY --from=build /app/packages/comun/dist ./packages/comun/dist
COPY --from=build /app/packages/comun/package.json ./packages/comun/package.json

EXPOSE 3000

# Si /health no responde, la plataforma reinicia el contenedor.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/main.js"]
