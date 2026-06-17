#!/bin/sh
set -e

pnpm --filter @lexigram/api prisma:migrate

if pnpm --filter @lexigram/api exec tsx prisma/is-seeded.ts; then
  echo 'Database already seeded, skipping seed.'
else
  echo 'Running initial seed (first startup only)...'
  pnpm --filter @lexigram/api prisma:seed
fi

exec pnpm --filter @lexigram/api start
