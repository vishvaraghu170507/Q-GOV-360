import { prisma } from '../lib/prisma.js';

export async function updateDevelopmentScore(constituency: string, ward: string, village: string) {
  const projects = await prisma.project.findMany({
    where: { constituency, ward, village },
    include: { audits: true, complaints: true },
  });

  const completed = projects.filter((p) => p.status === 'COMPLETED');
  const avgProgress = projects.length
    ? projects.reduce((s, p) => s + p.progressPercent, 0) / projects.length
    : 0;

  const roadProjects = projects.filter((p) => /road|street|highway/i.test(p.name)).length;
  const waterProjects = projects.filter((p) => /water|pipeline|bore/i.test(p.name)).length;
  const healthProjects = projects.filter((p) => /hospital|health|medical|phc/i.test(p.name)).length;
  const eduProjects = projects.filter((p) => /school|education|library/i.test(p.name)).length;
  const lightProjects = projects.filter((p) => /light|streetlight|solar/i.test(p.name)).length;

  const areaComplaints = await prisma.complaint.findMany({
    where: { citizen: { constituency, ward, village } },
  });
  const resolved = areaComplaints.filter((c) => c.status === 'RESOLVED' || c.status === 'CLOSED').length;
  const complaintScore = areaComplaints.length ? (resolved / areaComplaints.length) * 100 : 70;

  const allAudits = projects.flatMap((p) => p.audits);
  const goodAudits = allAudits.filter((a) => a.verdict === 'COMPLETED').length;
  const feedbackScore = allAudits.length ? (goodAudits / allAudits.length) * 100 : 50;

  const roadsScore = Math.min(100, roadProjects * 20 + avgProgress * 0.3);
  const waterScore = Math.min(100, waterProjects * 25 + avgProgress * 0.2);
  const healthcareScore = Math.min(100, healthProjects * 30 + (completed.length > 0 ? 20 : 0));
  const educationScore = Math.min(100, eduProjects * 25 + avgProgress * 0.15);
  const lightingScore = Math.min(100, lightProjects * 30 + avgProgress * 0.1);

  const overallScore = Math.round(
    (roadsScore * 0.2 +
      waterScore * 0.2 +
      healthcareScore * 0.15 +
      educationScore * 0.15 +
      lightingScore * 0.1 +
      complaintScore * 0.1 +
      feedbackScore * 0.1) *
      100
  ) / 100;

  return prisma.developmentScore.upsert({
    where: { constituency_ward_village: { constituency, ward, village } },
    create: {
      constituency,
      ward,
      village,
      roadsScore,
      waterScore,
      healthcareScore,
      educationScore,
      lightingScore,
      complaintScore,
      feedbackScore,
      overallScore,
    },
    update: {
      roadsScore,
      waterScore,
      healthcareScore,
      educationScore,
      lightingScore,
      complaintScore,
      feedbackScore,
      overallScore,
    },
  });
}

export async function refreshAllDevelopmentScores() {
  const citizens = await prisma.citizen.findMany({
    select: { constituency: true, ward: true, village: true },
    distinct: ['constituency', 'ward', 'village'],
  });

  const results = [];
  for (const c of citizens) {
    results.push(await updateDevelopmentScore(c.constituency, c.ward, c.village));
  }
  return results;
}
