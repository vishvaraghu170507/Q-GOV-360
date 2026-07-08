import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma, FUND_CATEGORY_LABELS } from '../lib/prisma.js';
import { normalizeRationCard } from '../lib/rationCard.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { notifyFundRelease, notifyDisasterFund, broadcastToCitizens } from '../services/smsService.js';
import { runQuantumOptimization } from '../services/quantumEngine.js';
import { FundCategory } from '@prisma/client';

const router = Router();

router.get('/', authenticate, async (_req, res) => {
  const funds = await prisma.fund.findMany({
    include: {
      releases: { orderBy: { releasedAt: 'desc' }, take: 5, include: { releaser: { select: { name: true } } } },
      projects: { include: { project: { select: { id: true, name: true, status: true } } } },
    },
    orderBy: { category: 'asc' },
  });
  res.json(funds.map((f) => ({ ...f, label: FUND_CATEGORY_LABELS[f.category] })));
});

router.get('/:category', authenticate, async (req, res) => {
  const fund = await prisma.fund.findUnique({
    where: { category: req.params.category as FundCategory },
    include: {
      releases: { orderBy: { releasedAt: 'desc' }, include: { releaser: { select: { name: true } } } },
      projects: { include: { project: true } },
    },
  });
  if (!fund) return res.status(404).json({ error: 'Fund not found' });
  res.json({ ...fund, label: FUND_CATEGORY_LABELS[fund.category] });
});

router.post('/release', authenticate, requireRole('FUND_ADMIN'), async (req, res) => {
  const { category, amount, notes } = req.body;
  const fund = await prisma.fund.findUnique({ where: { category } });
  if (!fund) return res.status(404).json({ error: 'Fund not found' });
  if (amount <= 0) return res.status(400).json({ error: 'Amount must be positive' });

  const release = await prisma.fundRelease.create({
    data: {
      fundId: fund.id,
      amount,
      releasedBy: req.user!.userId,
      notes,
    },
  });

  const updated = await prisma.fund.update({
    where: { id: fund.id },
    data: {
      releasedAmount: { increment: amount },
      remainingBalance: { increment: amount },
      totalBudget: fund.totalBudget < fund.releasedAmount + amount
        ? fund.releasedAmount + amount
        : fund.totalBudget,
    },
  });

  const label = FUND_CATEGORY_LABELS[category];
  const citizens = await prisma.citizen.findMany({ select: { mobile: true } });
  for (const c of citizens.slice(0, 50)) {
    if (category === 'DISASTER_RELIEF_FUND') {
      await notifyDisasterFund(c.mobile, amount);
    } else {
      await notifyFundRelease(c.mobile, label, amount);
    }
  }

  await runQuantumOptimization();

  res.json({ release, fund: updated });
});

router.post('/set-budget', authenticate, requireRole('FUND_ADMIN'), async (req, res) => {
  const { category, totalBudget } = req.body;
  const fund = await prisma.fund.update({
    where: { category },
    data: { totalBudget },
  });
  res.json(fund);
});

router.post('/import-citizens', authenticate, requireRole('FUND_ADMIN'), async (req, res) => {
  const { citizens } = req.body as {
    citizens: { name: string; rationCardNo: string; mobile: string; constituency: string; ward: string; village: string }[];
  };

  const imported = [];
  for (const c of citizens) {
    const normalizedRation = normalizeRationCard(c.rationCardNo);
    if (!normalizedRation) continue;

    const existing = await prisma.citizen.findUnique({ where: { rationCardNo: normalizedRation } });
    if (existing) continue;

    const user = await prisma.user.create({
      data: { name: c.name, role: 'CITIZEN', phone: c.mobile },
    });
    const citizen = await prisma.citizen.create({
      data: {
        userId: user.id,
        rationCardNo: normalizedRation,
        mobile: c.mobile,
        constituency: c.constituency,
        ward: c.ward,
        village: c.village,
        verificationStatus: 'VERIFIED',
        isVerified: true,
        verifiedAt: new Date(),
      },
    });
    imported.push(citizen);
  }
  res.json({ imported: imported.length, citizens: imported });
});

router.post('/create-project-admin', authenticate, requireRole('FUND_ADMIN'), async (req, res) => {
  const { name, email, password, phone } = req.body;
  if (!name?.trim() || !email?.trim() || !password?.trim()) {
    return res.status(400).json({ error: 'Name, email and password are required' });
  }
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) return res.status(400).json({ error: 'Email already exists' });

  const hash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { name: name.trim(), email: normalizedEmail, passwordHash: hash, role: 'PROJECT_ADMIN', phone },
  });
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role });
});

router.get('/reports/summary', authenticate, requireRole('FUND_ADMIN'), async (_req, res) => {
  const funds = await prisma.fund.findMany();
  const projects = await prisma.project.count();
  const citizens = await prisma.citizen.count();
  const totalReleased = funds.reduce((s, f) => s + f.releasedAmount, 0);
  const totalSpent = await prisma.project.aggregate({ _sum: { spentAmount: true } });

  res.json({
    funds: funds.map((f) => ({ ...f, label: FUND_CATEGORY_LABELS[f.category] })),
    totalReleased,
    totalSpent: totalSpent._sum.spentAmount ?? 0,
    projectCount: projects,
    citizenCount: citizens,
  });
});

export default router;
