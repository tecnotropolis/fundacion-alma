import { api } from '../api.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderNotificationsView(container, ctx) {
  const { state, navigate, showToast, dispatchBrowserNotification, updateNotificationBadge } = ctx;
  container.classList.remove('view-container--chat');

  const prefs = state.notificationPrefs || {
    enabled: true,
    frequency: 'inteligente',
    preferredTime: '09:00',
    includeSpiritualReflections: true
  };
  const items = state.notifications || [];
  const browserPerm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';

  const permLabel =
    browserPerm === 'granted'
      ? 'Notificaciones del dispositivo activadas'
      : browserPerm === 'denied'
      ? 'Bloqueadas en el navegador (puedes habilitarlas en ajustes)'
      : browserPerm === 'default'
      ? 'Pendiente de permiso en este dispositivo'
      : 'Modo notificaciones dentro de la app';

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Notificaciones y Seguimiento</h1>
        <p class="page-lead">
          Fundación Alma puede enviarte mensajes cálidos de seguimiento según tu estado de ánimo para acompañarte en momentos de estrés, tristeza o cansancio.
        </p>
      </div>
      <button class="btn btn--primary" id="trigger-checkin-btn" type="button">
        Recibir check-in ahora
      </button>
    </div>

    <div class="two-col-grid">
      <section class="surface-card">
        <h2 style="font-size:1.15rem; margin-bottom:12px;">Preferencias de acompañamiento</h2>

        <div class="notif-perm-banner">
          <div>
            <div style="font-weight:600; font-size:0.86rem;">Alertas en tu dispositivo (PWA)</div>
            <div style="font-size:0.78rem; color:var(--text-secondary);">${esc(permLabel)}</div>
          </div>
          ${
            browserPerm === 'default'
              ? `<button class="btn btn--secondary btn--sm" id="request-perm-btn" type="button">Activar alertas</button>`
              : ''
          }
        </div>

        <form id="notif-prefs-form" style="margin-top:14px;">
          <div class="field-group">
            <label class="mood-share-toggle">
              <input type="checkbox" id="pref-enabled" ${prefs.enabled ? 'checked' : ''} />
              <span><strong>Activar notificaciones de seguimiento emocional</strong></span>
            </label>
          </div>

          <div class="field-group">
            <label class="field-label" for="pref-frequency">Frecuencia de seguimiento</label>
            <select id="pref-frequency" class="select-input">
              <option value="inteligente" ${prefs.frequency === 'inteligente' ? 'selected' : ''}>
                Inteligente (se adapta a tu nivel de estrés, tristeza o descanso)
              </option>
              <option value="cada_6h" ${prefs.frequency === 'cada_6h' ? 'selected' : ''}>
                Acompañamiento cercano (cada 6 horas)
              </option>
              <option value="diaria" ${prefs.frequency === 'diaria' ? 'selected' : ''}>
                Check-in diario en horario preferido
              </option>
            </select>
          </div>

          <div class="field-group">
            <label class="field-label" for="pref-time">Horario preferido para check-in diario</label>
            <input type="time" id="pref-time" class="text-input" value="${esc(prefs.preferredTime || '09:00')}" />
          </div>

          <div class="field-group" style="padding:12px; border-radius:12px; background:var(--clay-100); border:1px solid rgba(198,123,92,0.22);">
            <label class="mood-share-toggle" style="align-items:flex-start;">
              <input type="checkbox" id="pref-spiritual" ${prefs.includeSpiritualReflections ? 'checked' : ''} style="margin-top:3px;" />
              <span>
                <strong>Incluir pasajes de la Biblia cuando sean relevantes</strong><br />
                <span style="font-size:0.78rem; color:var(--text-secondary);">
                  Los agentes y seguimientos pueden compartir breves versículos de consuelo y esperanza junto con la orientación psicológica profesional.
                </span>
              </span>
            </label>
          </div>

          <button type="submit" class="btn btn--primary" id="save-notif-prefs-btn">Guardar preferencias</button>
        </form>
      </section>

      <section class="surface-card">
        <h2 style="font-size:1.15rem; margin-bottom:6px;">Bandeja de seguimiento emocional</h2>
        <p style="font-size:0.83rem; color:var(--text-secondary); margin-bottom:14px;">
          Mensajes personalizados según tu estado reciente. Puedes responder cualquiera directamente en el chat.
        </p>

        <div class="alert-list" id="notif-inbox-list">
          ${
            !items.length
              ? `<p style="font-size:0.86rem; color:var(--text-muted);">Aún no tienes mensajes de seguimiento. Pulsa "Recibir check-in ahora" para probar el sistema.</p>`
              : items
                  .map(
                    (n) => `
                  <article class="notif-card ${n.read ? '' : 'notif-card--unread'}">
                    <div class="alert-head">
                      <strong style="font-size:0.92rem;">${esc(n.title)}</strong>
                      <span class="entry-date">${new Date(n.createdAt).toLocaleString('es-ES', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}</span>
                    </div>
                    <p style="font-size:0.86rem; color:var(--text-secondary);">${esc(n.body)}</p>
                    ${
                      n.scripture
                        ? `<div class="scripture-card" style="margin-top:6px;">
                            <div class="scripture-ref">${esc(n.scripture.reference)}</div>
                            <div class="scripture-text">${esc(n.scripture.text)}</div>
                          </div>`
                        : ''
                    }
                    <div style="display:flex; gap:8px; margin-top:6px; flex-wrap:wrap;">
                      <button class="btn btn--primary btn--sm" type="button" data-reply-notif="${esc(n.id)}" data-agent="${esc(n.suggestedAgent || 'triage')}">
                        Responder en el chat
                      </button>
                      ${
                        !n.read
                          ? `<button class="btn btn--ghost btn--sm" type="button" data-read-notif="${esc(n.id)}">Marcar leído</button>`
                          : `<span style="font-size:0.75rem; color:var(--text-muted); align-self:center;">Leído</span>`
                      }
                    </div>
                  </article>`
                  )
                  .join('')
          }
        </div>
      </section>
    </div>
  `;

  // Request browser notification permission
  container.querySelector('#request-perm-btn')?.addEventListener('click', async () => {
    if (typeof Notification === 'undefined') return;
    const result = await Notification.requestPermission();
    showToast(
      result === 'granted'
        ? 'Notificaciones activadas en este dispositivo'
        : 'Puedes recibir tus seguimientos dentro de la app'
    );
    renderNotificationsView(container, ctx);
  });

  // Save preferences
  container.querySelector('#notif-prefs-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = container.querySelector('#save-notif-prefs-btn');
    saveBtn.disabled = true;
    try {
      const res = await api.saveNotificationPrefs({
        enabled: container.querySelector('#pref-enabled').checked,
        frequency: container.querySelector('#pref-frequency').value,
        preferredTime: container.querySelector('#pref-time').value,
        includeSpiritualReflections: container.querySelector('#pref-spiritual').checked
      });
      state.notificationPrefs = res.prefs;
      showToast('Preferencias de seguimiento guardadas y sincronizadas');
    } catch (err) {
      showToast(err.message);
    } finally {
      saveBtn.disabled = false;
    }
  });

  // Trigger adaptive check-in immediately
  container.querySelector('#trigger-checkin-btn').addEventListener('click', async () => {
    try {
      const notif = await api.triggerCheckIn();
      state.notifications.unshift(notif);
      updateNotificationBadge();
      dispatchBrowserNotification(notif);
      showToast(`Check-in enviado: "${notif.title}"`);
      renderNotificationsView(container, ctx);
    } catch (err) {
      showToast(err.message);
    }
  });

  // Mark read or reply in chat
  container.querySelectorAll('[data-read-notif]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api.markNotificationRead(btn.dataset.readNotif);
        const item = state.notifications.find((n) => n.id === btn.dataset.readNotif);
        if (item) item.read = true;
        updateNotificationBadge();
        renderNotificationsView(container, ctx);
      } catch (err) {
        showToast(err.message);
      }
    });
  });

  container.querySelectorAll('[data-reply-notif]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.replyNotif;
      const agent = btn.dataset.agent || 'triage';
      const item = state.notifications.find((n) => n.id === id);
      if (item && !item.read) {
        item.read = true;
        api.markNotificationRead(id).catch(() => {});
        updateNotificationBadge();
      }
      state.forcedAgentId = agent === 'triage' ? null : agent;
      navigate('chat');
      showToast('Puedes contarle ahora cómo te sientes');
    });
  });
}
