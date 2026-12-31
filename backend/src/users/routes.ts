import { Router, Response } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { requireAuth, AuthedRequest } from '../auth/routes';
import { userStore } from '../auth/store';
import { getUserCpuProfilesComplete, upsertCpuProfile } from './store';

export const UPLOADS_DIR = process.env.UPLOADS_DIR || '/data/uploads';

const CPU_DEFAULT_NAMES = [
  { name: 'Ichika' }, { name: 'Saki' },    { name: 'Honami' },  { name: 'Shiho' },
  { name: 'Minori' }, { name: 'Haruka' },  { name: 'Airi' },    { name: 'Shizuku' },
  { name: 'Kohane' }, { name: 'An' },      { name: 'Akito' },   { name: 'Toya' },
  { name: 'Tsukasa' },{ name: 'Emu' },     { name: 'Nene' },    { name: 'Rui' },
];

/* -------- multer common storage -------- */

function ensureUserDir(userId: string): string {
  const dir = path.join(UPLOADS_DIR, userId);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function safeExtFor(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  return ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext) ? ext : '.png';
}

const cpuStorage = multer.diskStorage({
  destination: (req: any, _file, cb) => {
    const userId = req.userId;
    if (!userId) return cb(new Error('no user'), '');
    cb(null, ensureUserDir(userId));
  },
  filename: (req: any, file, cb) => {
    const slot = req.params?.slot ?? 'x';
    cb(null, `cpu_${slot}${safeExtFor(file.originalname)}`);
  },
});

const playerStorage = multer.diskStorage({
  destination: (req: any, _file, cb) => {
    const userId = req.userId;
    if (!userId) return cb(new Error('no user'), '');
    cb(null, ensureUserDir(userId));
  },
  filename: (_req, file, cb) => {
    cb(null, `player${safeExtFor(file.originalname)}`);
  },
});

const imageFilter = (_req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  if (/^image\/(png|jpeg|jpg|webp|gif)$/.test(file.mimetype)) cb(null, true);
  else cb(new Error('Only PNG/JPEG/WebP/GIF images allowed.'));
};

const cpuUpload = multer({
  storage: cpuStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: imageFilter,
});

const playerUpload = multer({
  storage: playerStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: imageFilter,
});

export const usersRouter = Router();

/* -------- CPU profiles -------- */

usersRouter.get('/me/cpus', requireAuth, async (req: AuthedRequest, res: Response) => {
  const list = await getUserCpuProfilesComplete(req.userId!, CPU_DEFAULT_NAMES);
  res.json({
    cpus: list.map(c => ({
      slot: c.slot,
      name: c.name,
      avatarUrl: c.avatarPath ? toUploadUrl(req.userId!, c.avatarPath) : null,
    })),
  });
});

usersRouter.put(
  '/me/cpus/:slot',
  requireAuth,
  (req: any, res, next) => cpuUpload.single('avatar')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    next();
  }),
  async (req: AuthedRequest, res: Response) => {
    const slot = Number(req.params.slot);
    if (!Number.isFinite(slot) || slot < 1 || slot > 16) {
      return res.status(400).json({ error: 'slot must be 1..16' });
    }
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 20) : undefined;
    const removeAvatar = body.removeAvatar === 'true' || body.removeAvatar === true;

    const file = (req as any).file as Express.Multer.File | undefined;
    let avatarPath: string | null | undefined = undefined;
    if (file) {
      avatarPath = path.basename(file.filename);
    } else if (removeAvatar) {
      avatarPath = null;
      removeExistingAvatar(req.userId!, `cpu_${slot}`);
    }

    const patch: { name?: string | null; avatarPath?: string | null } = {};
    if (name !== undefined) patch.name = name.length > 0 ? name : null;
    if (avatarPath !== undefined) patch.avatarPath = avatarPath;

    const updated = await upsertCpuProfile(req.userId!, slot, patch);
    res.json({
      cpu: {
        slot: updated.slot,
        name: updated.name,
        avatarUrl: updated.avatarPath ? toUploadUrl(req.userId!, updated.avatarPath) : null,
      },
    });
  },
);

/* -------- Player (user's own) avatar -------- */

usersRouter.put(
  '/me/avatar',
  requireAuth,
  (req: any, res, next) => playerUpload.single('avatar')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    next();
  }),
  async (req: AuthedRequest, res: Response) => {
    const body = req.body ?? {};
    const removeAvatar = body.removeAvatar === 'true' || body.removeAvatar === true;
    const file = (req as any).file as Express.Multer.File | undefined;

    let newPath: string | null = null;
    if (file) {
      newPath = path.basename(file.filename);
    } else if (removeAvatar) {
      newPath = null;
      removeExistingAvatar(req.userId!, 'player');
    } else {
      // No file + no remove flag = no-op.
      const current = await userStore.get(req.userId!);
      if (!current) return res.status(401).json({ error: 'Session invalid.' });
      return res.json({ user: current });
    }

    const updated = await userStore.setAvatarPath(req.userId!, newPath);
    if (!updated) return res.status(401).json({ error: 'Session invalid.' });
    res.json({ user: updated });
  },
);

/* -------- helpers -------- */

function toUploadUrl(userId: string, avatarPath: string): string {
  return `/api/uploads/${userId}/${avatarPath}`;
}

function removeExistingAvatar(userId: string, prefix: string): void {
  try {
    const userDir = path.join(UPLOADS_DIR, userId);
    const existing = fs.readdirSync(userDir).find(f => f.startsWith(`${prefix}.`));
    if (existing) fs.unlinkSync(path.join(userDir, existing));
  } catch { /* ignore */ }
}
