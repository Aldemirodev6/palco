// Seed de DEMONSTRAÇÃO: dados fictícios, claramente marcados com [DEMO] e nunca em produção.
// Executar: npm run db:seed:demo   (requer o seed base para as categorias)
import '../src/config/dotenv.js';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

if (process.env.NODE_ENV === 'production') {
  throw new Error('O seed de demonstração não pode correr em produção.');
}

const prisma = new PrismaClient();
const DAY = 24 * 60 * 60 * 1000;

async function main() {
  const password = process.env.DEMO_PASSWORD || 'DemoPalco#2026';
  const passwordHash = await bcrypt.hash(password, Number(process.env.BCRYPT_ROUNDS ?? 12));

  const company = await prisma.company.upsert({
    where: { slug: 'demo-horizonte-njinga-mbande' },
    update: {},
    create: {
      name: '[DEMO] Companhia de Artes Horizonte Njinga Mbande',
      slug: 'demo-horizonte-njinga-mbande',
      description: 'Companhia de demonstração.',
    },
  });

  const staff = [
    ['gestor', 'EVENT_MANAGER'],
    ['bilheteira', 'BOX_OFFICE'],
    ['validador', 'VALIDATOR'],
  ];
  for (const [alias, role] of staff) {
    await prisma.user.upsert({
      where: { email: `${alias}@demo.palco.local` },
      update: {},
      create: {
        email: `${alias}@demo.palco.local`,
        name: `[DEMO] ${alias}`,
        passwordHash,
        role,
        companyId: company.id,
        emailVerifiedAt: new Date(),
      },
    });
  }
  await prisma.user.upsert({
    where: { email: 'cliente@demo.palco.local' },
    update: {},
    create: {
      email: 'cliente@demo.palco.local',
      name: '[DEMO] cliente',
      passwordHash,
      role: 'CUSTOMER',
      emailVerifiedAt: new Date(),
    },
  });

  const already = await prisma.event.findUnique({
    where: { companyId_slug: { companyId: company.id, slug: 'demo-espetaculo' } },
  });
  if (already) {
    console.warn('Dados de demonstração já existem.');
    return;
  }

  const venue = await prisma.venue.create({
    data: { companyId: company.id, name: '[DEMO] Teatro', city: 'Luanda' },
  });
  const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const perRow = 12;
  const room = await prisma.room.create({
    data: { venueId: venue.id, name: 'Sala Principal', capacity: rows.length * perRow },
  });
  await prisma.seat.createMany({
    data: rows.flatMap((row, i) =>
      Array.from({ length: perRow }, (_, n) => ({
        roomId: room.id,
        row,
        number: n + 1,
        type: i < 2 ? 'VIP' : 'NORMAL', // filas A e B são VIP
      })),
    ),
  });

  const category = await prisma.category.findUnique({ where: { slug: 'teatro' } });
  const event = await prisma.event.create({
    data: {
      companyId: company.id,
      categoryId: category?.id,
      title: '[DEMO] Espetáculo de demonstração',
      slug: 'demo-espetaculo',
      synopsis: 'Evento fictício para testar a plataforma.',
      status: 'PUBLISHED',
      salesOpenAt: new Date(),
    },
  });

  for (const offset of [14, 15]) {
    const startsAt = new Date(Date.now() + offset * DAY);
    startsAt.setHours(19, 0, 0, 0);
    const session = await prisma.eventSession.create({
      data: {
        eventId: event.id,
        roomId: room.id,
        startsAt,
        capacity: room.capacity,
        serviceFeeBps: 300,
      },
    });
    // Preços fictícios (Kz) — apenas para demonstração.
    await prisma.priceTier.createMany({
      data: [
        { sessionId: session.id, name: 'VIP', seatType: 'VIP', priceKz: 15000 },
        { sessionId: session.id, name: 'Normal', seatType: 'NORMAL', priceKz: 8000 },
      ],
    });
  }

  await prisma.promotion.create({
    data: { companyId: company.id, eventId: event.id, code: 'DEMO10', type: 'PERCENT', value: 10 },
  });
  console.warn('Seed de demonstração concluído (utilizadores @demo.palco.local).');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
