#!/usr/bin/env bash
set -Eeuo pipefail

REPO_URL="https://github.com/A408/Demadbase_marketPlusproject.git"
BRANCH="deploy/oci-always-free"
APP_DIR="/opt/marketpulse"

if [[ "${EUID}" -ne 0 ]]; then
  echo "Run with: sudo bash $0"
  exit 1
fi

apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y git docker.io docker-compose-v2 openssl
systemctl enable --now docker

if [[ ! -d "${APP_DIR}/.git" ]]; then
  git clone --branch "${BRANCH}" --depth 1 "${REPO_URL}" "${APP_DIR}"
else
  git -C "${APP_DIR}" fetch origin "${BRANCH}"
  git -C "${APP_DIR}" checkout "${BRANCH}"
  git -C "${APP_DIR}" pull --ff-only origin "${BRANCH}"
fi

cd "${APP_DIR}"
mkdir -p deploy/oci
chmod 700 deploy/oci

if [[ ! -f deploy/oci/.env ]]; then
  echo "Enter the existing MongoDB Atlas connection string. Input is hidden."
  read -r -s -p "MONGODB_URI: " MONGODB_URI
  echo
  if [[ -z "${MONGODB_URI}" ]]; then echo "MONGODB_URI is required."; exit 1; fi

  JWT_ACCESS_SECRET="$(openssl rand -hex 32)"
  CORS_ORIGINS="https://marketpulse-client.vercel.app"
  APP_URL="https://marketpulse-client.vercel.app"

  echo "Optional: enter a Groq API key, or press Enter to skip."
  read -r -s -p "AI_API_KEY: " AI_API_KEY
  echo

  {
    printf 'MONGODB_URI=%s\n' "${MONGODB_URI}"
    printf 'JWT_ACCESS_SECRET=%s\n' "${JWT_ACCESS_SECRET}"
    printf 'CORS_ORIGINS=%s\n' "${CORS_ORIGINS}"
    printf 'APP_URL=%s\n' "${APP_URL}"
    if [[ -n "${AI_API_KEY}" ]]; then printf 'AI_API_KEY=%s\n' "${AI_API_KEY}"; fi
    printf 'AI_BASE_URL=https://api.groq.com/openai/v1\n'
    printf 'AI_MODEL=openai/gpt-oss-120b\n'
  } > deploy/oci/.env
  chmod 600 deploy/oci/.env
  unset MONGODB_URI AI_API_KEY
fi

docker compose -f deploy/oci/compose.yaml up -d --build
echo
echo "Container status:"
docker compose -f deploy/oci/compose.yaml ps
echo
echo "Local health check:"
curl --retry 10 --retry-delay 3 --retry-connrefused -fsS http://127.0.0.1:5000/api/v1/health
echo
echo "Backend is running locally. Configure HTTPS reverse proxy and DNS before public traffic."
