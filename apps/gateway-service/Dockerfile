# ---- Etapa 1: compilar ----
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/gateway-service/package.json apps/gateway-service/package.json

RUN npm ci

COPY . .

RUN npm run build -w apps/gateway-service

# ---- Etapa 2: imagen final ----
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/gateway-service/dist ./dist
COPY --from=build /app/apps/gateway-service/prisma ./prisma
COPY --from=build /app/apps/gateway-service/prisma.config.ts ./prisma.config.ts

EXPOSE 3000

# Si /health no responde, la plataforma reinicia el contenedor.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/main.js"]
