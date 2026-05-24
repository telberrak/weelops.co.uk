import type { Response } from 'express';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  totpDisableSchema,
  totpEnableSchema,
  updateProfileSchema,
} from '@wheeldesk/shared';
import type { AuthRequest } from '../middleware/auth';
import * as authService from '../services/authService';
import * as totpService from '../services/totpService';
import { getUserSubscription } from '../services/entitlementService';
import { prisma } from '../lib/prisma';

const cookieOptions = {
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === 'true',
  sameSite: 'lax' as const,
  domain: process.env.COOKIE_DOMAIN,
  path: '/',
};

export async function register(req: AuthRequest, res: Response) {
  const body = registerSchema.parse(req.body);
  try {
    const result = await authService.register(body.email, body.password, body.name);
    res.cookie('accessToken', result.accessToken, {
      ...cookieOptions,
      maxAge: 15 * 60 * 1000,
    });
    res.cookie('refreshToken', result.refreshToken, {
      ...cookieOptions,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.status(201).json({
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Registration failed' });
  }
}

export async function login(req: AuthRequest, res: Response) {
  const body = loginSchema.parse(req.body);
  try {
    const result = await authService.login(body.email, body.password, body.totpToken);
    res.cookie('accessToken', result.accessToken, {
      ...cookieOptions,
      maxAge: 15 * 60 * 1000,
    });
    res.cookie('refreshToken', result.refreshToken, {
      ...cookieOptions,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Invalid credentials';
    if (msg === 'TOTP_REQUIRED') {
      res.status(401).json({ error: 'Authenticator code required', code: 'TOTP_REQUIRED' });
      return;
    }
    res.status(401).json({ error: 'Invalid credentials' });
  }
}

export async function refresh(req: AuthRequest, res: Response) {
  const token = req.cookies?.refreshToken ?? req.body?.refreshToken;
  if (!token) {
    res.status(401).json({ error: 'Refresh token required' });
    return;
  }
  try {
    const result = await authService.refresh(token);
    res.cookie('accessToken', result.accessToken, {
      ...cookieOptions,
      maxAge: 15 * 60 * 1000,
    });
    res.cookie('refreshToken', result.refreshToken, {
      ...cookieOptions,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.json(result);
  } catch {
    res.status(401).json({ error: 'Invalid refresh token' });
  }
}

export async function logout(req: AuthRequest, res: Response) {
  const token = req.cookies?.refreshToken ?? req.body?.refreshToken;
  await authService.logout(token);
  res.clearCookie('accessToken');
  res.clearCookie('refreshToken');
  res.json({ success: true });
}

export async function getProfile(req: AuthRequest, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    select: {
      id: true,
      email: true,
      name: true,
      settings: true,
      createdAt: true,
      subscriptionTier: true,
      subscriptionStatus: true,
      totpEnabled: true,
      trialEndsAt: true,
    },
  });
  const subscription = await getUserSubscription(req.userId!);
  res.json({ ...user, subscription });
}

export async function updateProfile(req: AuthRequest, res: Response) {
  const body = updateProfileSchema.parse(req.body);
  const user = await prisma.user.update({
    where: { id: req.userId },
    data: body,
    select: { id: true, email: true, name: true, settings: true },
  });
  res.json(user);
}

export async function changePassword(req: AuthRequest, res: Response) {
  const body = changePasswordSchema.parse(req.body);
  try {
    await authService.changePassword(
      req.userId!,
      body.currentPassword,
      body.newPassword
    );
    res.json({ success: true });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Failed' });
  }
}

export async function setupTotp(req: AuthRequest, res: Response) {
  const data = await totpService.setupTotp(req.userId!);
  res.json(data);
}

export async function enableTotp(req: AuthRequest, res: Response) {
  const body = totpEnableSchema.parse(req.body);
  const ok = await totpService.enableTotp(req.userId!, body.token);
  if (!ok) {
    res.status(400).json({ error: 'Invalid authenticator code' });
    return;
  }
  res.json({ success: true, totpEnabled: true });
}

export async function disableTotp(req: AuthRequest, res: Response) {
  const body = totpDisableSchema.parse(req.body);
  const result = await totpService.disableTotp(req.userId!, body.token, body.password);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ success: true, totpEnabled: false });
}
