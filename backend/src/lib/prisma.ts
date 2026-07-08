import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

export const FUND_CATEGORY_LABELS: Record<string, string> = {
  MLA_FUND: 'MLA Fund',
  MP_FUND: 'MP Fund',
  PANCHAYAT_FUND: 'Panchayat Fund',
  MUNICIPALITY_FUND: 'Municipality Fund',
  STATE_SCHEME_FUND: 'State Scheme Fund',
  CENTRAL_SCHEME_FUND: 'Central Scheme Fund',
  CSR_FUND: 'CSR Fund',
  DISASTER_RELIEF_FUND: 'Disaster Relief Fund',
  OTHER_FUNDS: 'Other Funds',
};

export const JWT_SECRET = process.env.JWT_SECRET || 'namma-tn-360-qgov-secret-key';
