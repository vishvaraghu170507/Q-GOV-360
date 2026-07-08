import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, requireRole('FUND_ADMIN'), async (req, res) => {
  const status = req.query.status as string | undefined;
  const where = status ? { verificationStatus: status as 'PENDING' | 'VERIFIED' | 'REJECTED' } : {};

  const citizens = await prisma.citizen.findMany({
    where,
    include: { user: { select: { name: true, phone: true, createdAt: true } } },
    orderBy: [{ verificationStatus: 'asc' }, { createdAt: 'desc' }],
  });

  res.json(citizens);
});

router.patch('/:id/verify', authenticate, requireRole('FUND_ADMIN'), async (req, res) => {
  const citizen = await prisma.citizen.findUnique({ where: { id: req.params.id as string } });
  if (!citizen) return res.status(404).json({ error: 'Citizen not found' });

  const updated = await prisma.citizen.update({
    where: { id: req.params.id as string },
    data: {
      verificationStatus: 'VERIFIED',
      isVerified: true,
      verifiedAt: new Date(),
      verifiedById: req.user!.userId,
    },
    include: { user: { select: { name: true } } },
  });

  res.json(updated);
});

router.patch('/:id/reject', authenticate, requireRole('FUND_ADMIN'), async (req, res) => {
  const { reason } = req.body as { reason?: string };
  const citizen = await prisma.citizen.findUnique({ where: { id: req.params.id as string } });
  if (!citizen) return res.status(404).json({ error: 'Citizen not found' });

  const updated = await prisma.citizen.update({
    where: { id: req.params.id as string },
    data: {
      verificationStatus: 'REJECTED',
      isVerified: false,
      verifiedAt: new Date(),
      verifiedById: req.user!.userId,
    },
  });

  res.json({ ...updated, rejectionReason: reason });
});

export default router;
