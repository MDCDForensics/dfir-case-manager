#!/bin/sh
set -e

echo "Waiting for database..."
ATTEMPTS=0
until pg_isready -h db -p 5432 -U dfir -d dfir_cms >/dev/null 2>&1; do
  ATTEMPTS=$((ATTEMPTS + 1))
  if [ "$ATTEMPTS" -ge 60 ]; then
    echo "Database not ready after 60 attempts"
    exit 1
  fi
  sleep 2
done

echo "Applying migrations..."
npx prisma migrate deploy

if [ "${RUN_SEED:-true}" = "true" ]; then
  echo "Seeding (idempotent upserts)..."
  npx tsx prisma/seed.ts || true
fi

exec "$@"
