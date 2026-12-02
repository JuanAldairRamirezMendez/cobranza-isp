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
CMD ["node", "dist/main.js"]