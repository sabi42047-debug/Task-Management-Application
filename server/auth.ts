import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { loadState } from './store.ts';
import type { AuthTokenPayload, StoredUser } from './types.ts';
import type { User } from '../src/types.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_SECONDS = 60 * 60 * 24;

function getSigningSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SECRET;
}

export function sanitizeUser(user: StoredUser, includeEmail: boolean): User {
  const base: User = {
    id: user.id,
    name: user.name,
    role: user.role,
    title: user.title,
    createdAt: user.createdAt,
  };
  if (includeEmail) {
    base.email = user.email;
  }
  return base;
}

export function hashPassword(password: string): Promise<{ hash: string; salt: string }> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve({ hash: derivedKey.toString('hex'), salt });
    });
  });
}

export function verifyPassword(password: string, salt: string, storedHash: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      const expectedBuffer = Buffer.from(storedHash, 'hex');
      if (expectedBuffer.length !== derivedKey.length) {
        resolve(false);
        return;
      }
      resolve(crypto.timingSafeEqual(expectedBuffer, derivedKey));
    });
  });
}

function encodeBase64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function decodeBase64Url(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (padded.length % 4)) % 4;
  return Buffer.from(`${padded}${'='.repeat(padLength)}`, 'base64').toString('utf8');
}

export function signAuthToken(user: StoredUser): string {
  const now = Math.floor(Date.now() / 1000);
  const header = encodeBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload: AuthTokenPayload = {
    sub: user.id,
    role: user.role,
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  };
  const encodedPayload = encodeBase64Url(JSON.stringify(payload));
  const data = `${header}.${encodedPayload}`;
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(data)
    .digest();
  return `${data}.${encodeBase64Url(signature)}`;
}

export async function verifyAuthToken(token: string): Promise<StoredUser | null> {
  if (!token || typeof token !== 'string') {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }
  const [header, encodedPayload, signature] = parts;
  if (!header || !encodedPayload || !signature) {
    return null;
  }

  const data = `${header}.${encodedPayload}`;
  const expectedSig = encodeBase64Url(
    crypto.createHmac('sha256', getSigningSecret()).update(data).digest(),
  );

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(decodeBase64Url(encodedPayload)) as AuthTokenPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!parsed.sub || typeof parsed.exp !== 'number' || parsed.exp < now) {
      return null;
    }
    const state = await loadState();
    const user = state.users.find((u) => u.id === parsed.sub);
    return user ?? null;
  } catch {
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const user = await verifyAuthToken(token);
  if (!user) {
    res.status(401).json({ error: 'Invalid or expired session token' });
    return;
  }
  req.authUser = user;
  next();
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required' });
    return;
  }
  next();
}
