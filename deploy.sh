#!/bin/bash
set -e

DOMAIN=${1:-""}
EMAIL=${2:-""}

if [ -z "$DOMAIN" ] || [ -z "$EMAIL" ]; then
  echo "Uso: ./deploy.sh tudominio.com tu@email.com"
  exit 1
fi

echo "=== Configurando dominio: $DOMAIN ==="

echo "[1/5] Creando directorio de certificados..."
mkdir -p certs

echo "[2/5] Obteniendo certificados SSL con Let's Encrypt..."
if command -v certbot &> /dev/null; then
  sudo certbot certonly --standalone \
    -d "$DOMAIN" \
    --email "$EMAIL" \
    --agree-tos \
    --non-interactive

  sudo cp /etc/letsencrypt/live/$DOMAIN/fullchain.pem certs/
  sudo cp /etc/letsencrypt/live/$DOMAIN/privkey.pem certs/
  sudo chown $(whoami) certs/*.pem
else
  echo "certbot no instalado. Ejecuta:"
  echo "  sudo apt update && sudo apt install -y certbot"
  echo "Luego volve a correr este script."
  exit 1
fi

echo "[3/5] Ajustando configuraciones con el dominio..."
sed -i "s/DOMAIN/$DOMAIN/g" docker-compose.yml
sed -i "s/DOMAIN/$DOMAIN/g" nginx.conf

echo "[4/5] Build y deploy con Docker..."
docker compose up -d --build

echo "[5/5] Verificando..."
sleep 3
docker compose ps

echo ""
echo "=== Desplegado en https://$DOMAIN ==="
echo ""
echo "  Broadcaster (PC):  https://$DOMAIN/#broadcast"
echo "  Viewer (celular):  https://$DOMAIN"
echo ""
echo "Para renovar certificados (cada 90 dias):"
echo "  sudo certbot renew"
echo "  sudo cp /etc/letsencrypt/live/$DOMAIN/fullchain.pem certs/"
echo "  sudo cp /etc/letsencrypt/live/$DOMAIN/privkey.pem certs/"
echo "  docker compose restart nginx"
