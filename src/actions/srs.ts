'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { cardToStateString, prismaItemToCard, scheduleReview } from '@/lib/srs-engine'
import { nextStreak } from '@/lib/streak'
import { XP_PER_ACTION } from '@/types'

const reviewSchema = z.object({
  srsItemId: z.string().min(1),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
})

export async function submitSRSReview(input: z.infer<typeof reviewSchema>) {
  const session = await getSession()
  if (!session) throw new Error('Unauthorized')

  const { srsItemId, rating } = reviewSchema.parse(input)

  const [item, user] = await Promise.all([
    prisma.sRSItem.findUnique({ where: { id: srsItemId } }),
    prisma.user.findUnique({
      where: { id: session.userId },
      select: { streakDays: true, lastActivityAt: true },
    }),
  ])
  if (!item || item.userId !== session.userId) throw new Error('Item not found')
  if (!user) throw new Error('User not found')

  const card = prismaItemToCard(item)
  const result = scheduleReview(card, rating)
  const { card: updatedCard } = result

  const now = new Date()
  // Repasar también cuenta como actividad del día: mantiene la racha y, si es
  // lo primero que se hace en el día, suma el bonus de racha.
  const streak = nextStreak(user.streakDays, user.lastActivityAt, now)
  const streakXp = streak.isNewDay ? XP_PER_ACTION.streak : 0
  // Solo un repaso de una tarjeta vencida suma XP; repasar la misma tarjeta
  // una y otra vez antes de que toque no la vuelve a sumar.
  const reviewXp = item.due <= now ? XP_PER_ACTION.srsReview : 0

  await prisma.$transaction([
    prisma.sRSItem.update({
      where: { id: srsItemId },
      data: {
        state: cardToStateString(updatedCard) as 'New' | 'Learning' | 'Review' | 'Relearning',
        difficulty: updatedCard.difficulty,
        stability: updatedCard.stability,
        due: updatedCard.due,
        lastReviewAt: now,
        nextReviewAt: updatedCard.due,
        reps: updatedCard.reps,
        lapses: updatedCard.lapses,
      },
    }),
    prisma.user.update({
      where: { id: session.userId },
      data: {
        xp: { increment: reviewXp + streakXp },
        streakDays: streak.streakDays,
        lastActivityAt: now,
      },
    }),
  ])

  revalidatePath('/review')
}
