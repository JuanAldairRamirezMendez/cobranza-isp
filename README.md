# Cobranza ISP

Sistema de cobranza de internet (NetAndes Telecom, caso de estudio) construido con
**NestJS + PostgreSQL + Docker**, pensado para desplegarse en **Railway**.

## Requisitos
- Docker y Docker Compose
- Node.js 22 y npm (para desarrollo sin Docker)

## Cómo ejecutarlo (Docker)
```bash
cp .env.example .env        # y cambia DB_PASSWORD
docker compose up --build
curl localhost:3000/health  # -> {"status":"ok"}
```

## Desarrollo sin Docker
```bash
npm install
npm run start:dev
```

## Pruebas y base de datos
```bash
npx prisma migrate deploy                     # aplica migraciones en BD local
DB_NAME=cobranza_test npx prisma migrate deploy  # prepara BD de pruebas e2e
npm test                                      # unitarias
npm run test:e2e                              # extremo a extremo (usa cobranza_test)
npm run lint                                  # linter
npm run build                                 # compilación
```

## Estado
Ver `AGENTS.md` (convenciones y decisiones) y la lista de avance allí.
