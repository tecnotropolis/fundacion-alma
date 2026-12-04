import { api } from '../api.js';
import { soundEngine, SOUNDSCAPES } from '../soundEngine.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const GROUNDING_STEPS = [
  { count: 5, sense: 'Vista', prompt: 'Nombra 5 cosas que puedas ver a tu alrededor ahora mismo (colores, luz, formas).' },
  { count: 4, sense: 'Tacto', prompt: 'Identifica 4 sensaciones físicas que puedas tocar o sentir (la silla, tus pies en el piso, la textura de tu ropa).' },
  { count: 3, sense: 'Oído', prompt: 'Escucha con atención 3 sonidos distintos, cercanos o lejanos.' },
  { count: 2, sense: 'Olfato', prompt: 'Percibe 2 olores del ambiente o recuerda 2 aromas que te transmitan calma.' },
  { count: 1, sense: 'Gusto', prompt: 'Nota 1 sabor en tu boca o toma un sorbo lento de agua sintiendo su temperatura.' }
];

const PMR_ZONES = [
  { name: 'Manos y antebrazos', cue: 'Cierra los puños con suavidad 5 segundos y luego suelta completamente sintiendo el calor en las palmas.' },
  { name: 'Hombros y cuello', cue: 'Sube los hombros hacia las orejas suavemente 5 segundos y déjalos caer lejos de las orejas al exhalar.' },
  { name: 'Rostro y mandíbula', cue: 'Separa los dientes, relaja la lengua del paladar y suaviza el entrecejo durante 8 segundos.' },
  { name: 'Pecho y abdomen', cue: 'Toma una inhalación profunda inflando el abdomen y exhala largo vaciando toda la tensión acumulada.' },
  { name: 'Piernas y pies', cue: 'Apoya ambos pies firmes en el suelo, siente el soporte bajo tu cuerpo y descansa.' }
];

let activeTimer = null;

function clearTimers() {
  if (activeTimer) {
    clearInterval(activeTimer);
    activeTimer = null;
  }
}

function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(432, ctx.currentTime);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.7);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.72);
  } catch {
    // Ignore autoplay errors gracefully
  }
}

export function renderExercisesView(container, ctx) {
  clearTimers();
  const { state, showToast } = ctx;
  container.classList.remove('view-container--chat');

  const activeTab = state.activeExerciseTab || 'breathing';

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Ejercicios Guiados</h1>
        <p class="page-lead">
          Herramientas clínicas breves de regulación somática y Terapia Cognitivo-Conductual disponibles en cualquier momento.
        </p>
      </div>
      <div style="font-size:0.84rem; color:var(--sage-700); font-weight:600;">
        ${state.exerciseCompletions.length} prácticas completadas
      </div>
    </div>

    <div class="exercise-tabs" role="tablist">
      <button class="exercise-tab ${activeTab === 'breathing' ? 'active' : ''}" data-ex-tab="breathing" role="tab">Respiración 4-7-8</button>
      <button class="exercise-tab ${activeTab === 'sounds' ? 'active' : ''}" data-ex-tab="sounds" role="tab">Sonidos y Frecuencias</button>
      <button class="exercise-tab ${activeTab === 'grounding' ? 'active' : ''}" data-ex-tab="grounding" role="tab">Anclaje 5-4-3-2-1</button>
      <button class="exercise-tab ${activeTab === 'cbt' ? 'active' : ''}" data-ex-tab="cbt" role="tab">Registro TCC</button>
      <button class="exercise-tab ${activeTab === 'pmr' ? 'active' : ''}" data-ex-tab="pmr" role="tab">Relajación Corporal</button>
    </div>

    <div class="two-col-grid">
      <section class="surface-card" id="exercise-stage"></section>

      <aside class="surface-card">
        <h2 style="font-size:1.15rem;">Tu historial de calma</h2>
        <p style="font-size:0.84rem; color:var(--text-secondary); margin-top:4px;">
          Cada pausa breve entrena a tu sistema nervioso para recuperar equilibrio más rápido.
        </p>
        <div class="journal-timeline" style="margin-top:14px;">
          ${state.exerciseCompletions
            .slice(0, 6)
            .map((item) => {
              const dt = new Date(item.createdAt).toLocaleDateString('es-ES', {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit'
              });
              return `
                <div class="journal-entry-card" style="padding:12px 14px;">
                  <div class="journal-entry-head">
                    <strong style="font-size:0.86rem;">${esc(item.title)}</strong>
                    <span class="entry-date">${esc(dt)}</span>
                  </div>
                  ${
                    item.reflection
                      ? `<p style="font-size:0.82rem; color:var(--text-secondary);">${esc(item.reflection)}</p>`
                      : ''
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      </aside>
    </div>
  `;

  container.querySelectorAll('[data-ex-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeExerciseTab = btn.dataset.exTab;
      renderExercisesView(container, ctx);
    });
  });

  const stage = container.querySelector('#exercise-stage');

  async function saveCompletion(payload) {
    try {
      const saved = await api.logExercise(payload);
      state.exerciseCompletions.unshift(saved);
      showToast(`Práctica "${payload.title}" registrada`);
      renderExercisesView(container, ctx);
    } catch (err) {
      showToast(err.message);
    }
  }

  // ---- TAB 1: BREATHING 4-7-8 ----
  if (activeTab === 'breathing') {
    stage.innerHTML = `
      <div class="breathing-stage breathing-stage--sanctuary">
        <span class="sanctuary-kicker">Pausa de calma · Sistema nervioso</span>
        <h2>Respiración Guiada 4-7-8</h2>
        <p class="sanctuary-desc">
          Inhala por la nariz 4 segundos, sostén 7 segundos y exhala suavemente 8 segundos. Deja que tus hombros descansen.
        </p>

        <div class="breathing-orb-wrap" id="breathing-orb-wrap">
          <div class="breathing-halo"></div>
          <div class="breathing-orb">
            <span class="orb-phase-label" id="breath-phase-label">Listo</span>
            <span class="orb-counter" id="breath-counter">4·7·8</span>
          </div>
        </div>

        <div style="font-size:0.84rem; color:var(--text-muted); margin-bottom:16px;" id="breath-cycle-info">
          Ciclo 0 de 4 · Encuentra una postura cómoda
        </div>

        <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center;">
          <button class="btn btn--primary" id="breath-start-btn" type="button">Comenzar ejercicio</button>
          <button class="btn btn--secondary" id="breath-reset-btn" type="button">Reiniciar</button>
          <label class="mood-share-toggle" style="font-size:0.8rem; padding:0 6px;">
            <input type="checkbox" id="breath-sound-toggle" checked />
            <span>Sonido suave</span>
          </label>
        </div>
      </div>
    `;

    const orbWrap = stage.querySelector('#breathing-orb-wrap');
    const phaseLabel = stage.querySelector('#breath-phase-label');
    const counterEl = stage.querySelector('#breath-counter');
    const cycleInfo = stage.querySelector('#breath-cycle-info');
    const startBtn = stage.querySelector('#breath-start-btn');
    const soundToggle = stage.querySelector('#breath-sound-toggle');

    const phases = [
      { key: 'inhale', label: 'Inhala', seconds: 4 },
      { key: 'hold', label: 'Sostén', seconds: 7 },
      { key: 'exhale', label: 'Exhala', seconds: 8 }
    ];

    let running = false;
    let cycle = 1;
    let phaseIdx = 0;
    let remaining = phases[0].seconds;

    function updateVisual() {
      const p = phases[phaseIdx];
      orbWrap.className = `breathing-orb-wrap phase-${p.key}`;
      phaseLabel.textContent = p.label;
      counterEl.textContent = String(remaining);
      cycleInfo.textContent = `Ciclo ${cycle} de 4 · Sigue el ritmo del círculo`;
    }

    startBtn.addEventListener('click', () => {
      if (running) {
        clearTimers();
        running = false;
        startBtn.textContent = 'Continuar';
        return;
      }
      running = true;
      startBtn.textContent = 'Pausar';
      updateVisual();
      if (soundToggle.checked) playSoftChime();

      activeTimer = setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          phaseIdx += 1;
          if (phaseIdx >= phases.length) {
            phaseIdx = 0;
            cycle += 1;
            if (cycle > 4) {
              clearTimers();
              running = false;
              orbWrap.className = 'breathing-orb-wrap';
              phaseLabel.textContent = 'Completado';
              counterEl.textContent = '✓';
              cycleInfo.textContent = 'Has completado los 4 ciclos. Nota cómo está tu cuerpo ahora.';
              startBtn.textContent = 'Repetir';
              saveCompletion({
                exerciseId: 'breathing',
                title: 'Respiración 4-7-8',
                durationMinutes: 3,
                reflection: '4 ciclos completos de respiración reguladora.'
              });
              return;
            }
          }
          remaining = phases[phaseIdx].seconds;
          if (soundToggle.checked) playSoftChime();
        }
        updateVisual();
      }, 1000);
    });

    stage.querySelector('#breath-reset-btn').addEventListener('click', () => {
      clearTimers();
      running = false;
      cycle = 1;
      phaseIdx = 0;
      remaining = 4;
      orbWrap.className = 'breathing-orb-wrap';
      phaseLabel.textContent = 'Listo';
      counterEl.textContent = '4·7·8';
      cycleInfo.textContent = 'Ciclo 0 de 4 · Encuentra una postura cómoda';
      startBtn.textContent = 'Comenzar ejercicio';
    });
    return;
  }

  // ---- TAB 2: NATURE SOUNDS & CALMING FREQUENCIES ----
  if (activeTab === 'sounds') {
    const audio = soundEngine.getState();
    stage.innerHTML = `
      <h2>Sonidos de la Naturaleza y Frecuencias</h2>
      <p style="color:var(--text-secondary); font-size:0.88rem; margin-top:4px; margin-bottom:16px;">
        Ambientes orgánicos y frecuencias relajantes generadas en tiempo real. Puedes dejarlas sonando suavemente mientras conversas en el chat o respiras.
      </p>

      <div class="sound-controls-bar">
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <label class="field-label" style="margin:0;" for="sound-vol-slider">Volumen</label>
          <input type="range" id="sound-vol-slider" min="0.05" max="0.9" step="0.05" value="${audio.volume}" />
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <label class="field-label" style="margin:0;" for="sound-timer-select">Temporizador</label>
          <select id="sound-timer-select" class="select-input" style="width:auto; padding:6px 10px; font-size:0.8rem;">
            <option value="0">Continuo</option>
            <option value="5">5 minutos</option>
            <option value="10">10 minutos</option>
            <option value="15">15 minutos</option>
          </select>
        </div>
      </div>

      <div class="sound-card-grid">
        ${SOUNDSCAPES.map((s) => {
          const active = audio.currentId === s.id;
          return `
            <article class="sound-tile ${active ? 'sound-tile--active' : ''}">
              <div>
                <span class="sound-cat-tag">${esc(s.category)} · ${esc(s.durationLabel)}</span>
                <h3 style="font-size:1.05rem; margin-top:5px;">${esc(s.title)}</h3>
                <p style="font-size:0.81rem; color:var(--text-secondary); margin-top:4px;">${esc(s.subtitle)}</p>
              </div>
              <button type="button" class="btn ${active ? 'btn--warm' : 'btn--primary'} btn--sm" data-sound-id="${esc(s.id)}">
                ${active ? 'Pausar' : 'Escuchar'}
              </button>
            </article>
          `;
        }).join('')}
      </div>
    `;

    stage.querySelector('#sound-vol-slider').addEventListener('input', (e) => {
      soundEngine.setVolume(e.target.value);
    });

    stage.querySelectorAll('[data-sound-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.soundId;
        const mins = Number(stage.querySelector('#sound-timer-select').value || 0);
        const wasPlaying = soundEngine.getState().currentId === id;
        soundEngine.play(id, mins);
        const track = SOUNDSCAPES.find((s) => s.id === id);
        if (!wasPlaying && track) {
          showToast(`Reproduciendo: ${track.title}`);
        } else {
          showToast('Audio pausado');
        }
        renderExercisesView(container, ctx);
      });
    });
    return;
  }

  // ---- TAB 2: GROUNDING 5-4-3-2-1 ----
  if (activeTab === 'grounding') {
    let stepIdx = 0;
    const answers = ['', '', '', '', ''];

    function drawGrounding() {
      const step = GROUNDING_STEPS[stepIdx];
      stage.innerHTML = `
        <h2>Anclaje Sensorial 5-4-3-2-1</h2>
        <p style="color:var(--text-secondary); font-size:0.88rem; margin-top:4px;">
          Ideal cuando la mente se acelera o sientes desconexión. Vuelve suavemente a tus 5 sentidos.
        </p>

        <div class="grounding-step-card">
          <div class="step-progress-bar">
            ${GROUNDING_STEPS.map(
              (_, idx) =>
                `<div class="step-segment ${idx < stepIdx ? 'done' : idx === stepIdx ? 'current' : ''}"></div>`
            ).join('')}
          </div>

          <div style="font-size:0.78rem; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:var(--sage-600);">
            Paso ${stepIdx + 1} de 5 · ${step.sense}
          </div>
          <h3 style="font-size:1.3rem; margin:6px 0 10px;">${step.count} · ${step.prompt}</h3>

          <textarea
            id="grounding-input"
            class="text-area"
            placeholder="Escríbelo brevemente o recítalo en voz baja…"
          >${esc(answers[stepIdx])}</textarea>

          <div style="display:flex; justify-content:space-between; margin-top:14px;">
            <button class="btn btn--secondary" id="g-prev" type="button" ${stepIdx === 0 ? 'disabled' : ''}>Anterior</button>
            <button class="btn btn--primary" id="g-next" type="button">
              ${stepIdx === GROUNDING_STEPS.length - 1 ? 'Finalizar anclaje' : 'Siguiente sentido'}
            </button>
          </div>
        </div>
      `;

      const ta = stage.querySelector('#grounding-input');
      stage.querySelector('#g-prev')?.addEventListener('click', () => {
        answers[stepIdx] = ta.value;
        stepIdx = Math.max(0, stepIdx - 1);
        drawGrounding();
      });
      stage.querySelector('#g-next').addEventListener('click', () => {
        answers[stepIdx] = ta.value;
        if (stepIdx < GROUNDING_STEPS.length - 1) {
          stepIdx += 1;
          drawGrounding();
        } else {
          saveCompletion({
            exerciseId: 'grounding',
            title: 'Anclaje Sensorial 5-4-3-2-1',
            durationMinutes: 4,
            reflection: 'Recorrido completo por los 5 sentidos para volver al presente.'
          });
        }
      });
    }

    drawGrounding();
    return;
  }

  // ---- TAB 3: CBT THOUGHT REFRAMING ----
  if (activeTab === 'cbt') {
    stage.innerHTML = `
      <h2>Registro de Pensamientos (TCC)</h2>
      <p style="color:var(--text-secondary); font-size:0.88rem; margin-top:4px; margin-bottom:16px;">
        Un pensamiento automático no siempre es un hecho. Desarmemos juntos esa idea con evidencia equilibrada.
      </p>

      <form id="cbt-form">
        <div class="field-group">
          <label class="field-label" for="cbt-situation">1. Situación concreta</label>
          <input class="text-input" id="cbt-situation" required placeholder="Ej. No me respondieron un mensaje importante hoy" />
        </div>
        <div class="field-group">
          <label class="field-label" for="cbt-thought">2. Pensamiento automático que apareció</label>
          <input class="text-input" id="cbt-thought" required placeholder="Ej. Seguro hice algo mal y están enojados conmigo" />
        </div>
        <div class="field-group">
          <label class="field-label" for="cbt-evidence">3. Evidencia en contra o explicaciones alternativas</label>
          <textarea class="text-area" id="cbt-evidence" required placeholder="Ej. Puede estar ocupado trabajando; otras veces tardó en responder y todo estaba bien"></textarea>
        </div>
        <div class="field-group">
          <label class="field-label" for="cbt-reframe">4. Pensamiento alternativo más compasivo y realista</label>
          <textarea class="text-area" id="cbt-reframe" required placeholder="Ej. No tengo pruebas de que esté molesto; puedo esperar con calma o preguntar mañana"></textarea>
        </div>
        <button class="btn btn--primary" type="submit">Guardar reestructuración TCC</button>
      </form>
    `;

    stage.querySelector('#cbt-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const situation = stage.querySelector('#cbt-situation').value.trim();
      const thought = stage.querySelector('#cbt-thought').value.trim();
      const evidence = stage.querySelector('#cbt-evidence').value.trim();
      const reframe = stage.querySelector('#cbt-reframe').value.trim();

      saveCompletion({
        exerciseId: 'cbt',
        title: 'Registro de Pensamientos TCC',
        durationMinutes: 5,
        reflection: `Pensamiento equilibrado: "${reframe}"`,
        cbtData: { situation, thought, evidence, reframe }
      });
    });
    return;
  }

  // ---- TAB 4: PROGRESSIVE MUSCLE RELAXATION ----
  let zoneIdx = 0;
  function drawPmr() {
    const z = PMR_ZONES[zoneIdx];
    stage.innerHTML = `
      <h2>Relajación Muscular Progresiva</h2>
      <p style="color:var(--text-secondary); font-size:0.88rem; margin-top:4px;">
        Libera la tensión física acumulada zona por zona. Dedica unos segundos a cada instrucción.
      </p>

      <div class="grounding-step-card">
        <div class="step-progress-bar">
          ${PMR_ZONES.map(
            (_, idx) =>
              `<div class="step-segment ${idx < zoneIdx ? 'done' : idx === zoneIdx ? 'current' : ''}"></div>`
          ).join('')}
        </div>
        <div style="font-size:0.78rem; font-weight:700; color:var(--clay-600); text-transform:uppercase;">
          Zona ${zoneIdx + 1} de ${PMR_ZONES.length}
        </div>
        <h3 style="font-size:1.35rem; margin:6px 0 8px;">${esc(z.name)}</h3>
        <p style="font-size:0.95rem; color:var(--text-primary); margin-bottom:18px;">${esc(z.cue)}</p>

        <div style="display:flex; justify-content:space-between;">
          <button class="btn btn--secondary" id="pmr-prev" type="button" ${zoneIdx === 0 ? 'disabled' : ''}>Anterior</button>
          <button class="btn btn--primary" id="pmr-next" type="button">
            ${zoneIdx === PMR_ZONES.length - 1 ? 'Completar pausa corporal' : 'Siguiente zona'}
          </button>
        </div>
      </div>
    `;

    stage.querySelector('#pmr-prev')?.addEventListener('click', () => {
      zoneIdx = Math.max(0, zoneIdx - 1);
      drawPmr();
    });
    stage.querySelector('#pmr-next').addEventListener('click', () => {
      if (zoneIdx < PMR_ZONES.length - 1) {
        zoneIdx += 1;
        drawPmr();
      } else {
        saveCompletion({
          exerciseId: 'pmr',
          title: 'Relajación Corporal Progresiva',
          durationMinutes: 4,
          reflection: 'Liberación guiada de 5 zonas corporales.'
        });
      }
    });
  }
  drawPmr();
}
