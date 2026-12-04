import { api } from '../api.js';
import { soundEngine } from '../soundEngine.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatMessageText(text = '') {
  return esc(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

const EASY_STARTERS = [
  {
    title: 'Ansiedad o alto estrés',
    sub: 'Siento tensión, agobio o me cuesta descansar',
    prompt: 'Últimamente siento mucha ansiedad y estrés, me cuesta descansar tranquilo'
  },
  {
    title: 'Tristeza o desánimo',
    sub: 'Llevo días sintiéndome pesado o sin ganas',
    prompt: 'Llevo días con mucha tristeza y sin ganas de hacer mis cosas'
  },
  {
    title: 'Un conflicto personal o de pareja',
    sub: 'Quiero ordenar lo que siento y saber cómo hablarlo',
    prompt: 'Últimamente hemos tenido muchas discusiones con mi pareja y siento que no nos entendemos'
  },
  {
    title: 'Claridad para una decisión',
    sub: 'Mi mente da vueltas y necesito ver las cosas en calma',
    prompt: 'Tengo una decisión importante pendiente y siento mucha duda y bloqueo mental'
  }
];

export function renderChatView(container, ctx) {
  const { state, navigate, openSosModal, showToast } = ctx;
  const session = state.activeSession;
  const msgs = session?.messages || [];
  const isFreshSession = msgs.filter((m) => m.sender === 'user').length === 0;
  const audioState = soundEngine.getState();

  container.classList.add('view-container--chat');

  container.innerHTML = `
    <section class="consult-room" aria-label="Sala de consulta psicológica">
      <!-- Clean, Calm Single-Row Consultation Header -->
      <header class="consult-header">
        <div class="consult-doctor">
          <div class="consult-avatar" aria-hidden="true">S</div>
          <div>
            <h1 class="consult-doc-name">Dra. Sofía</h1>
            <div class="consult-doc-status">
              <span class="status-dot-online"></span>
              <span>Consulta psicológica · Privada y confidencial</span>
            </div>
          </div>
        </div>

        <div class="consult-header-actions">
          <button
            type="button"
            class="consult-pill-btn ${audioState.isPlaying ? 'active' : ''}"
            id="consult-calm-audio-btn"
            title="Activar o pausar sonido relajante de fondo"
          >
            ${audioState.isPlaying ? '❚❚ Sonido calma' : '♪ Sonido calma'}
          </button>

          ${
            state.sessions.length > 1
              ? `<button type="button" class="consult-pill-btn" id="consult-history-toggle">Historial (${state.sessions.length})</button>`
              : ''
          }

          <button type="button" class="consult-pill-btn consult-pill-btn--primary" id="new-chat-btn">
            + Nueva consulta
          </button>
        </div>
      </header>

      <!-- Optional Discreet Session History Drawer (hidden until clicked) -->
      <div class="consult-history-drawer" id="consult-history-drawer" hidden>
        <div class="consult-history-title">Tus consultas anteriores</div>
        <div class="consult-history-list">
          ${state.sessions
            .map(
              (s) => `
            <button type="button" class="consult-history-item ${s.id === session?.id ? 'active' : ''}" data-open-session="${esc(s.id)}">
              <span>${esc(s.title)}</span>
              <small>${s.messageCount || 1} mensajes</small>
            </button>`
            )
            .join('')}
        </div>
      </div>

      <!-- Spacious, Centered 1-on-1 Consultation Stream -->
      <div class="consult-stream" id="chat-messages-stream"></div>

      <!-- Simple, Effortless Pill Composer -->
      <div class="consult-composer-bar">
        <form id="chat-form" class="consult-form">
          <textarea
            id="chat-input"
            class="consult-input"
            rows="1"
            placeholder="Cuéntame libremente cómo te sientes hoy…"
            aria-label="Escribe tu mensaje para la Dra. Sofía"
          ></textarea>
          <button class="consult-send-btn" id="chat-send-btn" type="submit" aria-label="Enviar mensaje">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
          </button>
        </form>
      </div>
    </section>
  `;

  const streamEl = container.querySelector('#chat-messages-stream');
  const inputEl = container.querySelector('#chat-input');
  const formEl = container.querySelector('#chat-form');
  const sendBtn = container.querySelector('#chat-send-btn');

  function renderMessages() {
    const currentMsgs = state.activeSession?.messages || [];
    const currentSoundId = soundEngine.getState().currentId;
    const hasUserTurns = currentMsgs.some((m) => m.sender === 'user');

    const messagesHtml = currentMsgs
      .map((m) => {
        if (m.sender === 'user') {
          return `
            <div class="consult-turn consult-turn--user">
              <div class="consult-bubble consult-bubble--user">${formatMessageText(m.text)}</div>
              <span class="consult-time">${formatTime(m.timestamp)}</span>
            </div>
          `;
        }

        const isCrisis = m.agentId === 'crisis' || m.uiActions?.showCrisisCard;
        const extras = [];

        if (isCrisis) {
          extras.push(`
            <div class="consult-crisis-box">
              <strong>Atención humana inmediata 24/7</strong>
              <p>Si estás en peligro ahora mismo, llama gratis a tu línea local o solicita contacto prioritario con nuestra guardia.</p>
              <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:8px;">
                <button class="btn btn--crisis btn--sm" type="button" data-open-sos="true">Ver líneas de emergencia</button>
                <button class="btn btn--secondary btn--sm" type="button" data-go-directory="true">Psicólogos de guardia</button>
              </div>
            </div>
          `);
        }

        if (m.uiActions?.scriptureCard) {
          const sc = m.uiActions.scriptureCard;
          extras.push(`
            <div class="consult-scripture">
              <div class="consult-scripture-ref">${esc(sc.reference)}</div>
              <div class="consult-scripture-text">${esc(sc.text)}</div>
            </div>
          `);
        }

        const quickPills = [];
        if (m.uiActions?.recommendedExercise) {
          const ex = m.uiActions.recommendedExercise;
          quickPills.push(
            `<button type="button" class="consult-helper-pill" data-launch-exercise="${esc(ex.id)}">✦ ${esc(ex.title)} (${esc(ex.duration)})</button>`
          );
        }
        if (m.uiActions?.recommendedSoundscape) {
          const snd = m.uiActions.recommendedSoundscape;
          const playing = currentSoundId === snd.id;
          quickPills.push(
            `<button type="button" class="consult-helper-pill ${playing ? 'active' : ''}" data-play-sound="${esc(snd.id)}">${playing ? '❚❚ Pausar' : '♪ Escuchar'}: ${esc(snd.title)}</button>`
          );
        }
        if (m.uiActions?.offerHumanReferral && !isCrisis) {
          quickPills.push(
            `<button type="button" class="consult-helper-pill consult-helper-pill--warm" data-go-directory="true">Agendar con psicólogo humano</button>`
          );
        }

        if (quickPills.length) {
          extras.push(`<div class="consult-helper-row">${quickPills.join('')}</div>`);
        }

        return `
          <div class="consult-turn consult-turn--doc ${isCrisis ? 'consult-turn--crisis' : ''}">
            <div class="consult-doc-label">Dra. Sofía · ${formatTime(m.timestamp)}</div>
            <div class="consult-bubble consult-bubble--doc">${formatMessageText(m.text)}</div>
            ${extras.join('')}
          </div>
        `;
      })
      .join('');

    const startersHtml = !hasUserTurns
      ? `
        <div class="consult-starters" id="starter-prompts">
          <div class="consult-starters-label">O si prefieres, toca un tema para iniciar la charla:</div>
          <div class="consult-starters-grid">
            ${EASY_STARTERS.map(
              (item) => `
              <button type="button" class="consult-starter-card" data-prompt="${esc(item.prompt)}">
                <strong>${esc(item.title)}</strong>
                <span>${esc(item.sub)}</span>
              </button>`
            ).join('')}
          </div>
        </div>
      `
      : '';

    streamEl.innerHTML = `<div class="consult-stream-inner">${messagesHtml}${startersHtml}</div>`;
    streamEl.scrollTop = streamEl.scrollHeight;
  }

  renderMessages();

  // Calm background sound quick toggle right in header
  container.querySelector('#consult-calm-audio-btn')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    if (soundEngine.getState().isPlaying) {
      soundEngine.stop();
      btn.classList.remove('active');
      btn.textContent = '♪ Sonido calma';
      showToast('Sonido de fondo pausado');
    } else {
      soundEngine.play('rain');
      btn.classList.add('active');
      btn.textContent = '❚❚ Sonido calma';
      showToast('Lluvia suave activada en segundo plano');
    }
  });

  // Optional session history drawer
  const drawer = container.querySelector('#consult-history-drawer');
  container.querySelector('#consult-history-toggle')?.addEventListener('click', () => {
    if (drawer) drawer.hidden = !drawer.hidden;
  });

  container.querySelectorAll('[data-open-session]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const loaded = await api.getSession(btn.dataset.openSession);
        state.activeSession = loaded;
        renderChatView(container, ctx);
      } catch (err) {
        showToast(err.message);
      }
    });
  });

  // New consultation
  container.querySelector('#new-chat-btn')?.addEventListener('click', async () => {
    try {
      const created = await api.createSession({ title: 'Nueva consulta' });
      state.sessions.unshift({
        id: created.id,
        title: created.title,
        activeAgentId: created.activeAgentId,
        updatedAt: created.updatedAt,
        messageCount: created.messages.length
      });
      state.activeSession = created;
      renderChatView(container, ctx);
      showToast('Nueva consulta iniciada');
    } catch (err) {
      showToast(err.message);
    }
  });

  // Delegate clicks inside stream (starters, helper pills, SOS, directory)
  streamEl.addEventListener('click', (e) => {
    const promptCard = e.target.closest('[data-prompt]');
    if (promptCard) {
      handleSend(promptCard.dataset.prompt);
      return;
    }

    if (e.target.closest('[data-open-sos]')) return openSosModal();
    if (e.target.closest('[data-go-directory]')) return navigate('directory');

    const exBtn = e.target.closest('[data-launch-exercise]');
    if (exBtn) {
      state.activeExerciseTab = exBtn.dataset.launchExercise;
      return navigate('exercises');
    }

    const soundBtn = e.target.closest('[data-play-sound]');
    if (soundBtn) {
      const id = soundBtn.dataset.playSound;
      const wasPlaying = soundEngine.getState().currentId === id;
      soundEngine.play(id);
      const hdrBtn = container.querySelector('#consult-calm-audio-btn');
      if (hdrBtn) {
        hdrBtn.classList.toggle('active', !wasPlaying);
        hdrBtn.textContent = !wasPlaying ? '❚❚ Sonido calma' : '♪ Sonido calma';
      }
      renderMessages();
      showToast(wasPlaying ? 'Audio pausado' : 'Ambiente relajante activado');
    }
  });

  // Auto-grow composer
  inputEl.addEventListener('input', () => {
    inputEl.style.height = 'auto';
    inputEl.style.height = Math.min(inputEl.scrollHeight, 128) + 'px';
  });

  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      formEl.requestSubmit();
    }
  });

  async function handleSend(text) {
    const clean = String(text || '').trim();
    if (!clean || !state.activeSession) return;

    const optimisticUser = {
      id: 'temp-' + Date.now(),
      sender: 'user',
      text: clean,
      timestamp: new Date().toISOString()
    };
    state.activeSession.messages.push(optimisticUser);
    renderMessages();

    const inner = streamEl.querySelector('.consult-stream-inner');
    const typingNode = document.createElement('div');
    typingNode.className = 'consult-turn consult-turn--doc';
    typingNode.innerHTML = `
      <div class="consult-doc-label">Dra. Sofía está escribiendo…</div>
      <div class="consult-bubble consult-bubble--doc"><div class="typing-dots"><span></span><span></span><span></span></div></div>
    `;
    inner?.appendChild(typingNode);
    streamEl.scrollTop = streamEl.scrollHeight;

    inputEl.value = '';
    inputEl.style.height = 'auto';
    sendBtn.disabled = true;

    try {
      const res = await api.sendMessage(state.activeSession.id, {
        text: clean,
        shareLatestMood: true
      });

      state.activeSession = res.session;
      const idx = state.sessions.findIndex((s) => s.id === res.session.id);
      if (idx >= 0) {
        state.sessions[idx].title = res.session.title;
        state.sessions[idx].messageCount = res.session.messages.length;
      }
      renderChatView(container, ctx);
    } catch (err) {
      typingNode.remove();
      showToast(err.message);
      sendBtn.disabled = false;
    }
  }

  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    handleSend(inputEl.value);
  });

  if (isFreshSession && window.innerWidth > 768) {
    inputEl.focus();
  }
}
