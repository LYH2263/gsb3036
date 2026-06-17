import { PrismaClient } from '@prisma/client';

async function main() {
  const prisma = new PrismaClient();
  try {
    const count = await prisma.user.count();
    process.exit(count > 0 ? 0 : 1);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(() => {
  process.exit(1);
});
