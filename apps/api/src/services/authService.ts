import bcrypt from 'bcrypt';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { verifyTotp } from './totpService';

const BCRYPT_ROUNDS = 12;

function signAccess(userId: string): string {
  return jwt.sign(
    { userId },
    process.env.JWT_ACCESS_SECRET!,
    { expiresIn: (process.env.JWT_ACCESS_EXPIRES_IN ?? '15m') as jwt.SignOptions['expiresIn'] }
  );
}

async function createRefreshToken(userId: string): Promise<string> {
  const token = crypto.randomBytes(48).toString('hex');
  const expiresIn = process.env.JWT_REFRESH_EXPIRES_IN ?? '7d';
  const days = parseInt(expiresIn) || 7;
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + (expiresIn.includes('d') ? days : 7));

  await prisma.refreshToken.create({
    data: { token, userId, expiresAt },
  });
  return token;
}

export async function register(email: string, password: string, name?: string) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new Error('Email already registered');

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await prisma.user.create({
    data: { email, passwordHash, name },
    select: { id: true, email: true, name: true, settings: true, createdAt: true },
  });

  const accessToken = signAccess(user.id);
  const refreshToken = await createRefreshToken(user.id);
  return { user, accessToken, refreshToken };
}

export async function login(email: string, password: string, totpToken?: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error('Invalid credentials');

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) throw new Error('Invalid credentials');

  if (user.totpEnabled && user.totpSecret) {
    if (!totpToken || !(await verifyTotp(totpToken, user.totpSecret))) {
      throw new Error('TOTP_REQUIRED');
    }
  }

  const accessToken = signAccess(user.id);
  const refreshToken = await createRefreshToken(user.id);
  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      settings: user.settings,
      subscriptionTier: user.subscriptionTier,
      subscriptionStatus: user.subscriptionStatus,
      totpEnabled: user.totpEnabled,
    },
    accessToken,
    refreshToken,
  };
}

export async function refresh(refreshToken: string) {
  const stored = await prisma.refreshToken.findUnique({
    where: { token: refreshToken },
    include: { user: true },
  });
  if (!stored || stored.expiresAt < new Date()) {
    throw new Error('Invalid refresh token');
  }

  await prisma.refreshToken.delete({ where: { id: stored.id } });
  const accessToken = signAccess(stored.userId);
  const newRefresh = await createRefreshToken(stored.userId);
  return { accessToken, refreshToken: newRefresh };
}

export async function logout(refreshToken?: string) {
  if (refreshToken) {
    await prisma.refreshToken.deleteMany({ where: { token: refreshToken } });
  }
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) throw new Error('Current password is incorrect');

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
}
