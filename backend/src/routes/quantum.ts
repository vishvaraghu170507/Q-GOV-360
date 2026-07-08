import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { runQuantumOptimization } from '../services/quantumEngine.js';

export const quantumRouter = Router();

quantumRouter.post('/optimize', authenticate, requireRole('FUND_ADMIN', 'PROJECT_ADMIN'), async (_req, res) => {
  const recommendations = await runQuantumOptimization();
  res.json(recommendations);
});

quantumRouter.get('/recommendations', authenticate, async (req, res) => {
  const where: Record<string, unknown> = { isAccepted: null };
  if (req.user!.role === 'PROJECT_ADMIN') {
    where.project = { adminId: req.user!.userId };
  }
  const recs = await prisma.quantumRecommendation.findMany({
    where,
    include: { project: { select: { id: true, name: true, totalBudget: true, village: true } } },
    orderBy: { priority: 'asc' },
  });
  res.json(recs);
});

quantumRouter.patch('/recommendations/:id', authenticate, requireRole('PROJECT_ADMIN'), async (req, res) => {
  const rec = await prisma.quantumRecommendation.update({
    where: { id: req.params.id as string },
    data: { isAccepted: req.body.isAccepted, acceptedAt: new Date() },
  });
  res.json(rec);
});
