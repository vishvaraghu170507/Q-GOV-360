import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { runFullAIAnalysis } from '../services/aiEngine.js';
import { refreshAllDevelopmentScores } from '../services/developmentScore.js';

export const aiRouter = Router();

aiRouter.get('/alerts', authenticate, requireRole('FUND_ADMIN', 'PROJECT_ADMIN'), async (req, res) => {
  const where: Record<string, unknown> = { isResolved: false };
  if (req.user!.role === 'PROJECT_ADMIN') {
    where.project = { adminId: req.user!.userId };
  }
  const alerts = await prisma.aIAlert.findMany({
    where,
    include: { project: { select: { id: true, name: true } } },
    orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
  });
  res.json(alerts);
});

aiRouter.patch('/alerts/:id/resolve', authenticate, requireRole('PROJECT_ADMIN', 'FUND_ADMIN'), async (req, res) => {
  const alert = await prisma.aIAlert.update({
    where: { id: req.params.id as string },
    data: { isResolved: true },
  });
  res.json(alert);
});

aiRouter.post('/analyze', authenticate, requireRole('FUND_ADMIN', 'PROJECT_ADMIN'), async (_req, res) => {
  const alerts = await runFullAIAnalysis();
  res.json({ analyzed: true, newAlerts: alerts.length, alerts });
});

aiRouter.get('/development-scores', authenticate, async (req, res) => {
  const where: Record<string, unknown> = {};
  if (req.user!.role === 'CITIZEN') {
    const citizen = await prisma.citizen.findUnique({ where: { userId: req.user!.userId } });
    if (citizen) where.constituency = citizen.constituency;
  }
  const scores = await prisma.developmentScore.findMany({ where, orderBy: { overallScore: 'asc' } });
  res.json(scores);
});

aiRouter.post('/development-scores/refresh', authenticate, requireRole('FUND_ADMIN'), async (_req, res) => {
  const scores = await refreshAllDevelopmentScores();
  res.json(scores);
});

aiRouter.get('/sms-logs', authenticate, requireRole('FUND_ADMIN'), async (_req, res) => {
  const logs = await prisma.sMSLog.findMany({ orderBy: { sentAt: 'desc' }, take: 100 });
  res.json(logs);
});
