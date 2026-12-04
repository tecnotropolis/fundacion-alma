import { api } from '../api.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderDirectoryView(container, ctx) {
  const { state, openModal, closeModal, showToast } = ctx;
  container.classList.remove('view-container--chat');

  const psychologists = state.psychologists || [];
  const specialties = ['Todas', ...new Set(psychologists.map((p) => p.specialty))];
  const activeFilter = state.directoryFilter || 'Todas';

  const filtered =
    activeFilter === 'Todas'
      ? psychologists
      : psychologists.filter((p) => p.specialty === activeFilter);

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Psicólogos de Fundación Alma</h1>
        <p class="page-lead">
          Cuando necesites acompañamiento humano continuo, puedes agendar con nuestros profesionales colegiados y decidir si deseas adjuntar un resumen anónimo de tu triaje IA.
        </p>
      </div>
    </div>

    <div class="filter-row" role="group" aria-label="Filtrar por especialidad">
      ${specialties
        .map(
          (sp) =>
            `<button type="button" class="exercise-tab ${
              activeFilter === sp ? 'active' : ''
            }" data-specialty="${esc(sp)}">${esc(sp)}</button>`
        )
        .join('')}
    </div>

    <section class="psych-grid" aria-label="Directorio de especialistas">
      ${filtered
        .map(
          (p) => `
        <article class="psych-card">
          <div class="psych-head">
            <div class="psych-avatar" style="background:${esc(p.accent)}">${esc(p.initials)}</div>
            <div>
              <div class="psych-name">${esc(p.name)}</div>
              <div class="psych-title">${esc(p.title)}</div>
              <div class="psych-license">${esc(p.license)} · ${esc(p.experience)}</div>
            </div>
          </div>

          <p class="psych-bio">${esc(p.bio)}</p>

          <div class="tag-cloud">
            ${p.tags.map((t) => `<span class="tag-pill" style="cursor:default;">${esc(t)}</span>`).join('')}
          </div>

          <div class="psych-meta-row">
            <div>
              <div class="availability-tag">${esc(p.nextAvailable)}</div>
              <div style="color:var(--text-muted); font-size:0.75rem;">${esc(p.modalities.join(' · '))}</div>
            </div>
            <button class="btn btn--primary btn--sm" type="button" data-book-psych="${esc(p.id)}">
              Agendar cita
            </button>
          </div>
        </article>`
        )
        .join('')}
    </section>

    <section class="surface-card" style="margin-top:24px;" aria-label="Mis citas agendadas">
      <h2 style="font-size:1.2rem;">Mis citas programadas</h2>
      ${
        !state.appointments.length
          ? `<p style="font-size:0.88rem; color:var(--text-secondary); margin-top:8px;">
              Aún no tienes citas agendadas. Selecciona cualquier especialista de Fundación Alma para reservar tu espacio.
            </p>`
          : `<div class="appointments-list">
              ${state.appointments
                .map(
                  (apt) => `
                <div class="appointment-row">
                  <div>
                    <div style="font-weight:700; font-size:0.93rem;">${esc(apt.psychologistName)} · <span style="color:var(--sage-700);">${esc(apt.code)}</span></div>
                    <div style="font-size:0.82rem; color:var(--text-secondary);">
                      ${esc(apt.modality)} · ${esc(apt.slot)} · ${
                        apt.shareSummary ? 'Con resumen anónimo de triaje IA' : 'Sin resumen IA adjunto'
                      }
                    </div>
                  </div>
                  <div style="display:flex; align-items:center; gap:8px;">
                    <span class="status-pill status-pill--${apt.status === 'cancelada' ? 'pendiente' : 'resuelto'}">${esc(apt.status)}</span>
                    ${
                      apt.status !== 'cancelada'
                        ? `<button class="btn btn--ghost btn--sm" type="button" data-cancel-apt="${esc(apt.id)}">Cancelar</button>`
                        : ''
                    }
                  </div>
                </div>`
                )
                .join('')}
            </div>`
      }
    </section>
  `;

  // Filter buttons
  container.querySelectorAll('[data-specialty]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.directoryFilter = btn.dataset.specialty;
      renderDirectoryView(container, ctx);
    });
  });

  // Cancel appointment
  container.querySelectorAll('[data-cancel-apt]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const updated = await api.updateAppointment(btn.dataset.cancelApt, { status: 'cancelada' });
        const target = state.appointments.find((a) => a.id === updated.id);
        if (target) target.status = updated.status;
        showToast('Cita cancelada');
        renderDirectoryView(container, ctx);
      } catch (err) {
        showToast(err.message);
      }
    });
  });

  // Booking modal
  container.querySelectorAll('[data-book-psych]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const psych = psychologists.find((p) => p.id === btn.dataset.bookPsych);
      if (!psych) return;

      let summaryPreview = null;
      if (state.activeSession?.id) {
        try {
          summaryPreview = await api.getSessionSummary(state.activeSession.id);
        } catch {
          summaryPreview = null;
        }
      }

      openModal(`
        <div class="modal-header">
          <div>
            <span style="font-size:0.75rem; font-weight:700; color:var(--sage-600); text-transform:uppercase;">Derivación Profesional · Fundación Alma</span>
            <h2 style="margin-top:2px;">Agendar con ${esc(psych.name)}</h2>
          </div>
          <button class="modal-close" type="button" id="close-booking-modal" aria-label="Cerrar">&times;</button>
        </div>

        <p class="modal-lead">${esc(psych.title)} · ${esc(psych.license)}</p>

        <form id="booking-form">
          <div class="field-group">
            <label class="field-label" for="book-modality">Modalidad de atención</label>
            <select id="book-modality" class="select-input">
              ${psych.modalities.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('')}
            </select>
          </div>

          <div class="field-group">
            <label class="field-label" for="book-slot">Horario disponible</label>
            <select id="book-slot" class="select-input">
              ${psych.slots.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('')}
            </select>
          </div>

          <div class="field-group">
            <label class="field-label" for="book-alias">¿Cómo prefieres que te llamemos?</label>
            <input id="book-alias" class="text-input" placeholder="Nombre o alias confidencial" required />
          </div>

          <div class="field-group">
            <label class="field-label" for="book-contact">Medio de contacto (correo o WhatsApp)</label>
            <input id="book-contact" class="text-input" placeholder="correo@ejemplo.com o +52…" required />
          </div>

          <div class="field-group">
            <label class="mood-share-toggle" style="align-items:flex-start;">
              <input type="checkbox" id="book-share-summary" checked style="margin-top:3px;" />
              <span>
                <strong>Adjuntar resumen anónimo de triaje IA</strong><br />
                <span style="font-size:0.78rem; color:var(--text-muted);">
                  Permite que ${esc(psych.name)} reciba los temas detectados sin que tengas que repetir todo desde cero.
                </span>
              </span>
            </label>
          </div>

          ${
            summaryPreview
              ? `<div style="padding:12px; border-radius:10px; background:var(--sage-50); font-size:0.79rem; color:var(--sage-700); margin-bottom:14px;">
                  <strong>Vista previa del resumen (${esc(summaryPreview.sessionCode)}):</strong><br />
                  Temas: ${esc(summaryPreview.detectedThemes.join(', '))} · Ánimo reciente: ${esc(summaryPreview.recentMood)}
                </div>`
              : ''
          }

          <div class="field-group">
            <label class="field-label" for="book-notes">Comentario adicional (opcional)</label>
            <textarea id="book-notes" class="text-area" style="min-height:68px;" placeholder="¿Hay algo específico que quieras priorizar en la sesión?"></textarea>
          </div>

          <div style="display:flex; justify-content:flex-end; gap:10px;">
            <button class="btn btn--secondary" type="button" id="cancel-booking-btn">Cancelar</button>
            <button class="btn btn--primary" type="submit" id="confirm-booking-btn">Confirmar cita</button>
          </div>
        </form>
      `);

      document.getElementById('close-booking-modal')?.addEventListener('click', closeModal);
      document.getElementById('cancel-booking-btn')?.addEventListener('click', closeModal);

      document.getElementById('booking-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const confirmBtn = document.getElementById('confirm-booking-btn');
        confirmBtn.disabled = true;

        try {
          const appointment = await api.createAppointment({
            psychologistId: psych.id,
            modality: document.getElementById('book-modality').value,
            slot: document.getElementById('book-slot').value,
            alias: document.getElementById('book-alias').value.trim(),
            contact: document.getElementById('book-contact').value.trim(),
            shareSummary: document.getElementById('book-share-summary').checked,
            sessionId: state.activeSession?.id || null,
            notes: document.getElementById('book-notes').value.trim()
          });
          state.appointments.unshift(appointment);
          closeModal();
          showToast(`Cita confirmada (${appointment.code})`);
          renderDirectoryView(container, ctx);
        } catch (err) {
          showToast(err.message);
          confirmBtn.disabled = false;
        }
      });
    });
  });
}
