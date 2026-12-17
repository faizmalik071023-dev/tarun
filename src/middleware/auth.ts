import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { administrators, users } from '../db/schema.ts';

export interface AuthUserContext {
  uid: string;
  email: string;
  displayName: string | null;
  dbUserId: number;
  adminRole?: string;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  authContext?: AuthUserContext;
}

async function upsertDbUser(uid: string, email: string, displayName?: string | null) {
  const normalizedEmail = email.trim().toLowerCase();
  const rows = await db
    .insert(users)
    .values({
      uid,
      email: normalizedEmail,
      displayName: displayName || null,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email: normalizedEmail,
        displayName: displayName || null,
      },
    })
    .returning();
  return rows[0];
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication token is missing.' });
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email;
    if (!email) {
      return res.status(401).json({ error: 'Authenticated account must have an email address.' });
    }

    const dbUser = await upsertDbUser(decoded.uid, email, decoded.name || null);
    req.user = decoded;
    req.authContext = {
      uid: decoded.uid,
      email: dbUser.email,
      displayName: dbUser.displayName,
      dbUserId: dbUser.id,
    };
    return next();
  } catch (error) {
    console.error('Firebase token verification failed:', error);
    return res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.authContext) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  try {
    const email = req.authContext.email.toLowerCase();
    const existingAdmin = await db
      .select()
      .from(administrators)
      .where(eq(administrators.email, email))
      .limit(1);

    if (existingAdmin.length > 0) {
      const adminRow = existingAdmin[0];
      if (!adminRow.isActive) {
        return res.status(403).json({ error: 'Administrator account is inactive.' });
      }
      if (!adminRow.userId) {
        await db
          .update(administrators)
          .set({ userId: req.authContext.dbUserId })
          .where(eq(administrators.id, adminRow.id));
      }
      req.authContext.adminRole = adminRow.role;
      return next();
    }

    // Check if there are zero administrators in the database; if so, bootstrap first authenticated user
    const anyAdmin = await db.select({ id: administrators.id }).from(administrators).limit(1);
    const bootstrapEnvEmails = (process.env.ADMIN_BOOTSTRAP_EMAILS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    if (anyAdmin.length === 0 || bootstrapEnvEmails.includes(email)) {
      const created = await db
        .insert(administrators)
        .values({
          userId: req.authContext.dbUserId,
          email,
          role: 'super_admin',
          isActive: true,
        })
        .onConflictDoUpdate({
          target: administrators.email,
          set: { userId: req.authContext.dbUserId, isActive: true },
        })
        .returning();

      req.authContext.adminRole = created[0].role;
      return next();
    }

    return res.status(403).json({
      error: 'Access denied. Your account does not have administrator privileges.',
    });
  } catch (error) {
    console.error('Admin authorization check failed:', error);
    return res.status(500).json({ error: 'Unable to verify administrator permissions.' });
  }
};
