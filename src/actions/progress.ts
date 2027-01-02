'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { nextStreak } from '@/lib/streak'
import { isModuleUnlocked } from '@/lib/progression'
import { XP_PER_ACTION } from '@/types'

const completeModuleSchema = z.object({
  moduleId: z.string().min(1),
  score: z.number().min(0).max(100),
})

export type CompleteModuleResult = {
  /** XP del módulo: 0 si ya estaba completado antes. */
  moduleXp: number
  /** Bonus por la primera actividad del día. */
  streakXp: number
  streakDays: number
  firstCompletion: boolean
}

export async function completeModule(input: z.infer<typeof completeModuleSchema>): Promise<CompleteModuleResult> {
  const session = await getSession()
  if (!session) throw new Error('Unauthorized')

  const { moduleId, score } = completeModuleSchema.parse(input)

  const [dbUser, module, existing] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.userId } }),
    prisma.learningModule.findUnique({ where: { id: moduleId } }),
    prisma.userProgress.findUnique({ where: { userId_moduleId: { userId: session.userId, moduleId } } }),
  ])
  if (!dbUser) throw new Error('User not found')
  if (!module) throw new Error('Module not found')
  if (!isModuleUnlocked(module.cefrLevel, dbUser.cefrLevel)) throw new Error('Module locked')

  // El XP del módulo se otorga una sola vez. Repetir una lección sirve para
  // practicar y mejorar el puntaje, pero no vuelve a sumar XP.
  const firstCompletion = !existing?.completed
  const moduleXp = !firstCompletion
    ? 0
    : module.isBoss
    ? XP_PER_ACTION.boss
    : module.isCheckpoint
    ? XP_PER_ACTION.checkpoint
    : XP_PER_ACTION.lesson

  const now = new Date()
  const streak = nextStreak(dbUser.streakDays, dbUser.lastActivityAt, now)
  const streakXp = streak.isNewDay ? XP_PER_ACTION.streak : 0

  await prisma.$transaction([
    prisma.userProgress.upsert({
      where: { userId_moduleId: { userId: dbUser.id, moduleId } },
      create: { userId: dbUser.id, moduleId, completed: true, score, xpEarned: moduleXp, attempts: 1, completedAt: now },
      update: {
        completed: true,
        // Se guarda el mejor puntaje, no el último.
        score: Math.max(existing?.score ?? 0, score),
        attempts: { increment: 1 },
        ...(firstCompletion ? { xpEarned: moduleXp, completedAt: now } : {}),
      },
    }),
    prisma.user.update({
      where: { id: dbUser.id },
      data: {
        xp: { increment: moduleXp + streakXp },
        streakDays: streak.streakDays,
        lastActivityAt: now,
      },
    }),
  ])

  revalidatePath('/dashboard')
  revalidatePath(`/learn/${moduleId}`)

  return { moduleXp, streakXp, streakDays: streak.streakDays, firstCompletion }
}
