import { PrismaClient } from '@prisma/client';

let prisma: PrismaClient;

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

export function getPrisma(): PrismaClient {
  if (process.env.NODE_ENV === 'production') {
    return new PrismaClient();
  }
  if (!global.__prisma) {
    global.__prisma = new PrismaClient();
  }
  return global.__prisma;
}

export const prisma = getPrisma();

export async function disconnectPrisma(): Promise<void> {
  if (process.env.NODE_ENV !== 'production' && global.__prisma) {
    await global.__prisma.$disconnect();
    global.__prisma = undefined;
  }
}
