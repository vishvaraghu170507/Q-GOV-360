import { PrismaClient, FundCategory } from '@prisma/client';

const prisma = new PrismaClient();

const FUND_CATEGORIES: FundCategory[] = [
  'MLA_FUND', 'MP_FUND', 'PANCHAYAT_FUND', 'MUNICIPALITY_FUND',
  'STATE_SCHEME_FUND', 'CENTRAL_SCHEME_FUND', 'CSR_FUND',
  'DISASTER_RELIEF_FUND', 'OTHER_FUNDS',
];

async function main() {
  console.log('🌱 Seeding NAMMA TN 360 Q-GOV (minimal setup)...\n');

  for (const category of FUND_CATEGORIES) {
    await prisma.fund.upsert({
      where: { category },
      create: { category, totalBudget: 0, releasedAmount: 0, remainingBalance: 0 },
      update: { totalBudget: 0, releasedAmount: 0, remainingBalance: 0 },
    });
  }

  console.log('✅ Seed complete — empty fund categories only.\n');
  console.log('No built-in admin accounts.');
  console.log('  • First visit → Fund Admin tab → register with your official email');
  console.log('  • Fund Admin → create Project Admin accounts with real emails');
  console.log('  • Citizens → Sign Up tab, then Fund Admin verifies once.\n');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
