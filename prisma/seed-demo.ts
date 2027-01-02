/**
 * Usuario demo (test@test.com / test1234) con tarjetas y progreso de ejemplo.
 *
 * Va separado de seed.ts a propósito: la contraseña está publicada en el
 * README, así que este script no se corre contra la base de producción.
 * Requiere haber corrido antes `npm run seed` (usa el módulo mod-tech-a1-1).
 */
import bcrypt from 'bcryptjs'
import { prisma } from './seed-client'

async function main() {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_USER !== 'true') {
    console.error('✖ seed:demo crea un usuario con contraseña pública. No se corre con NODE_ENV=production.')
    process.exit(1)
  }

  // Test user
  const passwordHash = await bcrypt.hash('test1234', 10)
  const testUser = await prisma.user.upsert({
    where: { email: 'test@test.com' },
    update: {},
    create: {
      email: 'test@test.com',
      passwordHash,
      name: 'Usuario Demo',
      cefrLevel: 'B1',
      sector: 'tech',
      xp: 350,
      level: 1,
      streakDays: 3,
      lastActivityAt: new Date(),
    },
  })

  // SRS items for test user (tech vocabulary)
  const srsVocab = [
    { front: 'refactor', back: 'Restructure code without changing behavior', context: 'We need to refactor this module before the sprint ends.' },
    { front: 'scalability', back: 'Ability to handle increased load', context: 'The new architecture improves horizontal scalability.' },
    { front: 'deployment', back: 'Process of releasing software to an environment', context: 'The CI/CD pipeline automates the deployment process.' },
    { front: 'repository', back: 'Storage location for code (e.g. Git repo)', context: 'Please push your changes to the main repository.' },
    { front: 'latency', back: 'Delay between request and response', context: 'We need to reduce API latency below 200ms.' },
    { front: 'middleware', back: 'Software that connects components or services', context: 'The authentication middleware checks every request.' },
    { front: 'throughput', back: 'Amount of data processed per unit of time', context: 'High throughput is critical for our streaming service.' },
    { front: 'abstraction', back: 'Hiding complexity behind a simpler interface', context: 'Good abstraction makes the codebase easier to maintain.' },
  ]

  for (const item of srsVocab) {
    await prisma.sRSItem.upsert({
      where: { id: `srs-${testUser.id}-${item.front}` },
      update: {},
      create: {
        id: `srs-${testUser.id}-${item.front}`,
        userId: testUser.id,
        ...item,
        sector: 'tech',
        state: 'New',
        due: new Date(),
      },
    })
  }

  // Mark first module as completed for test user
  await prisma.userProgress.upsert({
    where: { userId_moduleId: { userId: testUser.id, moduleId: 'mod-tech-a1-1' } },
    update: {},
    create: {
      userId: testUser.id,
      moduleId: 'mod-tech-a1-1',
      completed: true,
      score: 85,
      xpEarned: 50,
      attempts: 1,
      completedAt: new Date(),
    },
  })

  console.log('✅ Usuario demo listo')
  console.log('   📧 test@test.com')
  console.log('   🔑 test1234')
  console.log(`   🃏 ${srsVocab.length} tarjetas para repasar`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
