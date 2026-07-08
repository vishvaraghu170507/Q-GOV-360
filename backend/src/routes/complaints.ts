import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { notifyComplaintUpdate, notifyComplaintAIReport } from '../services/smsService.js';
import { updateDevelopmentScore } from '../services/developmentScore.js';
import { analyzeComplaintAI } from '../services/aiEngine.js';
import { ComplaintStatus } from '@prisma/client';

const router = Router();

const complaintInclude = {
  citizen: {
    include: {
      user: { select: { name: true, phone: true } },
    },
  },
  project: { select: { id: true, name: true, status: true, locationName: true } },
  resolvedBy: { select: { name: true, role: true } },
  updates: {
    orderBy: { createdAt: 'asc' as const },
    include: { updatedBy: { select: { name: true, role: true } } },
  },
};

router.get('/', authenticate, async (req, res) => {
  const where: Record<string, unknown> = {};
  const { status, category, priority } = req.query;

  if (req.user!.role === 'CITIZEN') {
    const citizen = await prisma.citizen.findUnique({ where: { userId: req.user!.userId } });
    if (citizen) where.citizenId = citizen.id;
  } else if (req.user!.role === 'PROJECT_ADMIN') {
    // Project Admin sees all area complaints for management
  }

  if (status) where.status = status;
  if (category) where.category = category;
  if (priority) where.priority = priority;

  const complaints = await prisma.complaint.findMany({
    where,
    include: complaintInclude,
    orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
  });
  res.json(complaints);
});

router.get('/:id', authenticate, async (req, res) => {
  const complaint = await prisma.complaint.findUnique({
    where: { id: req.params.id as string },
    include: complaintInclude,
  }) as any;
  if (!complaint) return res.status(404).json({ error: 'Complaint not found' });

  if (req.user!.role === 'CITIZEN') {
    const citizen = await prisma.citizen.findUnique({ where: { userId: req.user!.userId } });
    if (!citizen || complaint.citizenId !== citizen.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
  }

  if (req.user!.role === 'PROJECT_ADMIN' && complaint.project) {
    const project = await prisma.project.findUnique({ where: { id: complaint.projectId! } });
    if (project?.adminId !== req.user!.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }
  }

  res.json(complaint);
});

router.post('/', authenticate, requireRole('CITIZEN'), async (req, res) => {
  const citizen = await prisma.citizen.findUnique({ where: { userId: req.user!.userId } });
  if (!citizen) return res.status(404).json({ error: 'Citizen profile not found' });
  if (!citizen.isVerified) return res.status(403).json({ error: 'Account must be verified before filing complaints' });

  const {
    category, title, description, priority, projectId,
    locationName, landmark, addressDetail, latitude, longitude,
    contactMobile, evidenceNote,
  } = req.body;

  if (!category || !title?.trim() || !description?.trim()) {
    return res.status(400).json({ error: 'Category, title and description are required' });
  }

  const complaint = await prisma.complaint.create({
    data: {
      citizenId: citizen.id,
      category,
      title: title.trim(),
      description: description.trim(),
      priority: priority || 'MEDIUM',
      projectId: projectId || null,
      ward: citizen.ward,
      village: citizen.village,
      constituency: citizen.constituency,
      locationName: locationName?.trim() || `${citizen.village}, ${citizen.ward}`,
      landmark: landmark?.trim(),
      addressDetail: addressDetail?.trim(),
      latitude: latitude ? parseFloat(latitude) : null,
      longitude: longitude ? parseFloat(longitude) : null,
      contactMobile: contactMobile?.trim() || citizen.mobile,
      evidenceNote: evidenceNote?.trim(),
      updates: {
        create: {
          status: 'OPEN',
          note: 'Complaint registered by citizen. Awaiting review by Project Admin.',
        },
      },
    },
    include: complaintInclude,
  });

  res.status(201).json(complaint);
});

router.patch('/:id', authenticate, requireRole('PROJECT_ADMIN', 'FUND_ADMIN'), async (req, res) => {
  const { status, resolution, adminRemarks, priority } = req.body as {
    status?: ComplaintStatus;
    resolution?: string;
    adminRemarks?: string;
    priority?: string;
  };

  const existing = await prisma.complaint.findUnique({
    where: { id: req.params.id as string },
    include: { citizen: true, project: true },
  }) as any;
  if (!existing) return res.status(404).json({ error: 'Complaint not found' });

  if (req.user!.role === 'PROJECT_ADMIN' && existing.projectId) {
    const project = await prisma.project.findUnique({ where: { id: existing.projectId } });
    if (project?.adminId !== req.user!.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }
  }

  const newStatus = status || existing.status;
  const timelineNote = resolution || adminRemarks || `Status updated to ${newStatus.replace('_', ' ')}`;

  const complaint = await prisma.complaint.update({
    where: { id: req.params.id as string },
    data: {
      status: newStatus,
      priority: (priority || existing.priority) as any,
      resolution: resolution ?? existing.resolution,
      adminRemarks: adminRemarks ?? existing.adminRemarks,
      resolvedById: newStatus === 'RESOLVED' || newStatus === 'CLOSED' ? req.user!.userId : existing.resolvedById,
      resolvedAt: newStatus === 'RESOLVED' || newStatus === 'CLOSED' ? new Date() : existing.resolvedAt,
      updates: {
        create: {
          status: newStatus,
          note: timelineNote,
          updatedById: req.user!.userId,
        },
      },
    },
    include: complaintInclude,
  }) as any;

  await notifyComplaintUpdate(complaint.citizen.mobile, complaint.title, newStatus);
  await updateDevelopmentScore(complaint.citizen.constituency, complaint.citizen.ward, complaint.citizen.village);

  res.json(complaint);
});

router.post('/:id/ai-analyze', authenticate, requireRole('PROJECT_ADMIN', 'FUND_ADMIN'), async (req, res) => {
  try {
    const updated = await analyzeComplaintAI(req.params.id as string);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'AI Analysis failed' });
  }
});

router.post('/:id/send-report', authenticate, requireRole('PROJECT_ADMIN', 'FUND_ADMIN'), async (req, res) => {
  try {
    const complaint = await prisma.complaint.findUnique({
      where: { id: req.params.id as string },
      include: { citizen: { include: { user: true } } },
    }) as any;
    if (!complaint) return res.status(404).json({ error: 'Complaint not found' });
    if (!complaint.aiEstimatedCost || !complaint.aiReport) {
      return res.status(400).json({ error: 'Run AI Analysis first before sending the report' });
    }

    const updated = await prisma.complaint.update({
      where: { id: req.params.id as string },
      data: {
        aiReportSent: true,
        aiReportSentAt: new Date(),
      },
      include: complaintInclude,
    }) as any;

    if (updated.citizen?.mobile && updated.aiEstimatedCost) {
      await notifyComplaintAIReport(updated.citizen.mobile, updated.title, updated.aiEstimatedCost);
    }

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to send report' });
  }
});

export default router;
