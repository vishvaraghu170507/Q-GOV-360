import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { updateDevelopmentScore } from '../services/developmentScore.js';

const router = Router();

router.post('/', authenticate, requireRole('CITIZEN'), async (req, res) => {
  const citizen = await prisma.citizen.findUnique({ where: { userId: req.user!.userId } });
  if (!citizen) return res.status(404).json({ error: 'Citizen profile not found' });

  const { projectId, verdict, comment } = req.body;
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) return res.status(404).json({ error: 'Project not found' });
  if (project.status !== 'COMPLETED') {
    return res.status(400).json({ error: 'Can only audit completed projects' });
  }

  const audit = await prisma.citizenAudit.upsert({
    where: { projectId_citizenId: { projectId, citizenId: citizen.id } },
    create: { projectId, citizenId: citizen.id, verdict, comment },
    update: { verdict, comment },
  });

  await updateDevelopmentScore(project.constituency, project.ward, project.village);
  res.status(201).json(audit);
});

router.get('/project/:projectId', async (req, res) => {
  const audits = await prisma.citizenAudit.findMany({
    where: { projectId: req.params.projectId },
    include: { citizen: { include: { user: { select: { name: true } } } } },
  });

  const summary = {
    completed: audits.filter((a) => a.verdict === 'COMPLETED').length,
    poorQuality: audits.filter((a) => a.verdict === 'POOR_QUALITY').length,
    notCompleted: audits.filter((a) => a.verdict === 'NOT_COMPLETED').length,
    total: audits.length,
  };

  res.json({ audits, summary });
});

export default router;
