import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './routes/auth.js';
import fundRoutes from './routes/funds.js';
import projectRoutes from './routes/projects.js';
import complaintRoutes from './routes/complaints.js';
import auditRoutes from './routes/audits.js';
import citizenRoutes from './routes/citizens.js';
import { dashboardRouter } from './routes/intelligence.js';
import { quantumRouter } from './routes/quantum.js';
import { aiRouter } from './routes/ai.js';
import { gisRouter } from './routes/gis.js';
import { errorHandler } from './middleware/errorHandler.js';
import { prisma } from './lib/prisma.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', platform: 'NAMMA TN 360 Q-GOV', version: '1.0.0' });
});

app.use('/api/auth', authRoutes);
app.use('/api/funds', fundRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/audits', auditRoutes);
app.use('/api/citizens', citizenRoutes);
app.use('/api/quantum', quantumRouter);
app.use('/api/ai', aiRouter);
app.use('/api/gis', gisRouter);
app.use('/api/dashboard', dashboardRouter);

app.use(errorHandler);

app.listen(PORT, async () => {
  try {
    const userCount = await prisma.user.count();
    if (userCount === 0) {
      console.warn('\n⚠️  Database is empty! Run: npm run db:seed\n');
    }
  } catch (e) {
    console.warn('\n⚠️  Database not ready! Run: npx prisma db push && npm run db:seed\n');
  }
  console.log(`\n🏛️  NAMMA TN 360 Q-GOV API running on http://localhost:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/api/health\n`);
});
