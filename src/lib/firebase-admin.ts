import fs from 'fs';
import path from 'path';
import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

function resolveFirebaseProjectId(): string | undefined {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    new URL('../../firebase-applet-config.json', import.meta.url),
    new URL('../firebase-applet-config.json', import.meta.url),
  ];

  for (const candidate of candidates) {
    try {
      const raw = fs.readFileSync(candidate, 'utf8');
      const parsed = JSON.parse(raw) as { projectId?: string };
      if (parsed.projectId) return parsed.projectId;
    } catch {
      // Try next candidate path
    }
  }
  return process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT;
}

function parseServiceAccountFromEnv(): ServiceAccount | undefined {
  const rawEnv = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (!rawEnv) return undefined;

  try {
    const jsonText = rawEnv.startsWith('{')
      ? rawEnv
      : Buffer.from(rawEnv, 'base64').toString('utf8');
    return JSON.parse(jsonText) as ServiceAccount;
  } catch (err) {
    console.warn('Invalid FIREBASE_SERVICE_ACCOUNT_JSON format:', err);
    return undefined;
  }
}

if (!getApps().length) {
  const projectId = resolveFirebaseProjectId();
  const serviceAccount = parseServiceAccountFromEnv();

  if (serviceAccount) {
    initializeApp({
      credential: cert(serviceAccount),
      projectId: projectId || serviceAccount.projectId,
    });
  } else {
    initializeApp(projectId ? { projectId } : undefined);
  }
}

export const adminAuth = getAuth();
