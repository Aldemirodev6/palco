// Seed BASE: dados mínimos reais (categorias + administrador da plataforma).
// Executar: npm run db:seed
import '../src/config/dotenv.js';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const CATEGORIES = [
  ['Teatro', 'teatro'],
  ['Música', 'musica'],
  ['Dança', 'danca'],
  ['Humor', 'humor'],
  ['Evento cultural', 'evento-cultural'],
];

async function main() {
  for (const [name, slug] of CATEGORIES) {
    await prisma.category.upsert({ where: { slug }, update: { name }, create: { name, slug } });
  }

  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) {
    console.warn('SEED_ADMIN_EMAIL/SEED_ADMIN_PASSWORD não definidos: administrador não criado.');
    return;
  }
  if (password.length < 12) throw new Error('SEED_ADMIN_PASSWORD deve ter pelo menos 12 caracteres.');

  const rounds = Number(process.env.BCRYPT_ROUNDS ?? 12);
  const passwordHash = await bcrypt.hash(password, rounds);
  await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: 'Administrador',
      passwordHash,
      role: 'ADMIN',
      emailVerifiedAt: new Date(),
    },
  });
  console.warn(`Seed base concluído (administrador: ${email}).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
