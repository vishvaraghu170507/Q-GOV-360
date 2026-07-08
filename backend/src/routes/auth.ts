import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { authenticate, signToken } from '../middleware/auth.js';
import { normalizeRationCard, RATION_CARD_ERROR } from '../lib/rationCard.js';

const router = Router();

router.get('/setup-status', async (_req, res) => {
  const fundAdminCount = await prisma.user.count({ where: { role: 'FUND_ADMIN' } });
  res.json({ needsFundAdminSetup: fundAdminCount === 0 });
});

/** One-time Fund Admin registration with official email (only when no Fund Admin exists) */
router.post('/setup/fund-admin', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name?.trim() || !email?.trim() || !password?.trim()) {
    return res.status(400).json({ error: 'Name, email and password are required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  const existing = await prisma.user.count({ where: { role: 'FUND_ADMIN' } });
  if (existing > 0) {
    return res.status(403).json({ error: 'Fund Admin already configured. Please login.' });
  }

  const emailTaken = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (emailTaken) {
    return res.status(409).json({ error: 'This email is already registered' });
  }

  const hash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash: hash,
      role: 'FUND_ADMIN',
    },
  });

  const token = signToken({ userId: user.id, role: user.role });
  res.status(201).json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    message: 'Fund Admin account created successfully',
  });
});

router.post('/fund-admin/login', async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = email?.trim().toLowerCase();
  if (!normalizedEmail || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const admins = await prisma.user.findMany({ where: { role: 'FUND_ADMIN', isActive: true } });
  const user = admins.find((u) => u.email?.toLowerCase() === normalizedEmail);

  if (!user) {
    return res.status(404).json({ error: 'No Fund Admin account found for this email.' });
  }
  if (!user.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Incorrect password' });
  }
  const token = signToken({ userId: user.id, role: user.role });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

router.post('/project-admin/login', async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = email?.trim().toLowerCase();
  if (!normalizedEmail || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const admins = await prisma.user.findMany({ where: { role: 'PROJECT_ADMIN', isActive: true } });
  const user = admins.find((u) => u.email?.toLowerCase() === normalizedEmail);

  if (!user) {
    return res.status(404).json({
      error: 'No Project Admin account found for this email. Ask Fund Admin to create your account first.',
    });
  }
  if (!user.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Incorrect password' });
  }
  const token = signToken({ userId: user.id, role: user.role });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

/** Step 1: Citizen self-registration (one-time) */
router.post('/citizen/signup', async (req, res) => {
  const { name, rationCardNo, mobile, village, constituency, ward } = req.body;

  if (!name?.trim() || !rationCardNo?.trim() || !mobile?.trim() || !village?.trim() || !constituency?.trim()) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  const normalizedMobile = mobile.replace(/\s/g, '');
  const normalizedRation = normalizeRationCard(rationCardNo);
  if (!normalizedRation) {
    return res.status(400).json({ error: RATION_CARD_ERROR });
  }

  const existingRation = await prisma.citizen.findUnique({ where: { rationCardNo: normalizedRation } });
  const existingMobile = await prisma.citizen.findUnique({ where: { mobile: normalizedMobile } });

  if (existingRation || existingMobile) {
    return res.status(409).json({ error: 'Account Already Exists. Please Login.' });
  }

  const user = await prisma.user.create({
    data: { name: name.trim(), role: 'CITIZEN', phone: normalizedMobile },
  });

  const citizen = await prisma.citizen.create({
    data: {
      userId: user.id,
      rationCardNo: normalizedRation,
      mobile: normalizedMobile,
      village: village.trim(),
      constituency: constituency.trim(),
      ward: ward?.trim() || 'General',
      verificationStatus: 'PENDING',
      isVerified: false,
    },
  });

  res.status(201).json({
    message: 'Registration successful. Pending Fund Admin verification.',
    status: 'PENDING',
    citizen: {
      id: citizen.id,
      name: user.name,
      rationCardNo: citizen.rationCardNo,
      mobile: citizen.mobile,
      village: citizen.village,
      constituency: citizen.constituency,
      verificationStatus: citizen.verificationStatus,
    },
  });
});

/** Step 3: Request OTP — ration card + mobile must match verified account */
router.post('/citizen/request-otp', async (req, res) => {
  const { rationCardNo, mobile } = req.body;
  if (!rationCardNo?.trim() || !mobile?.trim()) {
    return res.status(400).json({ error: 'Ration Card Number and Mobile Number are required' });
  }

  const normalizedMobile = mobile.replace(/\s/g, '');
  const normalizedRation = normalizeRationCard(rationCardNo);
  if (!normalizedRation) {
    return res.status(400).json({ error: RATION_CARD_ERROR });
  }

  const citizen = await prisma.citizen.findUnique({
    where: { rationCardNo: normalizedRation },
    include: { user: true },
  });

  if (!citizen || citizen.mobile !== normalizedMobile) {
    return res.status(401).json({ error: 'Invalid Ration Card or Mobile Number' });
  }

  if (citizen.verificationStatus === 'PENDING') {
    return res.status(403).json({
      error: 'Account pending verification. Please wait for Fund Admin approval.',
      status: 'PENDING',
    });
  }

  if (citizen.verificationStatus === 'REJECTED') {
    return res.status(403).json({
      error: 'Account verification was rejected. Contact Fund Admin.',
      status: 'REJECTED',
    });
  }

  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await prisma.oTPRecord.create({
    data: { rationCardNo: normalizedRation, mobile: normalizedMobile, otp, expiresAt },
  });

  console.log(`[OTP → ${citizen.mobile}]: ${otp}`);
  res.json({
    message: 'OTP sent successfully to registered mobile',
    mobile: citizen.mobile.replace(/(\d{2})\d{6}(\d{2})/, '$1******$2'),
  });
});

/** Step 4: Verify OTP and login */
router.post('/citizen/verify-otp', async (req, res) => {
  const { rationCardNo, mobile, otp } = req.body;
  if (!rationCardNo?.trim() || !mobile?.trim() || !otp?.trim()) {
    return res.status(400).json({ error: 'Ration Card, Mobile Number and OTP are required' });
  }

  const normalizedMobile = mobile.replace(/\s/g, '');
  const normalizedRation = normalizeRationCard(rationCardNo);
  if (!normalizedRation) {
    return res.status(400).json({ error: RATION_CARD_ERROR });
  }

  const citizen = await prisma.citizen.findUnique({
    where: { rationCardNo: normalizedRation },
    include: { user: true },
  });

  if (!citizen || citizen.mobile !== normalizedMobile) {
    return res.status(401).json({ error: 'Invalid Ration Card or Mobile Number' });
  }

  if (!citizen.isVerified || citizen.verificationStatus !== 'VERIFIED') {
    return res.status(403).json({ error: 'Account not verified. Please wait for Fund Admin approval.' });
  }

  const record = await prisma.oTPRecord.findFirst({
    where: {
      rationCardNo: normalizedRation,
      mobile: normalizedMobile,
      otp: otp.trim(),
      used: false,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!record) return res.status(401).json({ error: 'Invalid or expired OTP' });

  await prisma.oTPRecord.update({ where: { id: record.id }, data: { used: true } });

  await prisma.citizenLoginLog.create({
    data: {
      citizenId: citizen.id,
      rationCardNo: normalizedRation,
      mobile: normalizedMobile,
    },
  });

  const token = signToken({ userId: citizen.userId, role: 'CITIZEN' });
  res.json({
    token,
    user: {
      id: citizen.userId,
      name: citizen.user.name,
      role: 'CITIZEN',
      rationCardNo: citizen.rationCardNo,
      constituency: citizen.constituency,
      ward: citizen.ward,
      village: citizen.village,
    },
  });
});

router.get('/me', authenticate, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    include: { citizenProfile: true },
  });
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    citizenProfile: user.citizenProfile,
  });
});

export default router;
