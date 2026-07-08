import { Router } from 'express';
import { prisma } from '../lib/prisma.js';

export const gisRouter = Router();

gisRouter.get('/', async (_req, res) => {
  const projects = await prisma.project.findMany({
    where: { latitude: { not: null }, longitude: { not: null }, status: { not: 'DRAFT' } },
    select: {
      id: true, name: true, status: true, latitude: true, longitude: true,
      locationName: true, progressPercent: true, totalBudget: true, spentAmount: true,
      constituency: true, ward: true, village: true,
    },
  });

  const complaints = await prisma.complaint.findMany({
    where: { latitude: { not: null }, status: { in: ['OPEN', 'IN_PROGRESS'] } },
    select: {
      id: true, title: true, category: true, status: true,
      latitude: true, longitude: true, locationName: true,
    },
  });

  const developmentHeatMap = await prisma.developmentScore.findMany();
  res.json({ projects, complaints, developmentHeatMap });
});
