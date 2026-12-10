#!/usr/bin/env bash
# Copyright NetAndes Telecom 2026 — Detiene la demo sin borrar datos.
# Para eliminar también los volúmenes (base de datos, RabbitMQ) usa `down -v`,
# sabiendo que es destructivo.
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$RAIZ"

if [ ! -f .env ]; then
  echo "No existe .env." >&2
  exit 1
fi

# Los mismos valores de relleno que levantar.sh, para que Compose pueda
# interpolar las variables obligatorias al bajar el stack.
set -a
# shellcheck disable=SC1091
. ./.env
set +a
: "${JWT_SECRET:=demo_jwt_secret_para_emulador_de_32_caracteres}"
: "${INTERNO_TOKEN:=demo_interno_token_para_emulador_32_caracteres}"
export JWT_SECRET INTERNO_TOKEN

export COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-cobranza-isp}"

if [ -f .demo-panel.pid ]; then
  PID_PANEL="$(cat .demo-panel.pid 2>/dev/null || true)"
  if [ -n "$PID_PANEL" ] && kill -0 "$PID_PANEL" 2>/dev/null; then
    kill "$PID_PANEL" 2>/dev/null || true
  fi
  rm -f .demo-panel.pid
fi

docker compose --env-file .env -f docker-compose.yml -f infra/compose/docker-compose.demo.yml down
