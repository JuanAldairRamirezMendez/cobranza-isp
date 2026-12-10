# ---- Etapa 1: compilar ----
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json

RUN npm install --legacy-peer-deps

COPY apps/web apps/web

ARG VITE_API_URL=http://127.0.0.1:3100
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build -w apps/web

# ---- Etapa 2: imagen final ----
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /app/apps/web/dist ./dist
COPY --from=build /app/apps/web/servidor.mjs ./servidor.mjs

EXPOSE 8443

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8443)+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "servidor.mjs"]
