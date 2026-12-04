// Prisma client for the CREXAM reference implementation.
//
// Neon Postgres + Vercel: when DATABASE_URL points at *.neon.tech the client
// runs through @prisma/adapter-neon's PrismaNeonHTTP adapter (SQL-over-HTTP
// via the Neon serverless driver) — no TCP connection pools, so it behaves
// well inside serverless functions and wakes Neon's autosuspended compute on
// demand. Any other Postgres URL (local dev, self-hosted) uses the standard
// Prisma query engine over TCP, which also works from a laptop against Neon.
import { PrismaClient } from '@prisma/client'
import { PrismaNeonHTTP } from '@prisma/adapter-neon'

const DATABASE_URL = process.env.DATABASE_URL ?? ''

function createPrismaClient(): PrismaClient {
  if (/\.neon\.tech(\/|$|:)/.test(DATABASE_URL)) {
    // Vercel/serverless: connectionless HTTP driver to the Neon proxy.
    const adapter = new PrismaNeonHTTP(DATABASE_URL, {
      arrayMode: true,
      fullResults: true,
    })
    return new PrismaClient({ adapter, log: [] })
  }
  return new PrismaClient({
    log: process.env.NODE_ENV === 'production' ? [] : ['query'],
  })
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
