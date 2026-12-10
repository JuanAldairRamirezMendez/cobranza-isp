#!/usr/bin/env bash
# Copyright NetAndes Telecom 2026 — Panel local de demostración.
# Solo lectura: consulta Docker y las APIs firmadas del AWS Emulator.
# Uso: ./scripts/demo-aws/panel.sh
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$RAIZ"

for comando in docker node; do
  if ! command -v "$comando" >/dev/null 2>&1; then
    echo "Falta el comando '$comando'. Instálalo antes de continuar." >&2
    exit 1
  fi
done

if [ ! -f .env ]; then
  echo "No existe .env. Copia .env.example a .env y completa los valores." >&2
  exit 1
fi

# Carga las variables del proyecto sin imprimirlas.
set -a
# shellcheck disable=SC1091
. ./.env
set +a

# Mismos valores de relleno que levantar.sh para un .env mínimo.
: "${JWT_SECRET:=demo_jwt_secret_para_emulador_de_32_caracteres}"
: "${INTERNO_TOKEN:=demo_interno_token_para_emulador_32_caracteres}"
: "${ADMIN_CORREO:=admin@netandes.pe}"
: "${ADMIN_PASSWORD:=DemoNetAndes_2026}"
export JWT_SECRET INTERNO_TOKEN ADMIN_CORREO ADMIN_PASSWORD

export COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-cobranza-isp}"

# Puerto publicado real del gateway (puede ser 3100 si el 3000 está ocupado).
GATEWAY_PORT="${GATEWAY_PORT:-3000}"
GATEWAY_ID="$(docker ps -q \
  --filter "label=com.docker.compose.project=${COMPOSE_PROJECT_NAME}" \
  --filter "label=com.docker.compose.service=gateway" | head -n 1)"
if [ -n "$GATEWAY_ID" ]; then
  PUERTO_PUBLICADO="$(docker port "$GATEWAY_ID" 3000/tcp 2>/dev/null | head -n 1 | awk -F: '{print $NF}')"
  if [ -n "$PUERTO_PUBLICADO" ]; then
    GATEWAY_PORT="$PUERTO_PUBLICADO"
  fi
fi
export GATEWAY_PORT
export GATEWAY_URL="${GATEWAY_URL:-http://127.0.0.1:${GATEWAY_PORT}}"

: "${AUTH_PORT:=3002}"
: "${CLIENTES_PORT:=3001}"
: "${COBRANZA_PORT:=3005}"
: "${NOTIFICACIONES_PORT:=3003}"
export AUTH_PORT CLIENTES_PORT COBRANZA_PORT NOTIFICACIONES_PORT

: "${DEMO_PANEL_PORT:=8090}"
: "${WEB_PORT:=8443}"
export DEMO_PANEL_PORT WEB_PORT
export WEB_URL="${WEB_URL:-http://127.0.0.1:${WEB_PORT}}"

# Credenciales y certificado que genera el emulador.
DIR_EMULADOR="$HOME/.aws/emulator/9297"
if [ -f "$DIR_EMULADOR/emulator_credentials" ] && [ -f "$DIR_EMULADOR/ca.pem" ]; then
  AWS_ACCESS_KEY_ID="$(awk -F= '/aws_access_key_id/{gsub(/[[:space:]]/, "", $2); print $2; exit}' "$DIR_EMULADOR/emulator_credentials")"
  AWS_SECRET_ACCESS_KEY="$(awk -F= '/aws_secret_access_key/{gsub(/[[:space:]]/, "", $2); print $2; exit}' "$DIR_EMULADOR/emulator_credentials")"
  export AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY

  export AWS_ENDPOINT_URL="https://127.0.0.1:9297"
  export AWS_CA_BUNDLE="$DIR_EMULADOR/ca.pem"
  # Node debe confiar en el certificado autofirmado antes de arrancar.
  export NODE_EXTRA_CA_CERTS="$DIR_EMULADOR/ca.pem"
  export AWS_REGION="${AWS_REGION:-us-east-1}"
  export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-us-east-1}"
  export AWS_EC2_METADATA_DISABLED=true
else
  echo "Aviso: no se encontraron las credenciales del emulador en $DIR_EMULADOR." >&2
  echo "El panel arrancará, pero mostrará errores en la sección AWS." >&2
fi

echo "Panel de demo: http://127.0.0.1:${DEMO_PANEL_PORT}"
echo "Frontend:      ${WEB_URL}"
echo "Gateway:       ${GATEWAY_URL}"
echo "Emulador:      ${AWS_ENDPOINT_URL:-no configurado}"
echo "Detener:       Ctrl+C"

exec node scripts/demo-aws/panel/servidor.mjs
