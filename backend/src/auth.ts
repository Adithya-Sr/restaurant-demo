import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { Request, RequestHandler, Response } from 'express';
import type { Config } from './config.js';
import type { Db } from './db.js';
import { ApiError } from './errors.js';

export type Role = 'customer' | 'owner';

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

const COOKIE = 'session';
const SESSION_MS = 14 * 24 * 60 * 60 * 1000;
const KEY_LENGTH = 64;

function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await derive(password, salt)).toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt = '', hash = ''] = stored.split(':');
  const expected = Buffer.from(hash, 'hex');
  const actual = await derive(password, salt);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

function readToken(req: Request): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [name, value] = part.trim().split('=');
    if (name === COOKIE && value) return value;
  }
  return undefined;
}

const cookieOptions = (config: Config) =>
  ({ httpOnly: true, sameSite: 'lax', secure: config.cookieSecure, path: '/' }) as const;

export function startSession(db: Db, config: Config, res: Response, userId: number): void {
  const token = randomBytes(32).toString('hex');
  const now = config.now();
  db.run('DELETE FROM sessions WHERE expires_at <= ?', now);
  db.run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', hashToken(token), userId, now + SESSION_MS);
  res.cookie(COOKIE, token, { ...cookieOptions(config), maxAge: SESSION_MS });
}

export function endSession(db: Db, config: Config, req: Request, res: Response): void {
  const token = readToken(req);
  if (token) db.run('DELETE FROM sessions WHERE token_hash = ?', hashToken(token));
  res.clearCookie(COOKIE, cookieOptions(config));
}

/** Attaches the signed-in user, if any, to the request. */
export function loadUser(db: Db, config: Config): RequestHandler {
  return (req, _res, next) => {
    const token = readToken(req);
    if (token) {
      req.user = db.get<User>(
        `SELECT u.id, u.name, u.email, u.phone, u.role FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > ?`,
        hashToken(token),
        config.now(),
      );
    }
    next();
  };
}

export function requireRole(role: Role): RequestHandler {
  return (req, _res, next) => {
    const user = currentUser(req);
    if (user.role !== role) {
      throw new ApiError(403, 'FORBIDDEN', role === 'owner' ? 'This area is for restaurant owners.' : 'Please use a customer account for this.');
    }
    next();
  };
}

export function currentUser(req: Request): User {
  if (!req.user) throw new ApiError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
  return req.user;
}
