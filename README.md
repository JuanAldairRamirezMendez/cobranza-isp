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

## Pruebas
```bash
npm test          # unitarias
npm run test:e2e  # extremo a extremo
```

## Estado
Ver `AGENTS.md` (convenciones y decisiones) y la lista de avance allí.
