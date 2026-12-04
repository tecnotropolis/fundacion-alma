import { api } from '../api.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const MOOD_OPTIONS = [
  { key: 'sereno', label: 'Sereno', score: 5, color: '#2F5D50' },
  { key: 'bien', label: 'Bien', score: 4, color: '#588B76' },
  { key: 'inquieto', label: 'Inquieto', score: 3, color: '#C69749' },
  { key: 'agotado', label: 'Agotado', score: 2, color: '#C67B5C' },
  { key: 'abrumado', label: 'Abrumado', score: 1, color: '#B85252' }
];

const CONTEXT_TAGS = [
  'calma',
  'ansiedad',
  'estrés laboral',
  'sueño',
  'gratitud',
  'soledad',
  'familia',
  'cansancio',
  'tristeza',
  'autocuidado'
];

function buildTrendSvg(moods) {
  const recent = [...moods]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 7)
    .reverse();
  if (!recent.length) {
    return `<p class="page-lead">Registra tu primer estado de ánimo para ver tu curva emocional semanal.</p>`;
  }

  const width = 420;
  const height = 138;
  const padX = 28;
  const padY = 20;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2 - 18;

  const points = recent.map((m, idx) => {
    const x = recent.length === 1 ? width / 2 : padX + (usableW * idx) / (recent.length - 1);
    const y = padY + usableH - ((m.score - 1) / 4) * usableH;
    const dayLabel = new Date(m.createdAt).toLocaleDateString('es-ES', { weekday: 'short' });
    return { x, y, score: m.score, label: m.label, dayLabel };
  });

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    points.length > 1
      ? `M ${points[0].x},${padY + usableH} L ${points.map((p) => `${p.x},${p.y}`).join(' L ')} L ${
          points[points.length - 1].x
        },${padY + usableH} Z`
      : '';

  return `
    <svg viewBox="0 0 ${width} ${height}" width="100%" height="148" role="img" aria-label="Tendencia emocional de los últimos 7 registros">
      <defs>
        <linearGradient id="almaMoodGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#2F5D50" stop-opacity="0.22" />
          <stop offset="100%" stop-color="#2F5D50" stop-opacity="0.01" />
        </linearGradient>
      </defs>
      ${[1, 3, 5]
        .map((lvl) => {
          const y = padY + usableH - ((lvl - 1) / 4) * usableH;
          return `<line x1="${padX}" y1="${y}" x2="${width - padX}" y2="${y}" stroke="rgba(29,38,34,0.08)" stroke-dasharray="3 4" />`;
        })
        .join('')}
      ${areaPath ? `<path d="${areaPath}" fill="url(#almaMoodGrad)" />` : ''}
      ${
        points.length > 1
          ? `<polyline fill="none" stroke="#2F5D50" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="${polyline}" />`
          : ''
      }
      ${points
        .map(
          (p) => `
        <g>
          <circle cx="${p.x}" cy="${p.y}" r="5.5" fill="#FFFFFF" stroke="#2F5D50" stroke-width="2.5" />
          <text x="${p.x}" y="${height - 4}" text-anchor="middle" font-size="10.5" fill="#7B8882">${esc(
            p.dayLabel
          )}</text>
        </g>`
        )
        .join('')}
    </svg>
  `;
}

export function renderJournalView(container, ctx) {
  const { state, navigate, showToast } = ctx;
  container.classList.remove('view-container--chat');

  let selectedMood = MOOD_OPTIONS[1];
  const selectedTags = new Set();

  const avgScore = state.moods.length
    ? (state.moods.reduce((s, m) => s + m.score, 0) / state.moods.length).toFixed(1)
    : '—';

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Diario Emocional</h1>
        <p class="page-lead">
          Registrar cómo te sientes cada día te ayuda a reconocer patrones y compartir contexto útil con tu agente o psicólogo.
        </p>
      </div>
      <button class="btn btn--secondary" id="journal-to-chat-btn" type="button">
        Hablar sobre hoy con Clara
      </button>
    </div>

    <div class="two-col-grid">
      <section class="surface-card" aria-label="Nuevo registro emocional">
        <h2>¿Cómo te sientes en este momento?</h2>
        <div class="mood-selector-grid" id="mood-selector-grid">
          ${MOOD_OPTIONS.map(
            (m, i) => `
            <button type="button" class="mood-option ${i === 1 ? 'selected' : ''}" data-mood-key="${m.key}">
              <span class="mood-circle" style="background:${m.color}"></span>
              <span>${m.label}</span>
            </button>`
          ).join('')}
        </div>

        <form id="mood-form">
          <div class="field-group">
            <label class="field-label" for="mood-intensity">Intensidad emocional: <strong id="intensity-val">3 / 5</strong></label>
            <input type="range" id="mood-intensity" min="1" max="5" value="3" />
          </div>

          <div class="field-group">
            <span class="field-label">¿Qué influyó hoy? (opcional)</span>
            <div class="tag-cloud" id="mood-tag-cloud">
              ${CONTEXT_TAGS.map(
                (t) => `<button type="button" class="tag-pill" data-tag="${esc(t)}">${esc(t)}</button>`
              ).join('')}
            </div>
          </div>

          <div class="field-group">
            <label class="field-label" for="mood-note">Nota privada para ti</label>
            <textarea
              id="mood-note"
              class="text-area"
              placeholder="Escribe libremente qué pasó hoy, qué necesitas o qué agradeces…"
            ></textarea>
          </div>

          <button type="submit" class="btn btn--primary" id="save-mood-btn">Guardar registro de hoy</button>
        </form>
      </section>

      <section class="surface-card" aria-label="Resumen y evolución semanal">
        <div style="display:flex; justify-content:space-between; align-items:baseline; gap:12px;">
          <h2>Evolución reciente</h2>
          <span style="font-size:0.82rem; color:var(--sage-700); font-weight:600;">Promedio: ${avgScore} / 5</span>
        </div>
        <p style="font-size:0.84rem; color:var(--text-secondary); margin-top:4px;">
          ${state.moods.length} registros guardados de forma confidencial.
        </p>

        <div class="trend-chart-wrap" id="mood-trend-svg">
          ${buildTrendSvg(state.moods)}
        </div>

        <div style="margin-top:16px; padding:14px; border-radius:12px; background:var(--sage-50); font-size:0.84rem; color:var(--sage-700);">
          <strong>Consejo clínico:</strong> Observar tu ánimo sin juzgarlo reduce la reactividad emocional. Puedes activar <em>"Compartir mi último registro"</em> en el chat cuando desees que el agente lo tenga en cuenta.
        </div>
      </section>
    </div>

    <section class="journal-timeline" aria-label="Historial de entradas">
      <h2 style="font-size:1.2rem; margin-top:8px;">Entradas recientes</h2>
      ${state.moods
        .map((m) => {
          const opt = MOOD_OPTIONS.find((o) => o.key === m.key) || MOOD_OPTIONS[2];
          const dateStr = new Date(m.createdAt).toLocaleString('es-ES', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit'
          });
          return `
            <article class="journal-entry-card">
              <div class="journal-entry-head">
                <span class="mood-badge">
                  <span style="width:9px; height:9px; border-radius:50%; background:${opt.color}; display:inline-block;"></span>
                  ${esc(m.label)} · Intensidad ${m.intensity}/5
                </span>
                <span class="entry-date">${esc(dateStr)}</span>
              </div>
              ${m.note ? `<p class="entry-note">${esc(m.note)}</p>` : ''}
              ${
                m.tags?.length
                  ? `<div class="tag-cloud">${m.tags
                      .map((t) => `<span class="tag-pill" style="cursor:default;">${esc(t)}</span>`)
                      .join('')}</div>`
                  : ''
              }
            </article>
          `;
        })
        .join('')}
    </section>
  `;

  // Wire mood selection
  container.querySelectorAll('[data-mood-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedMood = MOOD_OPTIONS.find((m) => m.key === btn.dataset.moodKey) || MOOD_OPTIONS[1];
      container.querySelectorAll('[data-mood-key]').forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
    });
  });

  // Intensity slider
  const slider = container.querySelector('#mood-intensity');
  const valEl = container.querySelector('#intensity-val');
  slider.addEventListener('input', () => {
    valEl.textContent = `${slider.value} / 5`;
  });

  // Tags toggle
  container.querySelectorAll('[data-tag]').forEach((pill) => {
    pill.addEventListener('click', () => {
      const t = pill.dataset.tag;
      if (selectedTags.has(t)) {
        selectedTags.delete(t);
        pill.classList.remove('selected');
      } else {
        selectedTags.add(t);
        pill.classList.add('selected');
      }
    });
  });

  // Quick jump to Alma
  container.querySelector('#journal-to-chat-btn').addEventListener('click', () => {
    state.forcedAgentId = 'empathy';
    state.shareLatestMood = true;
    navigate('chat');
    showToast('Conectado con Clara con tu registro emocional activo');
  });

  // Submit mood entry
  container.querySelector('#mood-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const note = container.querySelector('#mood-note').value.trim();
    const saveBtn = container.querySelector('#save-mood-btn');
    saveBtn.disabled = true;

    try {
      const entry = await api.createMood({
        key: selectedMood.key,
        label: selectedMood.label,
        score: selectedMood.score,
        intensity: Number(slider.value),
        tags: [...selectedTags],
        note
      });
      state.moods.unshift(entry);
      showToast('Registro emocional guardado');
      renderJournalView(container, ctx);
    } catch (err) {
      showToast(err.message);
      saveBtn.disabled = false;
    }
  });
}
