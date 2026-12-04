import { localEngine } from './localEngine.js';

/**
 * Dual-mode API client for Fundación Alma:
 * - Uses live Node.js backend (/api/*) whenever hosted on Express/Render/Railway.
 * - Seamlessly falls back to localEngine on static HTTPS hosting (GitHub Pages / offline PWA)
 *   so every feature works smoothly on Web, Android, and iPhone.
 */

let forceLocalMode = false;

async function request(url, options = {}, localFallback = null) {
  if (forceLocalMode && localFallback) {
    return localFallback();
  }

  try {
    const headers = { ...(options.headers || {}) };
    if (options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(url, {
      credentials: 'same-origin',
      ...options,
      headers
    });

    const contentType = res.headers.get('content-type') || '';
    // On static hosts (like GitHub Pages), /api/* returns 404/405 HTML instead of JSON
    if ((res.status === 404 || res.status === 405) && !contentType.includes('application/json') && localFallback) {
      forceLocalMode = true;
      return localFallback();
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Error HTTP ${res.status}`);
    }
    return data;
  } catch (err) {
    if (localFallback && (err.name === 'TypeError' || forceLocalMode)) {
      forceLocalMode = true;
      return localFallback();
    }
    throw err;
  }
}

export const api = {
  bootstrap: () => request('./api/bootstrap', {}, () => localEngine.bootstrap()),

  // Auth & User Registration
  register: (payload) =>
    request('./api/auth/register', { method: 'POST', body: JSON.stringify(payload) }, () =>
      localEngine.register(payload)
    ),
  login: (payload) =>
    request('./api/auth/login', { method: 'POST', body: JSON.stringify(payload) }, () =>
      localEngine.login(payload)
    ),
  logout: () => request('./api/auth/logout', { method: 'POST' }, () => localEngine.logout()),

  // Chat & Multi-Agent Sessions
  createSession: (payload = {}) =>
    request('./api/sessions', { method: 'POST', body: JSON.stringify(payload) }, () =>
      localEngine.createSession(payload)
    ),
  getSession: (id) =>
    request(`./api/sessions/${encodeURIComponent(id)}`, {}, () => localEngine.getSession(id)),
  sendMessage: (sessionId, payload) =>
    request(
      `./api/sessions/${encodeURIComponent(sessionId)}/messages`,
      { method: 'POST', body: JSON.stringify(payload) },
      () => localEngine.sendMessage(sessionId, payload)
    ),
  getSessionSummary: (sessionId) =>
    request(`./api/sessions/${encodeURIComponent(sessionId)}/summary`, {}, () =>
      localEngine.getSessionSummary(sessionId)
    ),

  // Moods
  createMood: (payload) =>
    request('./api/moods', { method: 'POST', body: JSON.stringify(payload) }, () =>
      localEngine.createMood(payload)
    ),

  // Guided Exercises
  logExercise: (payload) =>
    request(
      './api/exercises/completions',
      { method: 'POST', body: JSON.stringify(payload) },
      () => localEngine.logExercise(payload)
    ),

  // Human Psychologists & Appointments
  createAppointment: (payload) =>
    request('./api/appointments', { method: 'POST', body: JSON.stringify(payload) }, () =>
      localEngine.createAppointment(payload)
    ),
  updateAppointment: (id, payload) =>
    request(
      `./api/appointments/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      () => localEngine.updateAppointment(id, payload)
    ),

  // Crisis Escalation
  escalateCrisis: (payload) =>
    request('./api/crisis/escalate', { method: 'POST', body: JSON.stringify(payload) }, () =>
      localEngine.escalateCrisis(payload)
    ),

  // Adaptive Check-in Notifications
  getNotifications: () =>
    request('./api/notifications', {}, async () => {
      const b = await localEngine.bootstrap();
      return { prefs: b.notificationPrefs, notifications: b.notifications };
    }),
  saveNotificationPrefs: (payload) =>
    request(
      './api/notifications/preferences',
      { method: 'PUT', body: JSON.stringify(payload) },
      () => localEngine.saveNotificationPrefs(payload)
    ),
  triggerCheckIn: () =>
    request('./api/notifications/trigger-checkin', { method: 'POST' }, () =>
      localEngine.triggerCheckIn()
    ),
  markNotificationRead: (id) =>
    request(`./api/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' }, () =>
      localEngine.markNotificationRead(id)
    ),

  // Admin Panel & Google Drive Sync
  getAdminOverview: () =>
    request('./api/admin/overview', {}, () => localEngine.getAdminOverview()),
  updateAdminCredentials: (payload) =>
    request('./api/admin/credentials', { method: 'PUT', body: JSON.stringify(payload) }, () =>
      localEngine.updateAdminCredentials(payload)
    ),
  syncDriveNow: () =>
    request('./api/admin/drive-sync', { method: 'POST' }, () => localEngine.syncDriveNow()),
  updateAlertStatus: (id, status) =>
    request(
      `./api/admin/alerts/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      () => localEngine.updateAlertStatus(id, status)
    ),
  saveAdminConfig: (payload) =>
    request('./api/admin/config', { method: 'PUT', body: JSON.stringify(payload) }, () =>
      localEngine.saveAdminConfig(payload)
    ),
  testProvider: (payload) =>
    request('./api/admin/test-provider', { method: 'POST', body: JSON.stringify(payload) }, () =>
      localEngine.testProvider(payload)
    )
};
