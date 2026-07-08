import { prisma } from '../lib/prisma.js';

export async function sendSMS(mobile: string, message: string, eventType: string) {
  const log = await prisma.sMSLog.create({
    data: { mobile, message, eventType, status: 'SENT' },
  });
  console.log(`[SMS → ${mobile}] (${eventType}): ${message}`);
  return log;
}

export async function notifyFundRelease(mobile: string, category: string, amount: number) {
  return sendSMS(
    mobile,
    `NAMMA TN 360: ₹${amount.toLocaleString('en-IN')} released from ${category}. Track every rupee at qgov.tn.gov.in`,
    'FUND_RELEASED'
  );
}

export async function notifyProjectStart(mobile: string, projectName: string) {
  return sendSMS(
    mobile,
    `NAMMA TN 360: Project "${projectName}" has started. Monitor progress on your Citizen Dashboard.`,
    'PROJECT_STARTED'
  );
}

export async function notifyMajorExpenditure(mobile: string, projectName: string, amount: number, category: string) {
  return sendSMS(
    mobile,
    `NAMMA TN 360: ₹${amount.toLocaleString('en-IN')} spent on ${category} for "${projectName}". View bills on dashboard.`,
    'MAJOR_EXPENDITURE'
  );
}

export async function notifyProjectComplete(mobile: string, projectName: string) {
  return sendSMS(
    mobile,
    `NAMMA TN 360: Project "${projectName}" completed. Please verify quality via Citizen Audit.`,
    'PROJECT_COMPLETED'
  );
}

export async function notifyDisasterFund(mobile: string, amount: number) {
  return sendSMS(
    mobile,
    `NAMMA TN 360: Disaster Relief Fund of ₹${amount.toLocaleString('en-IN')} released for your area. Stay safe.`,
    'DISASTER_FUND'
  );
}

export async function notifyComplaintUpdate(mobile: string, title: string, status: string) {
  return sendSMS(
    mobile,
    `NAMMA TN 360: Complaint "${title}" status updated to ${status}.`,
    'COMPLAINT_UPDATE'
  );
}

export async function broadcastToCitizens(message: string, eventType: string, filter?: { constituency?: string; ward?: string }) {
  const where: Record<string, string> = {};
  if (filter?.constituency) where.constituency = filter.constituency;
  if (filter?.ward) where.ward = filter.ward;

  const citizens = await prisma.citizen.findMany({ where, select: { mobile: true } });
  for (const c of citizens) {
    await sendSMS(c.mobile, message, eventType);
  }
}

export async function notifyComplaintAIReport(mobile: string, title: string, cost: number) {
  return sendSMS(
    mobile,
    `NAMMA TN 360: AI analyzed your complaint "${title}". Resolution estimate: ₹${cost.toLocaleString('en-IN')}. Check your Citizen Dashboard for the full report.`,
    'COMPLAINT_AI_REPORT'
  );
}
