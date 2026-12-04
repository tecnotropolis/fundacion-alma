import 'dotenv/config';
import express from 'express';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { getDb, persistDb, sanitizeConfigForClient, createWelcomeSessionForUser } from './store.js';
import { CRISIS_LINES, PSYCHOLOGISTS, DEFAULT_AGENTS } from './agents/catalog.js';
import { processUserMessage, buildAnonymizedTriageSummary } from './agents/orchestrator.js';
import { testProviderConnection } from './providers/llmProvider.js';
import {
  hashPassword,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
  getAuthenticatedUser,
  sanitizeUser,
  validateRegistration
} from './auth.js';
import { syncDatabaseToDrive, getDriveStatus } from './driveSync.js';
import {
  DEFAULT_NOTIFICATION_PREFS,
  getUserNotificationPrefs,
  buildAdaptiveCheckIn
} from './notifications.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '1mb' }));

// Security headers & lightweight API diagnostics
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (req.path.startsWith('/api/')) {
    console.log(`[API] ${req.method} ${req.path}`);
  }
  next();
});

function requireUser(req, res) {
  const db = getDb();
  const user = getAuthenticatedUser(req, db);
  if (!user) {
    res.status(401).json({ error: 'Inicia sesión o regístrate para acceder a tu espacio confidencial.' });
    return null;
  }
  return { db, user };
}

function requireAdmin(req, res) {
  const db = getDb();
  const user = getAuthenticatedUser(req, db);
  if (!user || user.role !== 'admin') {
    res.status(403).json({ error: 'Acceso restringido.' });
    return null;
  }
  return { db, user };
}

// Health check
app.get('/api/health', (req, res) => {
  const db = getDb();
  res.json({
    ok: true,
    service: 'Fundación Alma — Motor Web Multiagente',
    provider: db.aiConfig.provider,
    registeredUsers: db.users.length,
    drive: getDriveStatus(),
    timestamp: new Date().toISOString()
  });
});

// --- AUTHENTICATION & USER REGISTRATION ---
app.get('/api/auth/me', (req, res) => {
  const db = getDb();
  const user = getAuthenticatedUser(req, db);
  res.json({ user: sanitizeUser(user) });
});

app.post('/api/auth/register', async (req, res) => {
  const db = getDb();
  const validation = validateRegistration(req.body || {});
  if (!validation.ok) {
    return res.status(400).json({ error: validation.error });
  }

  const exists = db.users.some((u) => u.email.toLowerCase() === validation.email);
  if (exists) {
    return res.status(409).json({
      error: 'Ya existe una cuenta registrada con este correo electrónico. Intenta iniciar sesión.'
    });
  }

  const { salt, hash } = hashPassword(validation.password);
  const now = new Date().toISOString();
  const newUser = {
    id: 'usr-' + crypto.randomUUID().slice(0, 10),
    name: validation.name,
    email: validation.email,
    role: 'user',
    passwordSalt: salt,
    passwordHash: hash,
    notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS },
    createdAt: now
  };

  db.users.unshift(newUser);

  // Create personalized welcome session for this user
  const welcomeSession = createWelcomeSessionForUser(newUser, db.agents);
  db.sessions.unshift(welcomeSession);

  // Create initial welcome check-in notification
  if (!Array.isArray(db.notifications)) db.notifications = [];
  db.notifications.unshift(
    buildAdaptiveCheckIn({ user: newUser, latestMood: null, latestSession: welcomeSession })
  );

  persistDb({ syncDrive: false });
  // Trigger immediate Google Drive sync so the new registration is backed up right away
  const driveResult = await syncDatabaseToDrive(db);

  setSessionCookie(res, newUser.id);
  res.status(201).json({
    user: sanitizeUser(newUser),
    driveSynced: driveResult.ok
  });
});

app.post('/api/auth/login', (req, res) => {
  const db = getDb();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'Ingresa tu correo electrónico y contraseña.' });
  }

  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    return res.status(401).json({ error: 'Correo electrónico o contraseña incorrectos.' });
  }

  // Ensure user has at least one chat session
  const hasSession = db.sessions.some((s) => s.userId === user.id);
  if (!hasSession) {
    db.sessions.unshift(createWelcomeSessionForUser(user, db.agents));
    persistDb();
  }

  setSessionCookie(res, user.id);
  res.json({ user: sanitizeUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

// Bootstrap payload for PWA initialization
app.get('/api/bootstrap', (req, res) => {
  const db = getDb();
  const user = getAuthenticatedUser(req, db);
  if (!Array.isArray(db.notifications)) db.notifications = [];

  const userSessions = user ? db.sessions.filter((s) => s.userId === user.id) : [];
  const userMoods = user ? db.moods.filter((m) => m.userId === user.id) : [];
  const userExercises = user ? db.exerciseCompletions.filter((e) => e.userId === user.id) : [];
  const userAppointments = user ? db.appointments.filter((a) => a.userId === user.id) : [];
  const userNotifications = user ? db.notifications.filter((n) => n.userId === user.id) : [];

  res.json({
    brand: {
      name: 'Fundación Alma',
      tagline: 'Acompañamiento psicológico profesional impulsado por IA y calidez humana'
    },
    user: sanitizeUser(user),
    notificationPrefs: user ? getUserNotificationPrefs(user) : { ...DEFAULT_NOTIFICATION_PREFS },
    notifications: userNotifications.slice(0, 20),
    agents: db.agents,
    psychologists: PSYCHOLOGISTS,
    crisisLines: CRISIS_LINES,
    aiStatus: sanitizeConfigForClient(db.aiConfig),
    driveStatus: getDriveStatus(),
    sessions: userSessions.map((s) => ({
      id: s.id,
      title: s.title,
      activeAgentId: s.activeAgentId,
      updatedAt: s.updatedAt,
      messageCount: s.messages.length,
      highestRisk: s.highestRisk
    })),
    activeSession: userSessions[0] || null,
    moods: userMoods,
    exerciseCompletions: userExercises,
    appointments: userAppointments
  });
});

// --- SESSIONS & MULTI-AGENT CHAT ---
app.get('/api/sessions', (req, res) => {
  const auth = requireUser(req, res);
  if (!auth) return;
  res.json(auth.db.sessions.filter((s) => s.userId === auth.user.id));
});

app.post('/api/sessions', (req, res) => {
  const auth = requireUser(req, res);
  if (!auth) return;
  const { db, user } = auth;

  const requestedAgentId = req.body?.agentId || 'triage';
  const agent =
    db.agents.find((a) => a.id === requestedAgentId && a.enabled) ||
    db.agents.find((a) => a.enabled) ||
    DEFAULT_AGENTS[0];

  const now = new Date().toISOString();
  const newSession = {
    id: 'ash-' + crypto.randomUUID().slice(0, 10),
    userId: user.id,
    title: req.body?.title || `Sesión con ${agent.name}`,
    createdAt: now,
    updatedAt: now,
    activeAgentId: agent.id,
    highestRisk: 'low',
    signals: [],
    messages: [
      {
        id: crypto.randomUUID(),
        sender: 'agent',
        agentId: agent.id,
        agentName: agent.name,
        agentRole: agent.role,
        text: agent.greeting,
        timestamp: now,
        uiActions: {
          showCrisisCard: agent.id === 'crisis',
          recommendedExercise: null,
          offerHumanReferral: false
        }
      }
    ]
  };

  db.sessions.unshift(newSession);
  persistDb();
  res.status(201).json(newSession);
});

app.get('/api/sessions/:id', (req, res) => {
  const auth = requireUser(req, res);
  if (!auth) return;
  const session = auth.db.sessions.find(
    (s) => s.id === req.params.id && s.userId === auth.user.id
  );
  if (!session) return res.status(404).json({ error: 'Sesión no encontrada' });
  res.json(session);
});

app.post('/api/sessions/:id/messages', async (req, res) => {
  const auth = requireUser(req, res);
  if (!auth) return;
  const { db, user } = auth;

  const session = db.sessions.find((s) => s.id === req.params.id && s.userId === user.id);
  if (!session) return res.status(404).json({ error: 'Sesión no encontrada' });

  const userText = String(req.body?.text || '').trim();
  if (!userText) {
    return res.status(400).json({ error: 'El mensaje no puede estar vacío.' });
  }

  const forcedAgentId = req.body?.forcedAgentId || null;
  const shareLatestMood = Boolean(req.body?.shareLatestMood);
  const latestMood = db.moods.find((m) => m.userId === user.id) || null;
  const notifPrefs = getUserNotificationPrefs(user);

  try {
    const result = await processUserMessage({
      session,
      userText,
      userName: user.name,
      forcedAgentId,
      shareLatestMood,
      latestMood,
      includeSpiritualReflections: notifPrefs.includeSpiritualReflections,
      agents: db.agents,
      aiConfig: db.aiConfig
    });

    const now = new Date().toISOString();
    const userMsg = {
      id: crypto.randomUUID(),
      sender: 'user',
      text: userText,
      timestamp: now
    };

    const agentMsg = {
      id: crypto.randomUUID(),
      sender: 'agent',
      agentId: result.agent.id,
      agentName: result.agent.name,
      agentRole: result.agent.role,
      text: result.replyText,
      timestamp: new Date().toISOString(),
      handoffFrom: result.handoffOccurred ? result.previousAgentId : null,
      usedProvider: result.usedProvider,
      fallbackUsed: result.fallbackUsed,
      uiActions: result.uiActions
    };

    session.messages.push(userMsg, agentMsg);
    session.activeAgentId = result.agent.id;
    session.updatedAt = agentMsg.timestamp;

    const userCount = session.messages.filter((m) => m.sender === 'user').length;
    if (userCount === 1) {
      session.title = userText.length > 38 ? userText.slice(0, 36).trim() + '…' : userText;
    }

    for (const sig of result.analysis.detectedSignals) {
      if (!session.signals.includes(sig)) session.signals.push(sig);
    }

    const riskOrder = { low: 0, moderate: 1, high: 2 };
    if (riskOrder[result.analysis.riskLevel] > riskOrder[session.highestRisk || 'low']) {
      session.highestRisk = result.analysis.riskLevel;
    }

    if (result.analysis.isCrisis) {
      db.crisisAlerts.unshift({
        id: 'alert-' + crypto.randomUUID().slice(0, 8),
        code: `ALM-SOS-${session.id.slice(-4).toUpperCase()}`,
        type: 'protocolo_crisis',
        severity: 'high',
        agentId: 'crisis',
        summary: 'Protocolo Faro activado automáticamente por señales de riesgo emocional severo en chat.',
        contactHint: 'Sesión activa · Líneas de ayuda mostradas',
        status: 'pendiente',
        createdAt: agentMsg.timestamp
      });
    }

    persistDb();

    res.json({
      session,
      userMessage: userMsg,
      agentMessage: agentMsg,
      handoffOccurred: result.handoffOccurred,
      activeAgent: result.agent,
      usedProvider: result.usedProvider,
      fallbackReason: result.fallbackReason || null
    });
  } catch (err) {
    console.error('[Fundación Alma] Chat processing error:', err);
    res.status(500).json({ error: 'Ocurrió un problema procesando tu mensaje. Intenta de nuevo.' });
  }
});

app.get('/api/sessions/:id/summary', (req, res) => {
  const auth = requireUser(req, res);
  if (!auth) return;
  const { db, user } = auth;
  const session =
    db.sessions.find((s) => s.id === req.params.id && s.userId === user.id) ||
    db.sessions.find((s) => s.userId === user.id);
  const latestMood = db.moods.find((m) => m.userId === user.id) || null;
  const summary = buildAnonymizedTriageSummary(session, latestMood);
  res.json(summary);
});

// --- MOOD & EMOTIONAL JOURNAL ---
app.get('/api/moods', (req, res) => {
  const auth = requireUser(req, res);
  if (!auth) return;
  res.json(auth.db.moods.filter((m) => m.userId === auth.user.id));
});

app.post('/api/moods', (req, res) => {
  const auth = requireUser(req, res);
  if (!auth) return;
  const { db, user } = auth;
  const { key, label, score, intensity, tags, note } = req.body || {};
  if (!key || !label) {
    return res.status(400).json({ error: 'Selecciona un estado de ánimo.' });
  }

  const entry = {
    id: 'mood-' + crypto.randomUUID().slice(0, 8),
    userId: user.id,
    key: String(key),
    label: String(label),
    score: Math.min(5, Math.max(1, Number(score || 3))),
    intensity: Math.min(5, Math.max(1, Number(intensity || 3))),
    tags: Array.isArray(tags) ? tags.slice(0, 6).map(String) : [],
    note: String(note || '').trim().slice(0, 800),
    createdAt: new Date().toISOString()
  };

  db.moods.unshift(entry);
  persistDb();
  res.status(201).json(entry);
});

// --- GUIDED EXERCISES COMPLETIONS ---
app.get('/api/exercises/completions', (req, res) => {
  const auth = requireUser(req, res);
  if (!auth) return;
  res.json(auth.db.exerciseCompletions.filter((e) => e.userId === auth.user.id));
});

app.post('/api/exercises/completions', (req, res) => {
  const auth = requireUser(req, res);
  if (!auth) return;
  const { db, user } = auth;
  const { exerciseId, title, durationMinutes, reflection, cbtData } = req.body || {};
  if (!exerciseId || !title) {
    return res.status(400).json({ error: 'Datos de ejercicio incompletos.' });
  }

  const record = {
    id: 'ex-' + crypto.randomUUID().slice(0, 8),
    userId: user.id,
    exerciseId: String(exerciseId),
    title: String(title),
    durationMinutes: Number(durationMinutes || 3),
    reflection: String(reflection || '').trim().slice(0, 500),
    cbtData: cbtData || null,
    createdAt: new Date().toISOString()
  };

  db.exerciseCompletions.unshift(record);
  persistDb();
  res.status(201).json(record);
});

// --- PSYCHOLOGISTS & APPOINTMENTS ---
app.get('/api/appointments', (req, res) => {
  const auth = requireUser(req, res);
  if (!auth) return;
  res.json(auth.db.appointments.filter((a) => a.userId === auth.user.id));
});

app.post('/api/appointments', (req, res) => {
  const auth = requireUser(req, res);
  if (!auth) return;
  const { db, user } = auth;

  const { psychologistId, modality, slot, alias, contact, shareSummary, sessionId, notes } = req.body || {};
  const psych = PSYCHOLOGISTS.find((p) => p.id === psychologistId);
  if (!psych) return res.status(404).json({ error: 'Especialista no encontrado.' });
  if (!slot || !modality) {
    return res.status(400).json({ error: 'Elige modalidad y horario disponible.' });
  }

  const session =
    db.sessions.find((s) => s.id === sessionId && s.userId === user.id) ||
    db.sessions.find((s) => s.userId === user.id);
  const latestMood = db.moods.find((m) => m.userId === user.id) || null;
  const triageSummary = shareSummary ? buildAnonymizedTriageSummary(session, latestMood) : null;

  const appointment = {
    id: 'apt-' + crypto.randomUUID().slice(0, 8),
    userId: user.id,
    code: 'ALM-CITA-' + Math.floor(1000 + Math.random() * 9000),
    psychologistId: psych.id,
    psychologistName: psych.name,
    psychologistTitle: psych.title,
    specialty: psych.specialty,
    modality: String(modality),
    slot: String(slot),
    alias: String(alias || user.name).trim().slice(0, 80),
    contact: String(contact || user.email).trim().slice(0, 100),
    notes: String(notes || '').trim().slice(0, 400),
    shareSummary: Boolean(shareSummary),
    triageSummary,
    status: 'confirmada',
    createdAt: new Date().toISOString()
  };

  db.appointments.unshift(appointment);

  db.crisisAlerts.unshift({
    id: 'alert-' + crypto.randomUUID().slice(0, 8),
    code: appointment.code,
    type: 'derivacion_voluntaria',
    severity: triageSummary?.riskLevel === 'high' ? 'high' : 'low',
    agentId: session?.activeAgentId || 'triage',
    summary: `Cita agendada con ${psych.name} (${modality} · ${slot}). ${
      shareSummary ? 'Incluye resumen anónimo de triaje IA.' : 'Sin resumen IA adjunto.'
    }`,
    contactHint: appointment.alias,
    status: 'pendiente',
    createdAt: appointment.createdAt
  });

  persistDb();
  res.status(201).json(appointment);
});

app.patch('/api/appointments/:id', (req, res) => {
  const auth = requireUser(req, res);
  if (!auth) return;
  const apt = auth.db.appointments.find(
    (a) => a.id === req.params.id && a.userId === auth.user.id
  );
  if (!apt) return res.status(404).json({ error: 'Cita no encontrada.' });
  if (req.body?.status) apt.status = String(req.body.status);
  persistDb();
  res.json(apt);
});

// --- IMMEDIATE CRISIS HUMAN ESCALATION (always available, even before login) ---
app.post('/api/crisis/escalate', (req, res) => {
  const db = getDb();
  const { phoneOrContact, note } = req.body || {};
  const alert = {
    id: 'alert-' + crypto.randomUUID().slice(0, 8),
    code: 'ALM-URG-' + Math.floor(100 + Math.random() * 900),
    type: 'escalacion_inmediata',
    severity: 'high',
    agentId: 'crisis',
    summary:
      String(note || '').trim().slice(0, 260) ||
      'Solicitud urgente de contacto inmediato con psicólogo de guardia de Fundación Alma.',
    contactHint: String(phoneOrContact || 'Contacto prioritario en app').trim().slice(0, 100),
    status: 'pendiente',
    createdAt: new Date().toISOString()
  };

  db.crisisAlerts.unshift(alert);
  persistDb();
  res.status(201).json({
    ok: true,
    alert,
    message:
      'Tu solicitud prioritaria fue enviada al equipo de guardia de Fundación Alma. Si estás en peligro inmediato, llama ahora a tu línea local de emergencias.'
  });
});

// --- ADAPTIVE CHECK-IN NOTIFICATIONS ---
app.get('/api/notifications', (req, res) => {
  const auth = requireUser(req, res);
  if (!auth) return;
  const { db, user } = auth;
  if (!Array.isArray(db.notifications)) db.notifications = [];
  res.json({
    prefs: getUserNotificationPrefs(user),
    notifications: db.notifications.filter((n) => n.userId === user.id).slice(0, 20)
  });
});

app.put('/api/notifications/preferences', (req, res) => {
  const auth = requireUser(req, res);
  if (!auth) return;
  const { db, user } = auth;
  const current = getUserNotificationPrefs(user);
  const incoming = req.body || {};

  user.notificationPrefs = {
    enabled: typeof incoming.enabled === 'boolean' ? incoming.enabled : current.enabled,
    frequency: ['inteligente', 'cada_6h', 'diaria', 'cada_24h'].includes(incoming.frequency)
      ? incoming.frequency
      : current.frequency,
    preferredTime:
      typeof incoming.preferredTime === 'string' && /^\d{2}:\d{2}$/.test(incoming.preferredTime)
        ? incoming.preferredTime
        : current.preferredTime,
    includeSpiritualReflections:
      typeof incoming.includeSpiritualReflections === 'boolean'
        ? incoming.includeSpiritualReflections
        : current.includeSpiritualReflections
  };

  persistDb();
  res.json({ ok: true, prefs: user.notificationPrefs });
});

app.post('/api/notifications/trigger-checkin', (req, res) => {
  const auth = requireUser(req, res);
  if (!auth) return;
  const { db, user } = auth;
  if (!Array.isArray(db.notifications)) db.notifications = [];

  const latestMood = db.moods.find((m) => m.userId === user.id) || null;
  const latestSession = db.sessions.find((s) => s.userId === user.id) || null;
  const notif = buildAdaptiveCheckIn({ user, latestMood, latestSession });

  db.notifications.unshift(notif);
  persistDb();
  res.status(201).json(notif);
});

app.post('/api/notifications/:id/read', (req, res) => {
  const auth = requireUser(req, res);
  if (!auth) return;
  const { db, user } = auth;
  if (!Array.isArray(db.notifications)) db.notifications = [];
  const notif = db.notifications.find((n) => n.id === req.params.id && n.userId === user.id);
  if (!notif) return res.status(404).json({ error: 'Notificación no encontrada.' });
  notif.read = true;
  persistDb();
  res.json(notif);
});

// --- ADMIN PANEL FOR FUNDACIÓN ALMA (Strictly Admin Role Only) ---
app.get('/api/admin/overview', (req, res) => {
  const auth = requireAdmin(req, res);
  if (!auth) return;
  const { db, user } = auth;
  const base = db.metricsBaseline;
  const regularUsers = db.users.filter((u) => u.role !== 'admin');

  const liveUserMsgs = db.sessions.reduce(
    (sum, s) => sum + s.messages.filter((m) => m.sender === 'user').length,
    0
  );
  const liveAgentCounts = { triage: 0, empathy: 0, anxiety: 0, cbt: 0, crisis: 0 };
  for (const s of db.sessions) {
    for (const m of s.messages) {
      if (m.sender === 'agent' && m.agentId && liveAgentCounts[m.agentId] !== undefined) {
        liveAgentCounts[m.agentId] += 1;
      }
    }
  }

  const combinedAgentCounts = {};
  for (const key of Object.keys(liveAgentCounts)) {
    combinedAgentCounts[key] = (base.historicalAgentCounts[key] || 0) + liveAgentCounts[key];
  }

  const avgMood = db.moods.length
    ? Number((db.moods.reduce((sum, m) => sum + m.score, 0) / db.moods.length).toFixed(1))
    : 3.4;

  res.json({
    adminAccount: sanitizeUser(user),
    kpis: {
      registeredUsers: regularUsers.length,
      totalSessions: base.historicalSessions + db.sessions.length,
      totalInteractions: base.historicalMessages + liveUserMsgs,
      completedExercises: 318 + db.exerciseCompletions.length,
      humanReferrals: 47 + db.appointments.length,
      activeCrisisAlerts: db.crisisAlerts.filter((a) => a.status !== 'resuelto').length,
      averageMoodScore: avgMood
    },
    registeredUsersList: regularUsers.slice(0, 25).map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      createdAt: u.createdAt,
      sessionsCount: db.sessions.filter((s) => s.userId === u.id).length
    })),
    driveStatus: getDriveStatus(),
    agentDistribution: db.agents.map((a) => ({
      id: a.id,
      name: a.name,
      role: a.role,
      color: a.badgeColor,
      count: combinedAgentCounts[a.id] || 0,
      enabled: a.enabled
    })),
    alerts: db.crisisAlerts.slice(0, 25),
    aiConfig: sanitizeConfigForClient(db.aiConfig),
    agents: db.agents
  });
});

app.put('/api/admin/credentials', async (req, res) => {
  const auth = requireAdmin(req, res);
  if (!auth) return;
  const { db, user } = auth;
  const { name, email, newPassword } = req.body || {};

  if (typeof name === 'string' && name.trim().length >= 2) {
    user.name = name.trim().slice(0, 80);
  }
  if (typeof email === 'string' && email.trim()) {
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Correo electrónico de administrador inválido.' });
    }
    const taken = db.users.some((u) => u.id !== user.id && u.email.toLowerCase() === cleanEmail);
    if (taken) {
      return res.status(409).json({ error: 'Ese correo ya está en uso por otra cuenta.' });
    }
    user.email = cleanEmail;
  }
  if (typeof newPassword === 'string' && newPassword.length > 0) {
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 8 caracteres.' });
    }
    const { salt, hash } = hashPassword(newPassword);
    user.passwordSalt = salt;
    user.passwordHash = hash;
  }

  persistDb({ syncDrive: false });
  await syncDatabaseToDrive(db);
  res.json({ ok: true, adminAccount: sanitizeUser(user) });
});

app.post('/api/admin/drive-sync', async (req, res) => {
  const auth = requireAdmin(req, res);
  if (!auth) return;
  const { db } = auth;
  persistDb({ syncDrive: false });
  const result = await syncDatabaseToDrive(db);
  res.json(result);
});

app.patch('/api/admin/alerts/:id', (req, res) => {
  const auth = requireAdmin(req, res);
  if (!auth) return;
  const { db } = auth;
  const alert = db.crisisAlerts.find((a) => a.id === req.params.id);
  if (!alert) return res.status(404).json({ error: 'Alerta no encontrada.' });
  const allowed = ['pendiente', 'en_atencion', 'resuelto'];
  if (!allowed.includes(req.body?.status)) {
    return res.status(400).json({ error: 'Estado inválido.' });
  }
  alert.status = req.body.status;
  persistDb();
  res.json(alert);
});

app.get('/api/admin/config', (req, res) => {
  const auth = requireAdmin(req, res);
  if (!auth) return;
  const { db } = auth;
  res.json({
    aiConfig: sanitizeConfigForClient(db.aiConfig),
    agents: db.agents
  });
});

app.put('/api/admin/config', (req, res) => {
  const auth = requireAdmin(req, res);
  if (!auth) return;
  const { db } = auth;
  const { provider, geminiModel, openaiModel, temperature, geminiApiKey, openaiApiKey, agents } = req.body || {};

  if (['demo', 'gemini', 'openai'].includes(provider)) {
    db.aiConfig.provider = provider;
  }
  if (typeof geminiModel === 'string' && geminiModel.trim()) {
    db.aiConfig.geminiModel = geminiModel.trim();
  }
  if (typeof openaiModel === 'string' && openaiModel.trim()) {
    db.aiConfig.openaiModel = openaiModel.trim();
  }
  if (temperature !== undefined) {
    const t = Number(temperature);
    if (!Number.isNaN(t) && t >= 0 && t <= 1.2) {
      db.aiConfig.temperature = t;
    }
  }
  if (typeof geminiApiKey === 'string' && geminiApiKey.trim()) {
    db.aiConfig.geminiApiKey = geminiApiKey.trim();
  }
  if (typeof openaiApiKey === 'string' && openaiApiKey.trim()) {
    db.aiConfig.openaiApiKey = openaiApiKey.trim();
  }

  if (Array.isArray(agents)) {
    for (const incoming of agents) {
      const target = db.agents.find((a) => a.id === incoming.id);
      if (!target) continue;
      if (target.id !== 'crisis' && typeof incoming.enabled === 'boolean') {
        target.enabled = incoming.enabled;
      }
      if (typeof incoming.systemPrompt === 'string' && incoming.systemPrompt.trim()) {
        target.systemPrompt = incoming.systemPrompt.trim();
      }
      if (typeof incoming.greeting === 'string' && incoming.greeting.trim()) {
        target.greeting = incoming.greeting.trim();
      }
    }
  }

  persistDb();
  res.json({
    ok: true,
    aiConfig: sanitizeConfigForClient(db.aiConfig),
    agents: db.agents
  });
});

app.post('/api/admin/test-provider', async (req, res) => {
  const auth = requireAdmin(req, res);
  if (!auth) return;
  const { db } = auth;
  const testConfig = {
    ...db.aiConfig,
    ...(req.body?.provider ? { provider: req.body.provider } : {}),
    ...(req.body?.geminiModel ? { geminiModel: req.body.geminiModel } : {}),
    ...(req.body?.openaiModel ? { openaiModel: req.body.openaiModel } : {}),
    ...(req.body?.geminiApiKey ? { geminiApiKey: req.body.geminiApiKey } : {}),
    ...(req.body?.openaiApiKey ? { openaiApiKey: req.body.openaiApiKey } : {})
  };
  const result = await testProviderConnection(testConfig);
  res.json(result);
});

// Serve static PWA frontend
app.use(express.static(PUBLIC_DIR));

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[Fundación Alma] Servidor PWA, Registro de Usuarios y Sync Google Drive activo en http://localhost:${PORT}`);
});
