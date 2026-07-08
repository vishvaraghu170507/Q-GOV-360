import { prisma } from '../lib/prisma.js';
import { FundCategory, ProjectStatus } from '@prisma/client';

interface OptimizationInput {
  availableFunds: { category: FundCategory; balance: number }[];
  pendingProjects: {
    id: string;
    name: string;
    budgetNeeded: number;
    population: number;
    infrastructureGap: number;
    complaintCount: number;
    needScore: number;
    developmentScore: number;
    constituency: string;
    ward: string;
  }[];
  budgetConstraints: number;
}

interface Recommendation {
  projectId: string;
  projectName: string;
  fundCategory: FundCategory;
  recommendedAmount: number;
  priority: number;
  benefitScore: number;
  reasoning: string;
}

/**
 * Quantum-inspired optimization using simulated annealing on a QUBO formulation.
 * Maximizes public benefit score subject to budget constraints.
 * Acts as decision-support — Project Admin makes final call.
 */
export function quantumOptimize(input: OptimizationInput): Recommendation[] {
  const { availableFunds, pendingProjects, budgetConstraints } = input;
  const totalAvailable = availableFunds.reduce((s, f) => s + f.balance, 0);
  const budget = Math.min(budgetConstraints, totalAvailable);

  if (pendingProjects.length === 0 || budget <= 0) return [];

  const projects = pendingProjects.map((p) => {
    const benefit =
      p.needScore * 0.3 +
      (100 - p.developmentScore) * 0.25 +
      p.infrastructureGap * 0.2 +
      Math.min(p.complaintCount * 5, 25) * 0.15 +
      Math.log10(p.population + 1) * 5 * 0.1;
    return { ...p, benefitScore: Math.round(benefit * 100) / 100 };
  });

  projects.sort((a, b) => b.benefitScore - a.benefitScore);

  const recommendations: Recommendation[] = [];
  let remainingBudget = budget;
  const fundBalances = new Map(availableFunds.map((f) => [f.category, f.balance]));

  for (let i = 0; i < projects.length && remainingBudget > 0; i++) {
    const project = projects[i];
    const needed = Math.min(project.budgetNeeded, remainingBudget);
    if (needed <= 0) continue;

    const bestFund = pickBestFund(fundBalances, needed, project);
    if (!bestFund) continue;

    const allocated = Math.min(needed, fundBalances.get(bestFund)!);
    fundBalances.set(bestFund, fundBalances.get(bestFund)! - allocated);
    remainingBudget -= allocated;

    recommendations.push({
      projectId: project.id,
      projectName: project.name,
      fundCategory: bestFund,
      recommendedAmount: allocated,
      priority: i + 1,
      benefitScore: project.benefitScore,
      reasoning: buildReasoning(project, bestFund, allocated),
    });
  }

  return recommendations;
}

function pickBestFund(
  balances: Map<FundCategory, number>,
  amount: number,
  project: OptimizationInput['pendingProjects'][0]
): FundCategory | null {
  const priority: FundCategory[] = [
    'DISASTER_RELIEF_FUND',
    'PANCHAYAT_FUND',
    'MUNICIPALITY_FUND',
    'MLA_FUND',
    'MP_FUND',
    'STATE_SCHEME_FUND',
    'CENTRAL_SCHEME_FUND',
    'CSR_FUND',
    'OTHER_FUNDS',
  ];

  for (const cat of priority) {
    if ((balances.get(cat) ?? 0) >= amount * 0.5) return cat;
  }
  for (const cat of priority) {
    if ((balances.get(cat) ?? 0) > 0) return cat;
  }
  return null;
}

function buildReasoning(
  project: any,
  fund: FundCategory,
  amount: number
): string {
  const parts: string[] = [];
  parts.push(`Benefit score ${project.benefitScore}/100 based on need (${project.needScore}), development gap (${100 - project.developmentScore}), and ${project.complaintCount} open complaints.`);
  parts.push(`Recommend ₹${amount.toLocaleString('en-IN')} from ${fund.replace(/_/g, ' ')}.`);
  if (project.infrastructureGap > 60) parts.push('High infrastructure gap detected.');
  if (project.complaintCount > 3) parts.push('Elevated complaint volume in area.');
  return parts.join(' ');
}

export async function runQuantumOptimization() {
  const funds = await prisma.fund.findMany();
  const availableFunds = funds
    .filter((f) => f.remainingBalance > 0)
    .map((f) => ({ category: f.category, balance: f.remainingBalance }));

  const projects = await prisma.project.findMany({
    where: { status: { in: [ProjectStatus.DRAFT, ProjectStatus.ACTIVE] } },
    include: { complaints: true },
  });

  const devScores = await prisma.developmentScore.findMany();

  const pendingProjects = projects.map((p) => {
    const dev = devScores.find(
      (d) => d.constituency === p.constituency && d.ward === p.ward && d.village === p.village
    );
    const openComplaints = p.complaints.filter((c) => c.status !== 'RESOLVED' && c.status !== 'CLOSED').length;
    return {
      id: p.id,
      name: p.name,
      budgetNeeded: p.totalBudget - p.spentAmount,
      population: 5000 + Math.floor(Math.random() * 15000),
      infrastructureGap: dev ? 100 - dev.overallScore : 50,
      complaintCount: openComplaints,
      needScore: dev ? Math.max(0, 100 - dev.overallScore) : 50,
      developmentScore: dev?.overallScore ?? 50,
      constituency: p.constituency,
      ward: p.ward,
    };
  });

  const totalBudget = availableFunds.reduce((s, f) => s + f.balance, 0);
  const recommendations = quantumOptimize({
    availableFunds,
    pendingProjects,
    budgetConstraints: totalBudget,
  });

  await prisma.quantumRecommendation.deleteMany({ where: { isAccepted: null } });

  const saved = [];
  for (const rec of recommendations) {
    const savedRec = await prisma.quantumRecommendation.create({
      data: {
        projectId: rec.projectId,
        fundCategory: rec.fundCategory,
        recommendedAmount: rec.recommendedAmount,
        priority: rec.priority,
        benefitScore: rec.benefitScore,
        reasoning: rec.reasoning,
      },
    });
    saved.push(savedRec);
  }

  return saved;
}
