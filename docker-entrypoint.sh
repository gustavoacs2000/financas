#!/bin/sh
# Migration job: brings the schema up to date (and optionally loads the demo
# dataset) before the app container is allowed to start. Runs to completion and
# exits; compose gates the app on a successful exit.
set -e

echo "Aplicando migrations..."
npx prisma migrate deploy

if [ "$SEED_ON_START" = "1" ]; then
  echo "Populando dados de demonstração..."
  npx prisma db seed
fi

echo "Banco pronto."
