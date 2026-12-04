/**
 * API client for Fundación Alma multi-agent web engine, user auth, notifications & Drive sync.
 */

async function request(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Error HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  bootstrap: () => request('/api/bootstrap'),

  // Auth & User Registration
  register: (payload) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),

  // Chat & Multi-Agent Sessions
  createSession: (payload = {}) =>
    request('/api/sessions', { method: 'POST', body: JSON.stringify(payload) }),
  getSession: (id) => request(`/api/sessions/${encodeURIComponent(id)}`),
  sendMessage: (sessionId, payload) =>
    request(`/api/sessions/${encodeURIComponent(sessionId)}/messages`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getSessionSummary: (sessionId) =>
    request(`/api/sessions/${encodeURIComponent(sessionId)}/summary`),

  // Moods
  createMood: (payload) =>
    request('/api/moods', { method: 'POST', body: JSON.stringify(payload) }),

  // Guided Exercises
  logExercise: (payload) =>
    request('/api/exercises/completions', { method: 'POST', body: JSON.stringify(payload) }),

  // Human Psychologists & Appointments
  createAppointment: (payload) =>
    request('/api/appointments', { method: 'POST', body: JSON.stringify(payload) }),
  updateAppointment: (id, payload) =>
    request(`/api/appointments/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),

  // Crisis Escalation
  escalateCrisis: (payload) =>
    request('/api/crisis/escalate', { method: 'POST', body: JSON.stringify(payload) }),

  // Adaptive Check-in Notifications
  getNotifications: () => request('/api/notifications'),
  saveNotificationPrefs: (payload) =>
    request('/api/notifications/preferences', { method: 'PUT', body: JSON.stringify(payload) }),
  triggerCheckIn: () => request('/api/notifications/trigger-checkin', { method: 'POST' }),
  markNotificationRead: (id) =>
    request(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' }),

  // Admin Panel & Google Drive Sync
  getAdminOverview: () => request('/api/admin/overview'),
  updateAdminCredentials: (payload) =>
    request('/api/admin/credentials', { method: 'PUT', body: JSON.stringify(payload) }),
  syncDriveNow: () => request('/api/admin/drive-sync', { method: 'POST' }),
  updateAlertStatus: (id, status) =>
    request(`/api/admin/alerts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    }),
  saveAdminConfig: (payload) =>
    request('/api/admin/config', { method: 'PUT', body: JSON.stringify(payload) }),
  testProvider: (payload) =>
    request('/api/admin/test-provider', { method: 'POST', body: JSON.stringify(payload) })
};
