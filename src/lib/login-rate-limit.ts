import { prisma } from '@/lib/prisma'
import {
  LOGIN_WINDOW_MINUTES,
  isOverLimit,
  normalizeEmail,
} from '@/lib/login-limits'

export { LOGIN_WINDOW_MINUTES }

const WINDOW_MS = LOGIN_WINDOW_MINUTES * 60 * 1000
/** Las filas más viejas que esto ya no sirven para nada y se borran. */
const RETENTION_MS = 24 * 60 * 60 * 1000

export async function isLoginBlocked(email: string, ip: string | null, now: Date = new Date()): Promise<boolean> {
  const since = new Date(now.getTime() - WINDOW_MS)
  const [forEmail, forIp] = await Promise.all([
    prisma.loginAttempt.count({ where: { email: normalizeEmail(email), createdAt: { gte: since } } }),
    ip ? prisma.loginAttempt.count({ where: { ip, createdAt: { gte: since } } }) : Promise.resolve(0),
  ])
  return isOverLimit(forEmail, forIp)
}

export async function recordFailedLogin(email: string, ip: string | null, now: Date = new Date()): Promise<void> {
  await prisma.$transaction([
    prisma.loginAttempt.create({ data: { email: normalizeEmail(email), ip } }),
    prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - RETENTION_MS) } } }),
  ])
}

/** Un login correcto limpia los fallos de ese email, así no queda bloqueado por errores viejos. */
export async function clearFailedLogins(email: string): Promise<void> {
  await prisma.loginAttempt.deleteMany({ where: { email: normalizeEmail(email) } })
}
