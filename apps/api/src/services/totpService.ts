import { generateSecret, generateURI, verify } from 'otplib';
import { prisma } from '../lib/prisma';

export async function generateTotpSecret(): Promise<string> {
  return generateSecret();
}

export function getTotpUri(email: string, secret: string): string {
  return generateURI({
    issuer: 'WheelDesk',
    label: email,
    secret,
  });
}

export async function verifyTotp(token: string, secret: string): Promise<boolean> {
  const result = await verify({ secret, token });
  return result.valid;
}

export async function setupTotp(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const secret = await generateTotpSecret();
  await prisma.user.update({
    where: { id: userId },
    data: { totpSecret: secret, totpEnabled: false },
  });
  return {
    secret,
    uri: getTotpUri(user.email, secret),
  };
}

export async function enableTotp(userId: string, token: string): Promise<boolean> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.totpSecret || !(await verifyTotp(token, user.totpSecret))) return false;
  await prisma.user.update({
    where: { id: userId },
    data: { totpEnabled: true },
  });
  return true;
}

export async function disableTotp(
  userId: string,
  token: string,
  password: string
): Promise<{ ok: boolean; error?: string }> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.totpSecret || !user.totpEnabled) {
    return { ok: false, error: '2FA is not enabled' };
  }
  if (!(await verifyTotp(token, user.totpSecret))) {
    return { ok: false, error: 'Invalid authenticator code' };
  }
  const bcrypt = await import('bcrypt');
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) return { ok: false, error: 'Invalid password' };

  await prisma.user.update({
    where: { id: userId },
    data: { totpEnabled: false, totpSecret: null },
  });
  return { ok: true };
}
