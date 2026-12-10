#!/usr/bin/env bash
# Copyright NetAndes Telecom 2026 — Levanta la demo local con AWS Emulator.
# Uso: ./scripts/demo-aws/levantar.sh
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$RAIZ"

DEMO_FLUJO="${DEMO_FLUJO:-true}"
for arg in "$@"; do
  case "$arg" in
    --sin-datos) DEMO_FLUJO=false ;;
  esac
done

for comando in docker curl node; do
  if ! command -v "$comando" >/dev/null 2>&1; then
    echo "Falta el comando '$comando'. Instálalo antes de continuar." >&2
    exit 1
  fi
done

if [ ! -f .env ]; then
  echo "No existe .env. Copia .env.example a .env y completa los valores." >&2
  exit 1
fi

# Carga DB_PASSWORD, JWT_SECRET, ADMIN_CORREO, etc. sin imprimirlos.
set -a
# shellcheck disable=SC1091
. ./.env
set +a

# Valores de demostración para un .env mínimo. No se escriben en disco y solo
# se usan si el .env no define los suyos. No son secretos reales.
: "${JWT_SECRET:=demo_jwt_secret_para_emulador_de_32_caracteres}"
: "${INTERNO_TOKEN:=demo_interno_token_para_emulador_32_caracteres}"
: "${ADMIN_NOMBRE:=Administrador Demo}"
: "${ADMIN_CORREO:=admin@netandes.pe}"
: "${ADMIN_PASSWORD:=DemoNetAndes_2026}"
export JWT_SECRET INTERNO_TOKEN ADMIN_NOMBRE ADMIN_CORREO ADMIN_PASSWORD

export USER_UID="$(id -u)"
export USER_GID="$(id -g)"
export COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-cobranza-isp}"

# El monolito legado (api) no se levanta: el gateway es el punto de entrada.
# Si el puerto 3000 ya está ocupado por otro proyecto, se usa 3100.
: "${GATEWAY_PORT:=3000}"
if [ "$GATEWAY_PORT" = "3000" ] && (exec 3<>/dev/tcp/127.0.0.1/3000) 2>/dev/null; then
  GATEWAY_PORT=3100
fi
export GATEWAY_PORT
export GATEWAY_URL="${GATEWAY_URL:-http://127.0.0.1:${GATEWAY_PORT}}"
export WEB_PORT="${WEB_PORT:-8443}"
export WEB_URL="${WEB_URL:-http://127.0.0.1:${WEB_PORT}}"
export VITE_API_URL="${VITE_API_URL:-/api}"

COMPOSE=(docker compose --env-file .env -f docker-compose.yml -f infra/compose/docker-compose.demo.yml)
DIR_EMULADOR="$HOME/.aws/emulator/9297"

mkdir -p "$HOME/.aws/emulator"

echo "==> Construyendo y arrancando AWS Emulator"
"${COMPOSE[@]}" build aws-emulator
"${COMPOSE[@]}" up -d aws-emulator

ID_EMULADOR="$("${COMPOSE[@]}" ps -q aws-emulator)"
for intento in $(seq 1 120); do
  if [ -f "$DIR_EMULADOR/emulator_credentials" ] && [ -f "$DIR_EMULADOR/ca.pem" ]; then
    break
  fi
  if ! docker inspect -f '{{.State.Running}}' "$ID_EMULADOR" >/dev/null 2>&1; then
    echo "El contenedor del emulador se detuvo. Logs:" >&2
    docker logs "$ID_EMULADOR" >&2 || true
    exit 1
  fi
  if [ "$intento" -eq 120 ]; then
    echo "El emulador no generó sus credenciales en 120 s. Logs:" >&2
    docker logs "$ID_EMULADOR" >&2 || true
    exit 1
  fi
  sleep 1
done

AWS_ACCESS_KEY_ID="$(awk -F= '/aws_access_key_id/{gsub(/[[:space:]]/, "", $2); print $2; exit}' "$DIR_EMULADOR/emulator_credentials")"
AWS_SECRET_ACCESS_KEY="$(awk -F= '/aws_secret_access_key/{gsub(/[[:space:]]/, "", $2); print $2; exit}' "$DIR_EMULADOR/emulator_credentials")"
export AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY

export AWS_ENDPOINT_URL="https://127.0.0.1:9297"
export AWS_SHARED_CREDENTIALS_FILE="$DIR_EMULADOR/emulator_credentials"
export AWS_CONFIG_FILE="$DIR_EMULADOR/config"
export AWS_CA_BUNDLE="$DIR_EMULADOR/ca.pem"
export NODE_EXTRA_CA_CERTS="$DIR_EMULADOR/ca.pem"
export AWS_EC2_METADATA_DISABLED=true
export AWS_REGION="${AWS_REGION:-us-east-1}"
export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-us-east-1}"

if [ -z "$AWS_ACCESS_KEY_ID" ] || [ -z "$AWS_SECRET_ACCESS_KEY" ]; then
  echo "No se pudieron leer las credenciales del emulador." >&2
  exit 1
fi

echo "==> Aprovisionando S3, SES y Secrets Manager"
node scripts/demo-aws/aprovisionar.mjs

echo "==> Construyendo y arrancando el stack de la aplicación"
"${COMPOSE[@]}" up -d --build db rabbitmq auth clientes cobranza notificaciones gateway web mailpit aws-emulator

echo "==> Esperando al gateway"
for intento in $(seq 1 180); do
  if curl -fsS "${GATEWAY_URL}/health" >/dev/null 2>&1; then
    break
  fi
  if [ "$intento" -eq 180 ]; then
    echo "El gateway no respondió en 180 s. Logs:" >&2
    "${COMPOSE[@]}" logs --tail=50 gateway >&2 || true
    exit 1
  fi
  sleep 1
done

esperar_servicio_saludable() {
  local servicio="$1"
  local id estado
  id="$("${COMPOSE[@]}" ps -q "$servicio")"
  if [ -z "$id" ]; then
    echo "No se encontró el contenedor de $servicio." >&2
    return 1
  fi
  for intento in $(seq 1 120); do
    estado="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$id" 2>/dev/null || true)"
    if [ "$estado" = "healthy" ]; then
      echo "  $servicio: healthy"
      return 0
    fi
    sleep 1
  done
  echo "El servicio $servicio no quedó healthy (estado: ${estado:-desconocido}). Logs:" >&2
  "${COMPOSE[@]}" logs --tail=50 "$servicio" >&2 || true
  return 1
}

echo "==> Esperando a los servicios internos"
for servicio in auth clientes cobranza notificaciones gateway web; do
  esperar_servicio_saludable "$servicio"
done

if [ "$DEMO_FLUJO" = "true" ]; then
  echo "==> Ejecutando el flujo de negocio"
  node scripts/demo-aws/flujo-demo.mjs

  echo
  echo "==> Evidencia en AWS Emulator"
  node scripts/demo-aws/verificar.mjs
else
  echo "==> Modo limpio (--sin-datos): se omite la carga de datos ficticios."
fi

DEMO_PANEL_PORT="${DEMO_PANEL_PORT:-8090}"
export DEMO_PANEL_PORT
if [ -f .demo-panel.pid ]; then
  PID_ANTIGUO="$(cat .demo-panel.pid 2>/dev/null || true)"
  if [ -n "$PID_ANTIGUO" ] && kill -0 "$PID_ANTIGUO" 2>/dev/null; then
    kill "$PID_ANTIGUO" 2>/dev/null || true
    sleep 1
  fi
  rm -f .demo-panel.pid
fi

echo "==> Iniciando panel de demostración AWS en segundo plano"
nohup bash scripts/demo-aws/panel.sh > .demo-panel.log 2>&1 &
echo $! > .demo-panel.pid
for intento in $(seq 1 15); do
  if curl -fsS "http://127.0.0.1:${DEMO_PANEL_PORT}/" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

echo
echo "Demo lista."
echo "  Frontend:  ${WEB_URL}"
echo "  Panel AWS: http://127.0.0.1:${DEMO_PANEL_PORT}"
echo "  Gateway:   ${GATEWAY_URL}/health"
echo "  Mailpit:   http://127.0.0.1:8025"
echo "  RabbitMQ:  http://127.0.0.1:15672"
echo "  Emulador:  https://127.0.0.1:9297"
echo "  Detener:   npm run demo:down (o ./scripts/demo-aws/detener.sh)"
