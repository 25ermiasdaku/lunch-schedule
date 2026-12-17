import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function createPrismaClient() {
  const client = new PrismaClient({
    log: ['error'],
  })
  return client
}

// Bust the cache if the cached client is missing newer models
const cached = globalForPrisma.prisma
const needsRecreate = !cached
  || !(cached as any).emailLog
  || !(cached as any).chatMessage
  || !(cached as any).passwordReset
  || !(cached as any).payment
  || !(cached as any).paymentSetting

export const db = needsRecreate ? createPrismaClient() : cached

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
