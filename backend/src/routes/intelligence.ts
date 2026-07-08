import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { FUND_CATEGORY_LABELS } from '../lib/prisma.js';

export const dashboardRouter = Router();

dashboardRouter.get('/citizen', authenticate, requireRole('CITIZEN'), async (req, res) => {
  const citizen = await prisma.citizen.findUnique({ where: { userId: req.user!.userId } });
  if (!citizen) return res.status(404).json({ error: 'Citizen not found' });

  const funds = await prisma.fund.findMany({ orderBy: { category: 'asc' } });

  const devScore = await prisma.developmentScore.findUnique({
    where: {
      constituency_ward_village: {
        constituency: citizen.constituency,
        ward: citizen.ward,
        village: citizen.village,
      },
    },
  });

  res.json({
    citizen,
    funds: funds.map((f) => ({ ...f, label: FUND_CATEGORY_LABELS[f.category] })),
    developmentScore: devScore,
  });
});

dashboardRouter.get('/fund-admin', authenticate, requireRole('FUND_ADMIN'), async (_req, res) => {
  const funds = await prisma.fund.findMany();
  const projectAdmins = await prisma.user.findMany({
    where: { role: 'PROJECT_ADMIN' },
    select: { id: true, name: true, email: true, phone: true, createdAt: true },
  });
  const citizens = await prisma.citizen.count({ where: { verificationStatus: 'VERIFIED' } });
  const pendingCitizens = await prisma.citizen.count({ where: { verificationStatus: 'PENDING' } });
  const recentReleases = await prisma.fundRelease.findMany({
    take: 10,
    orderBy: { releasedAt: 'desc' },
    include: { fund: true, releaser: { select: { name: true } } },
  });
  const alerts = await prisma.aIAlert.count({ where: { isResolved: false } });
  const recentCitizenLogins = await prisma.citizenLoginLog.findMany({
    take: 20,
    orderBy: { loginAt: 'desc' },
    include: {
      citizen: {
        include: { user: { select: { name: true } } },
      },
    },
  });

  res.json({
    funds: funds.map((f) => ({ ...f, label: FUND_CATEGORY_LABELS[f.category] })),
    projectAdmins,
    citizenCount: citizens,
    pendingCitizens,
    recentReleases,
    activeAlerts: alerts,
    totalReleased: funds.reduce((s, f) => s + f.releasedAmount, 0),
    recentCitizenLogins: recentCitizenLogins.map((log) => ({
      id: log.id,
      loginAt: log.loginAt,
      rationCardNo: log.rationCardNo,
      mobile: log.mobile,
      citizenName: log.citizen.user.name,
      constituency: log.citizen.constituency,
      village: log.citizen.village,
    })),
  });
});

dashboardRouter.get('/project-admin', authenticate, requireRole('PROJECT_ADMIN'), async (req, res) => {
  const projects = await prisma.project.findMany({
    where: { adminId: req.user!.userId },
    include: {
      contractors: true,
      uploads: { where: { status: 'PENDING' } },
      complaints: { where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } },
      aiAlerts: { where: { isResolved: false } },
    },
  });

  const pendingUploads = await prisma.projectUpload.count({
    where: { project: { adminId: req.user!.userId }, status: 'PENDING' },
  });

  const quantumRecs = await prisma.quantumRecommendation.findMany({
    where: { isAccepted: { equals: null }, project: { adminId: req.user!.userId } },
    include: { project: { select: { name: true } } },
    orderBy: { priority: 'asc' },
    take: 5,
  });

  const funds = await prisma.fund.findMany();
  const recentReleases = await prisma.fundRelease.findMany({
    take: 10,
    orderBy: { releasedAt: 'desc' },
    include: { fund: true, releaser: { select: { name: true } } },
  });

  const complaints = await prisma.complaint.findMany({
    include: {
      citizen: { include: { user: { select: { name: true, phone: true } } } },
      project: { select: { name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({
    projects,
    stats: {
      total: projects.length,
      active: projects.filter((p) => p.status === 'ACTIVE' || p.status === 'IN_PROGRESS').length,
      completed: projects.filter((p) => p.status === 'COMPLETED').length,
      pendingUploads,
      openComplaints: complaints.filter(c => c.status !== 'RESOLVED' && c.status !== 'CLOSED').length,
      aiAlerts: projects.reduce((s, p) => s + p.aiAlerts.length, 0),
    },
    quantumRecommendations: quantumRecs,
    funds: funds.map((f) => ({ ...f, label: FUND_CATEGORY_LABELS[f.category] })),
    totalReleased: funds.reduce((s, f) => s + f.releasedAmount, 0),
    recentReleases,
    complaints,
  });
});

