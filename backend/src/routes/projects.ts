import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  notifyProjectStart,
  notifyMajorExpenditure,
  notifyProjectComplete,
  broadcastToCitizens,
} from '../services/smsService.js';
import { analyzeProject } from '../services/aiEngine.js';
import { updateDevelopmentScore } from '../services/developmentScore.js';
import { ProjectStatus, UploadStatus } from '@prisma/client';

const router = Router();

router.get('/', authenticate, async (req, res) => {
  const where: Record<string, unknown> = {};
  if (req.user!.role === 'PROJECT_ADMIN') where.adminId = req.user!.userId;

  const projects = await prisma.project.findMany({
    where,
    include: {
      admin: { select: { name: true } },
      funds: { include: { fund: true } },
      contractors: true,
      _count: { select: { complaints: true, uploads: true } },
    },
    orderBy: { updatedAt: 'desc' },
  });
  res.json(projects);
});

router.get('/public', async (_req, res) => {
  const projects = await prisma.project.findMany({
    where: { status: { not: 'DRAFT' } },
    select: {
      id: true,
      name: true,
      description: true,
      status: true,
      totalBudget: true,
      spentAmount: true,
      progressPercent: true,
      latitude: true,
      longitude: true,
      locationName: true,
      constituency: true,
      ward: true,
      village: true,
      expectedEndDate: true,
      completedAt: true,
    },
  });
  res.json(projects);
});

router.get('/:id', authenticate, async (req, res) => {
  const project = await prisma.project.findUnique({
    where: { id: req.params.id as string },
    include: {
      admin: { select: { name: true, email: true } },
      funds: { include: { fund: true } },
      contractors: true,
      expenses: { include: { expenses: true }, orderBy: { sortOrder: 'asc' } },
      uploads: {
        where: req.user!.role === 'CITIZEN' ? { status: 'VERIFIED' } : undefined,
        include: { contractor: true, verifiedBy: { select: { name: true } } },
        orderBy: { uploadedAt: 'desc' },
      },
      complaints: { include: { citizen: { include: { user: { select: { name: true } } } } } },
      audits: { include: { citizen: { include: { user: { select: { name: true } } } } } },
      aiAlerts: { where: { isResolved: false } },
      quantumRecs: { orderBy: { createdAt: 'desc' }, take: 3 },
    },
  });
  if (!project) return res.status(404).json({ error: 'Project not found' });
  res.json(project);
});

router.post('/', authenticate, requireRole('PROJECT_ADMIN'), async (req, res) => {
  const {
    name, description, totalBudget, locationName, latitude, longitude,
    constituency, ward, village, expectedEndDate, fundAllocations, expenseCategories,
  } = req.body;

  const project = await prisma.project.create({
    data: {
      name,
      description,
      totalBudget,
      locationName,
      latitude,
      longitude,
      constituency,
      ward,
      village,
      expectedEndDate: expectedEndDate ? new Date(expectedEndDate) : undefined,
      startDate: new Date(),
      status: 'ACTIVE',
      adminId: req.user!.userId,
      funds: fundAllocations?.length
        ? { create: fundAllocations.map((fa: { fundId: string; allocatedAmount: number }) => ({
            fundId: fa.fundId,
            allocatedAmount: fa.allocatedAmount,
          })) }
        : undefined,
      expenses: expenseCategories?.length
        ? { create: expenseCategories.map((ec: { name: string; budgetAmount: number }, i: number) => ({
            name: ec.name,
            budgetAmount: ec.budgetAmount,
            sortOrder: i,
          })) }
        : undefined,
    },
    include: { funds: { include: { fund: true } }, expenses: true },
  });

  await broadcastToCitizens(
    `NAMMA TN 360: New project "${name}" started in ${village}, ${ward}. Track every rupee on your dashboard.`,
    'PROJECT_STARTED',
    { constituency, ward }
  );

  await updateDevelopmentScore(constituency, ward, village);
  res.status(201).json(project);
});

router.patch('/:id', authenticate, requireRole('PROJECT_ADMIN'), async (req, res) => {
  const { status, progressPercent, ...rest } = req.body;
  const project = await prisma.project.update({
    where: { id: req.params.id as string },
    data: {
      ...rest,
      status,
      progressPercent,
      completedAt: status === 'COMPLETED' ? new Date() : undefined,
    },
  });

  if (status === 'COMPLETED') {
    await broadcastToCitizens(
      `NAMMA TN 360: Project "${project.name}" completed. Please verify via Citizen Audit.`,
      'PROJECT_COMPLETED',
      { constituency: project.constituency, ward: project.ward }
    );
    await updateDevelopmentScore(project.constituency, project.ward, project.village);
  }

  res.json(project);
});

router.post('/:id/contractors', authenticate, requireRole('PROJECT_ADMIN'), async (req, res) => {
  const { name, company, phone, email } = req.body;
  const contractor = await prisma.contractor.create({
    data: { projectId: req.params.id as string, name, company, phone, email },
  });
  res.status(201).json(contractor);
});

router.post('/:id/uploads', authenticate, requireRole('PROJECT_ADMIN'), async (req, res) => {
  const { contractorId, type, title, description, filePath, latitude, longitude } = req.body;
  const upload = await prisma.projectUpload.create({
    data: {
      projectId: req.params.id as string,
      contractorId,
      type,
      title,
      description,
      filePath,
      latitude,
      longitude,
      status: 'PENDING',
    },
  });
  res.status(201).json(upload);
});

router.patch('/uploads/:uploadId/verify', authenticate, requireRole('PROJECT_ADMIN'), async (req, res) => {
  const { status, rejectionNote } = req.body as { status: UploadStatus; rejectionNote?: string };
  const upload = await prisma.projectUpload.update({
    where: { id: req.params.uploadId as string },
    data: {
      status,
      verifiedById: req.user!.userId,
      verifiedAt: new Date(),
      rejectionNote,
    },
    include: { project: true },
  });
  res.json(upload);
});

router.post('/:id/expenses', authenticate, requireRole('PROJECT_ADMIN'), async (req, res) => {
  const { categoryId, description, amount, billNumber } = req.body;

  const expense = await prisma.expense.create({
    data: { categoryId, description, amount, billNumber },
  });

  const category = await prisma.expenseCategory.update({
    where: { id: categoryId },
    data: { spentAmount: { increment: amount } },
  });

  const project = await prisma.project.update({
    where: { id: req.params.id as string },
    data: { spentAmount: { increment: amount } },
  });

  if (amount >= 50000) {
    await broadcastToCitizens(
      `NAMMA TN 360: ₹${amount.toLocaleString('en-IN')} spent on ${category.name} for "${project.name}". View details on dashboard.`,
      'MAJOR_EXPENDITURE',
      { constituency: project.constituency, ward: project.ward }
    );
  }

  await analyzeProject(req.params.id as string);
  res.status(201).json({ expense, category, project });
});

router.get('/:id/transparency', async (req, res) => {
  const project = await prisma.project.findUnique({
    where: { id: req.params.id as string },
    include: {
      expenses: { include: { expenses: true }, orderBy: { sortOrder: 'asc' } },
      uploads: { where: { status: 'VERIFIED' }, orderBy: { uploadedAt: 'desc' } },
      funds: { include: { fund: true } },
      audits: true,
    },
  });
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const breakdown = project.expenses.map((cat) => ({
    category: cat.name,
    budget: cat.budgetAmount,
    spent: cat.spentAmount,
    remaining: cat.budgetAmount - cat.spentAmount,
    expenses: cat.expenses,
    percentUsed: cat.budgetAmount > 0 ? Math.round((cat.spentAmount / cat.budgetAmount) * 100) : 0,
  }));

  res.json({
    project: {
      id: project.id,
      name: project.name,
      totalBudget: project.totalBudget,
      spentAmount: project.spentAmount,
      remainingBudget: project.totalBudget - project.spentAmount,
      progressPercent: project.progressPercent,
      status: project.status,
      startDate: project.startDate,
      expectedEndDate: project.expectedEndDate,
      completedAt: project.completedAt,
    },
    everyRupeeBreakdown: breakdown,
    verifiedDocuments: project.uploads,
    fundSources: project.funds,
    citizenAudits: project.audits,
    transparencyScore: computeTransparencyScore(project),
  });
});

function computeTransparencyScore(project: {
  expenses: { budgetAmount: number; spentAmount: number }[];
  uploads: unknown[];
  audits: { verdict: string }[];
}): number {
  let score = 0;
  if (project.expenses.length > 0) score += 30;
  if (project.uploads.length > 0) score += 30;
  const documented = project.expenses.filter((e) => e.spentAmount > 0).length;
  if (documented > 0) score += 20;
  const goodAudits = project.audits.filter((a) => a.verdict === 'COMPLETED').length;
  if (project.audits.length > 0) score += Math.round((goodAudits / project.audits.length) * 20);
  else score += 10;
  return Math.min(100, score);
}

export default router;
