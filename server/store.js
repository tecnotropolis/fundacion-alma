import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { DEFAULT_AGENTS } from './agents/catalog.js';
import { scheduleDriveSync, writeUsersCsv } from './driveSync.js';
import { hashPassword } from './auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, 'data', 'db.json');

export const DEFAULT_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@fundacionalma.org').toLowerCase();
const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'AlmaAdmin2026!';

function ensureDefaultAdminAccount(db) {
  if (!Array.isArray(db.users)) db.users = [];
  const hasAdmin = db.users.some((u) => u.role === 'admin');
  if (hasAdmin) return false;

  const { salt, hash } = hashPassword(DEFAULT_ADMIN_PASSWORD);
  const now = new Date().toISOString();
  const adminUser = {
    id: 'usr-admin-alma',
    name: 'Dirección Fundación Alma',
    email: DEFAULT_ADMIN_EMAIL,
    role: 'admin',
    passwordSalt: salt,
    passwordHash: hash,
    notificationPrefs: {
      enabled: true,
      frequency: 'inteligente',
      preferredTime: '09:00',
      includeSpiritualReflections: true
    },
    createdAt: now
  };
  db.users.push(adminUser);
  return true;
}

function daysAgoIso(days, hour = 10) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 15, 0, 0);
  return d.toISOString();
}

export function createWelcomeSessionForUser(user, agents = DEFAULT_AGENTS) {
  const triageAgent = agents.find((a) => a.id === 'triage') || agents[0];
  const firstName = (user?.name || '').trim().split(/\s+/)[0];
  const greeting = firstName
    ? `Hola ${firstName}, soy la Dra. Sofía, de Fundación Alma. Qué bueno que te regalaste este espacio.\n\nToma asiento y respira con calma; todo lo que hablemos aquí es confidencial y sin juicios. Cuéntame con tus propias palabras: ¿qué te trae hoy a consulta o cómo te has estado sintiendo últimamente?`
    : `Hola, soy la Dra. Sofía, de Fundación Alma. Este es tu espacio privado y sin juicios. Cuéntame con calma: ¿cómo te has estado sintiendo y qué te gustaría conversar hoy?`;

  const now = new Date().toISOString();
  return {
    id: 'alm-' + crypto.randomUUID().slice(0, 10),
    userId: user ? user.id : null,
    title: 'Mi consulta',
    createdAt: now,
    updatedAt: now,
    activeAgentId: triageAgent.id,
    highestRisk: 'low',
    signals: [],
    messages: [
      {
        id: crypto.randomUUID(),
        sender: 'agent',
        agentId: triageAgent.id,
        agentName: 'Dra. Sofía',
        agentRole: 'Psicóloga IA · Fundación Alma',
        text: greeting,
        timestamp: now,
        uiActions: {
          showCrisisCard: false,
          recommendedExercise: null,
          offerHumanReferral: false
        }
      }
    ]
  };
}

function createInitialDb() {
  return {
    aiConfig: {
      provider: process.env.AI_PROVIDER || 'demo',
      geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      temperature: Number(process.env.AI_TEMPERATURE || 0.55),
      geminiApiKey: '',
      openaiApiKey: ''
    },
    agents: structuredClone(DEFAULT_AGENTS),
    users: [],
    sessions: [],
    moods: [],
    exerciseCompletions: [],
    appointments: [],
    notifications: [],
    crisisAlerts: [
      {
        id: 'alert-seed-1',
        code: 'ALM-TRI-104',
        type: 'derivacion_voluntaria',
        severity: 'moderate',
        agentId: 'anxiety',
        summary: 'Solicitud anónima de primera entrevista clínica por estrés laboral sostenido.',
        contactHint: 'Canal seguro dentro de la app',
        status: 'en_atencion',
        createdAt: daysAgoIso(1, 14)
      }
    ],
    metricsBaseline: {
      historicalSessions: 142,
      historicalMessages: 864,
      historicalAgentCounts: {
        triage: 142,
        empathy: 248,
        anxiety: 289,
        cbt: 161,
        crisis: 24
      }
    }
  };
}

let dbCache = null;

function ensureLoaded() {
  if (dbCache) return dbCache;
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      dbCache = {
        ...createInitialDb(),
        ...parsed,
        users: Array.isArray(parsed.users) ? parsed.users : []
      };
      if (ensureDefaultAdminAccount(dbCache)) {
        persistDb({ syncDrive: false });
      }
      return dbCache;
    } catch (err) {
      console.warn('[Fundación Alma] Rebuilding corrupted db.json:', err.message);
    }
  }
  dbCache = createInitialDb();
  ensureDefaultAdminAccount(dbCache);
  persistDb({ syncDrive: false });
  return dbCache;
}

export function getDb() {
  return ensureLoaded();
}

export function persistDb({ syncDrive = true } = {}) {
  const db = ensureLoaded();
  const tmpPath = DB_PATH + '.tmp';
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
  writeUsersCsv(db);
  if (syncDrive) {
    scheduleDriveSync(db);
  }
}

export function sanitizeConfigForClient(aiConfig) {
  return {
    provider: aiConfig.provider || 'demo',
    geminiModel: aiConfig.geminiModel || 'gemini-2.5-flash',
    openaiModel: aiConfig.openaiModel || 'gpt-4o-mini',
    temperature: aiConfig.temperature ?? 0.55,
    hasGeminiKey: Boolean(aiConfig.geminiApiKey || process.env.GEMINI_API_KEY),
    hasOpenaiKey: Boolean(aiConfig.openaiApiKey || process.env.OPENAI_API_KEY)
  };
}
