import { Router } from 'express';
import { currentUser, endSession, hashPassword, startSession, verifyPassword, type User } from '../auth.js';
import type { Config } from '../config.js';
import type { Db } from '../db.js';
import { ApiError } from '../errors.js';
import { loginBody, registerBody } from '../validation.js';

export function authRoutes(db: Db, config: Config): Router {
  const router = Router();
  const userById = (id: number) => db.get<User>('SELECT id, name, email, phone, role FROM users WHERE id = ?', id);
  // Compared against when the email is unknown, so response time doesn't reveal which emails exist.
  const decoyHash = hashPassword('decoy');

  router.post('/register', async (req, res) => {
    const body = registerBody.parse(req.body);
    const emailTaken = () => new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists.', { email: 'This email is already registered' });
    const exists = () => db.get('SELECT 1 FROM users WHERE email = ?', body.email);
    if (exists()) throw emailTaken();
    const passwordHash = await hashPassword(body.password);
    if (exists()) throw emailTaken(); // registered by another request while hashing
    const { id } = db.run(
      `INSERT INTO users (name, email, phone, password_hash, role, created_at) VALUES (?, ?, ?, ?, 'customer', ?)`,
      body.name, body.email, body.phone, passwordHash, config.now(),
    );
    startSession(db, config, res, id);
    res.status(201).json({ user: userById(id) });
  });

  router.post('/login', async (req, res) => {
    const body = loginBody.parse(req.body);
    const row = db.get<{ id: number; password_hash: string }>('SELECT id, password_hash FROM users WHERE email = ?', body.email);
    const valid = await verifyPassword(body.password, row?.password_hash ?? (await decoyHash));
    if (!row || !valid) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
    startSession(db, config, res, row.id);
    res.json({ user: userById(row.id) });
  });

  router.post('/logout', (req, res) => {
    endSession(db, config, req, res);
    res.status(204).end();
  });

  router.get('/me', (req, res) => {
    res.json({ user: currentUser(req) });
  });

  return router;
}
