import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

try {
  const count = await prisma.user.count();
  process.exit(count > 0 ? 0 : 1);
} finally {
  await prisma.$disconnect();
}
