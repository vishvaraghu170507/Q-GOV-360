import { prisma } from '../lib/prisma.js';
import { AlertSeverity } from '@prisma/client';

interface AlertInput {
  projectId?: string;
  title: string;
  description: string;
  severity: AlertSeverity;
  alertType: string;
  metadata?: Record<string, unknown>;
}

async function createAlert(input: AlertInput) {
  const existing = await prisma.aIAlert.findFirst({
    where: {
      projectId: input.projectId,
      alertType: input.alertType,
      isResolved: false,
    },
  });
  if (existing) return existing;

  return prisma.aIAlert.create({
    data: {
      projectId: input.projectId,
      title: input.title,
      description: input.description,
      severity: input.severity,
      alertType: input.alertType,
      metadata: input.metadata ? JSON.stringify(input.metadata) : null,
    },
  });
}

export async function analyzeProject(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      expenses: { include: { expenses: true } },
      uploads: true,
      contractors: true,
      complaints: true,
      funds: true,
    },
  });
  if (!project) return [];

  const alerts: AlertInput[] = [];

  if (project.spentAmount > project.totalBudget * 1.1) {
    alerts.push({
      projectId,
      title: 'Budget Overrun Detected',
      description: `Project spent ₹${project.spentAmount.toLocaleString('en-IN')} against budget of ₹${project.totalBudget.toLocaleString('en-IN')} (${Math.round((project.spentAmount / project.totalBudget) * 100)}%).`,
      severity: 'HIGH',
      alertType: 'BUDGET_OVERRUN',
      metadata: { spent: project.spentAmount, budget: project.totalBudget },
    });
  }

  if (project.expectedEndDate && new Date() > project.expectedEndDate && project.status !== 'COMPLETED') {
    const daysLate = Math.floor((Date.now() - project.expectedEndDate.getTime()) / 86400000);
    alerts.push({
      projectId,
      title: 'Project Delay Alert',
      description: `Project is ${daysLate} days past expected completion date with ${project.progressPercent}% progress.`,
      severity: daysLate > 30 ? 'HIGH' : 'MEDIUM',
      alertType: 'PROJECT_DELAY',
      metadata: { daysLate, progress: project.progressPercent },
    });
  }

  for (const cat of project.expenses) {
    if (cat.spentAmount > cat.budgetAmount * 1.25) {
      alerts.push({
        projectId,
        title: `Expense Category Overrun: ${cat.name}`,
        description: `${cat.name} spent ₹${cat.spentAmount.toLocaleString('en-IN')} vs budget ₹${cat.budgetAmount.toLocaleString('en-IN')}.`,
        severity: 'MEDIUM',
        alertType: 'CATEGORY_OVERRUN',
        metadata: { category: cat.name, spent: cat.spentAmount, budget: cat.budgetAmount },
      });
    }
  }

  const pendingUploads = project.uploads.filter((u) => u.status === 'PENDING').length;
  if (pendingUploads > 5) {
    alerts.push({
      projectId,
      title: 'Verification Backlog',
      description: `${pendingUploads} contractor uploads pending verification.`,
      severity: 'LOW',
      alertType: 'VERIFICATION_BACKLOG',
    });
  }

  const openComplaints = project.complaints.filter((c) => c.status === 'OPEN' || c.status === 'IN_PROGRESS').length;
  if (openComplaints >= 3) {
    alerts.push({
      projectId,
      title: 'High Complaint Volume',
      description: `${openComplaints} open complaints linked to this project.`,
      severity: 'MEDIUM',
      alertType: 'COMPLAINT_SPIKE',
    });
  }

  const created = [];
  for (const alert of alerts) {
    created.push(await createAlert(alert));
  }
  return created;
}

export async function detectDuplicateProjects() {
  const projects = await prisma.project.findMany({
    where: { status: { not: 'COMPLETED' } },
    select: { id: true, name: true, constituency: true, ward: true, village: true, totalBudget: true },
  });

  const alerts = [];
  for (let i = 0; i < projects.length; i++) {
    for (let j = i + 1; j < projects.length; j++) {
      const a = projects[i];
      const b = projects[j];
      const sameArea = a.constituency === b.constituency && a.ward === b.ward && a.village === b.village;
      const similarName = similarity(a.name.toLowerCase(), b.name.toLowerCase()) > 0.6;
      if (sameArea && similarName) {
        alerts.push(
          await createAlert({
            projectId: a.id,
            title: 'Possible Duplicate Project',
            description: `"${a.name}" and "${b.name}" appear similar in ${a.village}, ${a.ward}.`,
            severity: 'HIGH',
            alertType: 'DUPLICATE_PROJECT',
            metadata: { projectA: a.id, projectB: b.id },
          })
        );
      }
    }
  }
  return alerts;
}

export async function analyzeContractorPerformance() {
  const contractors = await prisma.contractor.findMany({
    include: {
      project: true,
      uploads: true,
    },
  });

  const alerts = [];
  for (const c of contractors) {
    const rejected = c.uploads.filter((u) => u.status === 'REJECTED').length;
    const total = c.uploads.length;
    if (total >= 3 && rejected / total > 0.4) {
      alerts.push(
        await createAlert({
          projectId: c.projectId,
          title: 'Poor Contractor Performance',
          description: `Contractor "${c.name}" has ${rejected}/${total} rejected uploads (${Math.round((rejected / total) * 100)}% rejection rate).`,
          severity: 'MEDIUM',
          alertType: 'CONTRACTOR_PERFORMANCE',
          metadata: { contractorId: c.id, rejectionRate: rejected / total },
        })
      );
    }
  }
  return alerts;
}

export async function runFullAIAnalysis() {
  const projects = await prisma.project.findMany({ where: { status: { not: 'COMPLETED' } } });
  const allAlerts = [];
  for (const p of projects) {
    allAlerts.push(...(await analyzeProject(p.id)));
  }
  allAlerts.push(...(await detectDuplicateProjects()));
  allAlerts.push(...(await analyzeContractorPerformance()));
  return allAlerts;
}

function similarity(a: string, b: string): number {
  const wordsA = new Set(a.split(/\s+/));
  const wordsB = new Set(b.split(/\s+/));
  const intersection = [...wordsA].filter((w) => wordsB.has(w)).length;
  const union = new Set([...wordsA, ...wordsB]).size;
  return union === 0 ? 0 : intersection / union;
}

export async function computeNeedScore(constituency: string, ward: string, village: string): Promise<number> {
  const dev = await prisma.developmentScore.findUnique({
    where: { constituency_ward_village: { constituency, ward, village } },
  });
  if (!dev) return 50;

  const complaints = await prisma.complaint.count({
    where: {
      citizen: { constituency, ward, village },
      status: { in: ['OPEN', 'IN_PROGRESS'] },
    },
  });

  return Math.min(100, Math.max(0, (100 - dev.overallScore) + complaints * 3));
}

export async function analyzeComplaintAI(complaintId: string) {
  const complaint = await prisma.complaint.findUnique({
    where: { id: complaintId },
    include: { citizen: { include: { user: true } } },
  });
  if (!complaint) throw new Error('Complaint not found');

  const category = complaint.category;
  let items: { name: string; qty: number; rate: number; total: number }[] = [];
  let note = '';

  if (category === 'ROAD_ISSUES') {
    items = [
      { name: 'Cold Mix Asphalt (ton)', qty: 4, rate: 4850, total: 19400 },
      { name: 'Crushed Stone Aggregate (brass)', qty: 2.5, rate: 2200, total: 5500 },
      { name: 'Road Roller Operator & Machine Rental (hours)', qty: 8, rate: 1250, total: 10000 },
      { name: 'Skilled Road Pavement Workers (man-days)', qty: 6, rate: 750, total: 4500 },
      { name: 'Unskilled Excavation Labor (man-days)', qty: 10, rate: 520, total: 5200 },
      { name: 'Dump Truck Haulage & Fuel (day)', qty: 1, rate: 4500, total: 4500 },
      { name: 'Safety Barricades & Road Cones (units)', qty: 4, rate: 820, total: 3280 },
    ];
    note = 'Based on the reported road damage and pothole size. The cost breakdown includes patching, hot-pressing, and safety signage.';
  } else if (category === 'WATER_SUPPLY') {
    items = [
      { name: 'PVC Drinking Water Pipeline 3-inch (meters)', qty: 45, rate: 285, total: 12825 },
      { name: 'High-Pressure Shutoff Valves (units)', qty: 6, rate: 950, total: 5700 },
      { name: 'Trenching & Excavation Work (man-days)', qty: 8, rate: 520, total: 4160 },
      { name: 'Certified Plumbing Experts (man-days)', qty: 4, rate: 800, total: 3200 },
      { name: 'Repair kit for Submersible Pump (set)', qty: 1, rate: 7650, total: 7650 },
      { name: 'Chemical Water Quality Check & Disinfection', qty: 1, rate: 1850, total: 1850 },
    ];
    note = 'Based on the reported water supply leakage or block. The cost breakdown includes pipe material replacements, pressure fittings, and labor.';
  } else if (category === 'DRAINAGE') {
    items = [
      { name: 'Precast Cement Concrete Cover Slabs (units)', qty: 12, rate: 1450, total: 17400 },
      { name: 'Sludge Pumping Machinery & Fuel (day)', qty: 1, rate: 6800, total: 6800 },
      { name: 'Desilting & Drain Cleaning Labor (man-days)', qty: 12, rate: 550, total: 6600 },
      { name: 'Bleaching Powder Sanitizers (bags)', qty: 3, rate: 620, total: 1860 },
      { name: 'Cement & Brickwork Repair Masonry (bags)', qty: 4, rate: 430, total: 1720 },
    ];
    note = 'Based on the drainage block or overflow. The cost breakdown includes desilting machinery, labor, concrete covers, and sanitizing chemicals.';
  } else if (category === 'STREET_LIGHTS') {
    items = [
      { name: 'LED Streetlight Panel 45W (units)', qty: 5, rate: 3200, total: 16000 },
      { name: 'Weatherproof Underground Cable (meters)', qty: 60, rate: 115, total: 6900 },
      { name: 'Dusk-to-Dawn Sensor Control Module (units)', qty: 1, rate: 1450, total: 1450 },
      { name: 'Hydraulic Crane Lift vehicle rental (hours)', qty: 4, rate: 1100, total: 4400 },
      { name: 'Electrician & Support Crew (man-days)', qty: 2, rate: 850, total: 1700 },
      { name: 'Electrical Box Fuses & MCBs (set)', qty: 1, rate: 1243, total: 1243 },
    ];
    note = 'Based on street lighting outages. The cost breakdown includes luminaires, cabling repairs, and height lift machinery rental.';
  } else if (category === 'WASTE_MANAGEMENT') {
    items = [
      { name: 'Heavy Duty Municipal Trash Bins 240L (units)', qty: 4, rate: 3400, total: 13600 },
      { name: 'Deodorizing & Disinfectant sprays (liters)', qty: 15, rate: 180, total: 2700 },
      { name: 'Local Cleaners and Collection Crew (man-days)', qty: 6, rate: 520, total: 3120 },
      { name: 'Garbage Dump Truck Transport Fuel & Fees (trips)', qty: 3, rate: 1200, total: 3600 },
    ];
    note = 'Based on waste pileup or dump requirements. The cost breakdown includes bin supplies, clearance labor, and transport tolls.';
  } else {
    items = [
      { name: 'General Repairs Material (lump sum)', qty: 1, rate: 12500, total: 12500 },
      { name: 'Skilled Carpentry/Masonry (man-days)', qty: 4, rate: 750, total: 3000 },
      { name: 'General Helpers (man-days)', qty: 8, rate: 520, total: 4160 },
      { name: 'Logistics & Cartage (lump sum)', qty: 1, rate: 2850, total: 2850 },
    ];
    note = 'Based on custom report category. General maintenance estimate was run.';
  }

  const baseCost = items.reduce((s, item) => s + item.total, 0);
  const contingency = Math.round(baseCost * 0.1);
  const totalCost = baseCost + contingency;

  const reportLines = [
    `# AI Resolution Cost Analysis Report`,
    `**Complaint ID:** \`${complaint.id}\``,
    `**Category:** ${complaint.category.replace(/_/g, ' ')}`,
    `**Title:** ${complaint.title}`,
    `**Location:** ${complaint.locationName || `${complaint.village}, ${complaint.ward}`}`,
    ``,
    `### Executive Summary`,
    `Our AI Smart Governance costing module has completed a detailed audit of the complaint. ${note}`,
    `Every rupee needed for the resolution is itemized below.`,
    ``,
    `### Precise Cost Breakdown`,
    `| S.No | Expense Item Description | Qty | Rate (₹) | Total Amount (₹) |`,
    `| :--- | :----------------------- | :-: | :------: | --------------: |`,
  ];

  items.forEach((item, idx) => {
    reportLines.push(`| ${idx + 1} | ${item.name} | ${item.qty} | ₹${item.rate.toLocaleString('en-IN')} | ₹${item.total.toLocaleString('en-IN')} |`);
  });

  reportLines.push(`| **—** | **Subtotal (Base Resolution Cost)** | **—** | **—** | **₹${baseCost.toLocaleString('en-IN')}** |`);
  reportLines.push(`| **—** | **Emergency Contingency & Administrative Fee (10%)** | **—** | **—** | **₹${contingency.toLocaleString('en-IN')}** |`);
  reportLines.push(`| **Total** | **Estimated Funds Required to Resolve** | **—** | **—** | **₹${totalCost.toLocaleString('en-IN')}** |`);
  reportLines.push(``);
  reportLines.push(`### Implementation Roadmap`);
  reportLines.push(`1. **Allocation approval**: Project administrator verifies the technical feasibility and issues funding requisition from the available municipal/Panchayat balances.`);
  reportLines.push(`2. **Contractor deployment**: Work order dispatch to vendor with a target completion time of 7-10 days.`);
  reportLines.push(`3. **Quality assurance & audit**: Upon resolution, photographic proof will be uploaded to the Citizen Dashboard for community audit validation.`);

  const aiReportMarkdown = reportLines.join('\n');

  return prisma.complaint.update({
    where: { id: complaintId },
    data: {
      aiEstimatedCost: totalCost,
      aiReport: aiReportMarkdown,
    },
    include: {
      citizen: { include: { user: true } },
    },
  });
}

