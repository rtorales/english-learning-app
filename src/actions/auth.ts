'use server'

import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { createSessionToken, setSessionCookie, clearSessionCookie } from '@/lib/auth'
import {
  LOGIN_WINDOW_MINUTES,
  clearFailedLogins,
  isLoginBlocked,
  recordFailedLogin,
} from '@/lib/login-rate-limit'

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
})

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
})

export async function loginAction(input: z.infer<typeof loginSchema>) {
  const { email, password } = loginSchema.parse(input)
  const ip = await clientIp()

  if (await isLoginBlocked(email, ip)) {
    return { error: `Demasiados intentos fallidos. Probá de nuevo en ${LOGIN_WINDOW_MINUTES} minutos.` }
  }

  const user = await prisma.user.findUnique({ where: { email } })
  const valid = user ? await bcrypt.compare(password, user.passwordHash) : false
  if (!user || !valid) {
    await recordFailedLogin(email, ip)
    return { error: 'Email o contraseña incorrectos' }
  }

  await clearFailedLogins(email)
  const token = await createSessionToken(user.id)
  await setSessionCookie(token)
  redirect('/dashboard')
}

export async function registerAction(input: z.infer<typeof registerSchema>) {
  const { name, email, password } = registerSchema.parse(input)

  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) return { error: 'Ya existe una cuenta con ese email' }

  const passwordHash = await bcrypt.hash(password, 10)
  const user = await prisma.user.create({
    data: { email, passwordHash, name },
  })

  const token = await createSessionToken(user.id)
  await setSessionCookie(token)
  redirect('/placement')
}

export async function logoutAction() {
  await clearSessionCookie()
  redirect('/login')
}

/** IP del cliente según el proxy (Vercel la pone primera en x-forwarded-for). */
async function clientIp(): Promise<string | null> {
  const h = await headers()
  const forwarded = h.get('x-forwarded-for')?.split(',')[0]?.trim()
  return forwarded || h.get('x-real-ip') || null
}
