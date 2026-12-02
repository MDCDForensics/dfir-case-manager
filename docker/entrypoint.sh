#!/bin/sh
set -e

DB_HOST=$(node -e "try{const u=new URL(process.env.DATABASE_URL);process.stdout.write(u.hostname||'db')}catch{process.stdout.write('db')}")
DB_PORT=$(node -e "try{const u=new URL(process.env.DATABASE_URL);process.stdout.write(u.port||'5432')}catch{process.stdout.write('5432')}")
DB_USER=$(node -e "try{const u=new URL(process.env.DATABASE_URL);process.stdout.write(decodeURIComponent(u.username)||'dfir')}catch{process.stdout.write('dfir')}")

echo "Waiting for database at ${DB_HOST}:${DB_PORT}..."
ATTEMPTS=0
until pg_isready -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" >/dev/null 2>&1; do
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
