import { Router, Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AuthError, userStore } from './store';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-pusoy-dos-secret-change-me';
const JWT_EXPIRES = '14d';

export interface AuthedRequest extends Request {
  userId?: string;
}

function sign(userId: string): string {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES });
}

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const parts = header.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') return null;
  return parts[1];
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { sub?: string };
    if (payload.sub) req.userId = payload.sub;
  } catch {}
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractToken(req);
  if (!token) return void res.status(401).json({ error: 'Not signed in.' });
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { sub?: string };
    if (!payload.sub) return void res.status(401).json({ error: 'Invalid token.' });
    req.userId = payload.sub;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

export const authRouter = Router();

authRouter.post('/register', async (req: Request, res: Response) => {
  const { username, password } = req.body ?? {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'username and password required.' });
  }
  try {
    const user = await userStore.register(username, password);
    const token = sign(user.id);
    res.json({ user, token });
  } catch (e) {
    if (e instanceof AuthError) return res.status(400).json({ error: e.message });
    console.error('register error:', e);
    res.status(500).json({ error: 'Unexpected error.' });
  }
});

authRouter.post('/login', async (req: Request, res: Response) => {
  const { username, password } = req.body ?? {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'username and password required.' });
  }
  try {
    const user = await userStore.verify(username, password);
    const token = sign(user.id);
    res.json({ user, token });
  } catch (e) {
    if (e instanceof AuthError) return res.status(401).json({ error: e.message });
    console.error('login error:', e);
    res.status(500).json({ error: 'Unexpected error.' });
  }
});

authRouter.get('/me', requireAuth, async (req: AuthedRequest, res: Response) => {
  try {
    const user = await userStore.get(req.userId!);
    if (!user) return res.status(401).json({ error: 'Session invalid.' });
    res.json({ user });
  } catch (e) {
    console.error('me error:', e);
    res.status(500).json({ error: 'Unexpected error.' });
  }
});
