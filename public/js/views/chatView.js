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

const CASE_SEGMENTS = [
  {
    id: 'auto',
    label: 'Conversación fluida',
    agentId: null,
    dot: '#255346',
    prompts: [
      'Estoy pasando por alto estrés y ansiedad, me cuesta descansar',
      'Llevo días con mucha tristeza y siento síntomas de depresión',
      'Últimamente discutimos mucho con mi pareja y siento que no me escucha',
      'No puedo dejar de pensar en que todo saldrá mal'
    ]
  },
  {
    id: 'anxiety',
    label: 'Ansiedad y Estrés',
    agentId: 'anxiety',
    dot: '#3B6E8C',
    prompts: [
      'Siento el pecho apretado y necesito calmar la ansiedad ahora',
      'No puedo dormir porque mi cabeza no para de pensar',
      'Estoy agotado por el estrés del trabajo y no sé por dónde empezar'
    ]
  },
  {
    id: 'sadness',
    label: 'Tristeza y Depresión',
    agentId: 'empathy',
    dot: '#6B5B7B',
    prompts: [
      'Llevo varios días sin ganas de nada y con mucha tristeza',
      'Me siento solo incluso cuando estoy rodeado de personas',
      'Estoy atravesando una pérdida difícil y necesito desahogarme'
    ]
  },
  {
    id: 'relationships',
    label: 'Vínculos y Decisiones',
    agentId: 'empathy',
    dot: '#9A3B5D',
    prompts: [
      'Últimamente discutimos mucho con mi pareja y siento distancia',
      'Me cuesta poner límites sanos sin sentir culpa después',
      'Tengo que tomar una decisión importante y me siento bloqueado'
    ]
  },
  {
    id: 'cbt',
    label: 'Claridad Mental (TCC)',
    agentId: 'cbt',
    dot: '#A6633C',
    prompts: [
      'Siento mucha culpa por un error y no dejo de repetirlo en mi mente',
      'Siempre pienso que va a pasar lo peor y quiero ordenar mis ideas',
      'Quiero trabajar un pensamiento automático que me quita la paz'
    ]
  }
];

export function renderChatView(container, ctx) {
  const { state, navigate, openSosModal, showToast } = ctx;
  const session = state.activeSession;
  const agents = state.agents || [];
  const activeAgent =
    agents.find((a) => a.id === session?.activeAgentId) || agents[0];

  const activeSegmentId = state.activeCaseSegment || 'auto';
  const activeSegment = CASE_SEGMENTS.find((s) => s.id === activeSegmentId) || CASE_SEGMENTS[0];
  const audioState = soundEngine.getState();

  container.classList.add('view-container--chat');

  const agentInitial = (activeAgent?.name || 'S').slice(0, 1);

  container.innerHTML = `
    <section class="chat-layout" aria-label="Atención psicológica multiagente">
      <header class="chat-top-bar">
        <div class="active-agent-summary">
          <div class="agent-avatar" style="background:${esc(activeAgent?.badgeColor || '#2F5D50')}">
            ${esc(agentInitial)}
          </div>
          <div>
            <h1 class="active-agent-title" id="active-agent-name">${esc(activeAgent?.name || 'Sofía')} · ${esc(activeAgent?.role || 'Recepción')}</h1>
            <div class="active-agent-role" id="active-agent-desc">${esc(activeAgent?.description || '')}</div>
          </div>
        </div>

        <div class="chat-top-controls">
          <select id="session-switcher" class="select-input" style="width:auto; padding:6px 10px; font-size:0.8rem;" aria-label="Cambiar conversación">
            ${state.sessions
              .map(
                (s) =>
                  `<option value="${esc(s.id)}" ${s.id === session?.id ? 'selected' : ''}>${esc(
                    s.title
                  )}</option>`
              )
              .join('')}
          </select>
          <button class="btn btn--secondary btn--sm" id="new-chat-btn" type="button">+ Nueva charla</button>
        </div>
      </header>

      <!-- Case Segments Selector -->
      <div class="agent-strip" role="group" aria-label="Segmentos de acompañamiento por caso">
        ${CASE_SEGMENTS.map(
          (seg) => `
          <button class="agent-chip ${activeSegmentId === seg.id ? 'active' : ''}" data-segment-select="${esc(seg.id)}" type="button">
            <span class="agent-dot" style="background:${esc(seg.dot)}"></span>
            ${esc(seg.label)}
          </button>`
        ).join('')}
      </div>

      <!-- Persistent Ambient Audio Mini-Bar when a nature sound or calming frequency is playing -->
      <div class="chat-audio-bar" id="chat-audio-bar" ${audioState.isPlaying ? '' : 'hidden'}>
        <div style="display:flex; align-items:center; gap:8px; min-width:0;">
          <span class="sound-wave-dot" aria-hidden="true"></span>
          <span style="font-size:0.8rem; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" id="chat-audio-title">
            ${audioState.currentTrack ? esc(audioState.currentTrack.title) : ''}
          </span>
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <input type="range" id="chat-audio-vol" min="0.05" max="0.9" step="0.05" value="${audioState.volume}" style="width:74px;" aria-label="Volumen de sonido relajante" />
          <button class="btn btn--secondary btn--sm" id="chat-audio-stop" type="button">Pausar</button>
        </div>
      </div>

      <div class="chat-messages" id="chat-messages-stream"></div>

      ${
        (session?.messages?.length || 0) <= 2
          ? `
        <div class="starter-prompts" id="starter-prompts">
          ${activeSegment.prompts
            .map(
              (p) => `<button class="starter-chip" type="button" data-prompt="${esc(p)}">${esc(p)}</button>`
            )
            .join('')}
        </div>`
          : ''
      }

      <div class="chat-composer-wrap">
        <div class="composer-meta-row">
          <label class="mood-share-toggle">
            <input type="checkbox" id="share-mood-checkbox" ${state.shareLatestMood ? 'checked' : ''} />
            <span>Compartir mi último registro de ánimo${
              state.moods[0] ? ` (${esc(state.moods[0].label)})` : ''
            }</span>
          </label>
          <span id="chat-provider-pill">Motor: ${
            state.aiStatus?.provider === 'gemini'
              ? 'Google Gemini'
              : state.aiStatus?.provider === 'openai'
              ? 'OpenAI'
              : 'Clínico Integrado'
          }</span>
        </div>

        <form id="chat-form" class="chat-form">
          <textarea
            id="chat-input"
            class="chat-input"
            rows="1"
            placeholder="Cuéntame cómo te sientes hoy… todo fluye a tu ritmo"
            aria-label="Escribe tu mensaje"
          ></textarea>
          <button class="btn btn--primary chat-send-btn" id="chat-send-btn" type="submit">
            Enviar
          </button>
        </form>
      </div>
    </section>
  `;

  const streamEl = container.querySelector('#chat-messages-stream');
  const inputEl = container.querySelector('#chat-input');
  const formEl = container.querySelector('#chat-form');
  const sendBtn = container.querySelector('#chat-send-btn');

  function syncAudioBar() {
    const st = soundEngine.getState();
    const bar = container.querySelector('#chat-audio-bar');
    const title = container.querySelector('#chat-audio-title');
    if (bar) bar.hidden = !st.isPlaying;
    if (title && st.currentTrack) title.textContent = st.currentTrack.title;
    container.querySelectorAll('[data-play-sound]').forEach((btn) => {
      const playingThis = st.currentId === btn.dataset.playSound;
      btn.textContent = playingThis ? 'Pausar sonido' : 'Escuchar ahora';
    });
  }

  function renderMessages() {
    const msgs = state.activeSession?.messages || [];
    const currentSoundId = soundEngine.getState().currentId;

    streamEl.innerHTML = msgs
      .map((m) => {
        if (m.sender === 'user') {
          return `
            <div class="msg-row msg-row--user">
              <div class="msg-meta"><span>Tú</span> · <span>${formatTime(m.timestamp)}</span></div>
              <div class="msg-bubble">${formatMessageText(m.text)}</div>
            </div>
          `;
        }

        const isCrisis = m.agentId === 'crisis' || m.uiActions?.showCrisisCard;
        const handoffHtml = m.handoffFrom
          ? `<div class="handoff-divider"><span class="handoff-pill">Acompañamiento conectado → ${esc(
              m.agentName
            )} (${esc(m.agentRole)})</span></div>`
          : '';

        let actionsHtml = '';
        const actions = [];

        if (isCrisis) {
          actions.push(`
            <div class="inline-action-card inline-action-card--crisis">
              <div>
                <div class="inline-action-title">Atención inmediata y líneas gratuitas 24/7</div>
                <div class="inline-action-sub">Conecta ahora con una persona real o solicita devolución urgente de Fundación Alma.</div>
              </div>
              <div class="crisis-card-actions">
                <button class="btn btn--crisis btn--sm" type="button" data-open-sos="true">Ver líneas de emergencia y guardia</button>
                <button class="btn btn--secondary btn--sm" type="button" data-go-directory="true">Ver psicólogos de guardia</button>
              </div>
            </div>
          `);
        }

        if (m.uiActions?.scriptureCard) {
          const sc = m.uiActions.scriptureCard;
          actions.push(`
            <div class="scripture-card">
              <div class="scripture-kicker">Palabra de aliento · ${esc(sc.reference)}</div>
              <div class="scripture-text">${esc(sc.text)}</div>
              ${sc.reflection ? `<div class="scripture-note">${esc(sc.reflection)}</div>` : ''}
            </div>
          `);
        }

        if (m.uiActions?.recommendedExercise) {
          const ex = m.uiActions.recommendedExercise;
          actions.push(`
            <div class="inline-action-card inline-action-card--exercise">
              <div>
                <div class="inline-action-title">${esc(ex.title)} · ${esc(ex.duration)}</div>
                <div class="inline-action-sub">${esc(ex.subtitle)}</div>
              </div>
              <button class="btn btn--primary btn--sm" type="button" data-launch-exercise="${esc(ex.id)}">
                Iniciar ahora
              </button>
            </div>
          `);
        }

        if (m.uiActions?.recommendedSoundscape) {
          const snd = m.uiActions.recommendedSoundscape;
          const isThisPlaying = currentSoundId === snd.id;
          actions.push(`
            <div class="inline-action-card inline-action-card--sound">
              <div>
                <div class="inline-action-title">${esc(snd.title)} · ${esc(snd.category)}</div>
                <div class="inline-action-sub">${esc(snd.subtitle)}</div>
              </div>
              <button class="btn btn--secondary btn--sm" type="button" data-play-sound="${esc(snd.id)}">
                ${isThisPlaying ? 'Pausar sonido' : 'Escuchar ahora'}
              </button>
            </div>
          `);
        }

        if (m.uiActions?.offerHumanReferral && !isCrisis) {
          actions.push(`
            <div class="inline-action-card inline-action-card--human">
              <div>
                <div class="inline-action-title">¿Deseas acompañamiento de un psicólogo humano?</div>
                <div class="inline-action-sub">Puedes agendar en Fundación Alma y elegir compartir un resumen anónimo.</div>
              </div>
              <button class="btn btn--warm btn--sm" type="button" data-go-directory="true">
                Agendar cita
              </button>
            </div>
          `);
        }

        if (actions.length) {
          actionsHtml = `<div class="chat-action-stack">${actions.join('')}</div>`;
        }

        return `
          ${handoffHtml}
          <div class="msg-row msg-row--agent ${isCrisis ? 'msg-row--crisis' : ''}">
            <div class="msg-meta">
              <span class="msg-agent-tag">${esc(m.agentName || 'Fundación Alma')}</span>
              <span>· ${esc(m.agentRole || 'Agente IA')} · ${formatTime(m.timestamp)}</span>
            </div>
            <div class="msg-bubble">${formatMessageText(m.text)}</div>
            ${actionsHtml}
          </div>
        `;
      })
      .join('');

    streamEl.scrollTop = streamEl.scrollHeight;
  }

  renderMessages();

  // Audio bar controls
  container.querySelector('#chat-audio-stop')?.addEventListener('click', () => {
    soundEngine.stop();
    syncAudioBar();
  });
  container.querySelector('#chat-audio-vol')?.addEventListener('input', (e) => {
    soundEngine.setVolume(e.target.value);
  });

  // Wire inline action cards via event delegation
  streamEl.addEventListener('click', (e) => {
    const sosBtn = e.target.closest('[data-open-sos]');
    if (sosBtn) return openSosModal();

    const dirBtn = e.target.closest('[data-go-directory]');
    if (dirBtn) return navigate('directory');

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
      syncAudioBar();
      showToast(wasPlaying ? 'Sonido relajante pausado' : 'Reproduciendo ambiente de calma mientras conversamos');
    }
  });

  // Auto-grow textarea
  inputEl.addEventListener('input', () => {
    inputEl.style.height = 'auto';
    inputEl.style.height = Math.min(inputEl.scrollHeight, 132) + 'px';
  });

  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      formEl.requestSubmit();
    }
  });

  container.querySelector('#share-mood-checkbox')?.addEventListener('change', (e) => {
    state.shareLatestMood = e.target.checked;
  });

  // Case segments switcher
  container.querySelectorAll('[data-segment-select]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const seg = CASE_SEGMENTS.find((s) => s.id === btn.dataset.segmentSelect) || CASE_SEGMENTS[0];
      state.activeCaseSegment = seg.id;
      state.forcedAgentId = seg.agentId;
      renderChatView(container, ctx);
      showToast(`Segmento activo: ${seg.label}`);
    });
  });

  // Session switcher
  container.querySelector('#session-switcher')?.addEventListener('change', async (e) => {
    try {
      const loaded = await api.getSession(e.target.value);
      state.activeSession = loaded;
      renderChatView(container, ctx);
    } catch (err) {
      showToast(err.message);
    }
  });

  // New chat button
  container.querySelector('#new-chat-btn')?.addEventListener('click', async () => {
    try {
      const created = await api.createSession({ agentId: state.forcedAgentId || 'triage' });
      state.sessions.unshift({
        id: created.id,
        title: created.title,
        activeAgentId: created.activeAgentId,
        updatedAt: created.updatedAt,
        messageCount: created.messages.length,
        highestRisk: created.highestRisk
      });
      state.activeSession = created;
      renderChatView(container, ctx);
      showToast('Nueva conversación confidencial iniciada');
    } catch (err) {
      showToast(err.message);
    }
  });

  // Starter prompt chips
  container.querySelectorAll('[data-prompt]').forEach((chip) => {
    chip.addEventListener('click', () => {
      inputEl.value = chip.dataset.prompt;
      formEl.requestSubmit();
    });
  });

  async function handleSend(text) {
    if (!text.trim() || !state.activeSession) return;

    const optimisticUser = {
      id: 'temp-' + Date.now(),
      sender: 'user',
      text,
      timestamp: new Date().toISOString()
    };
    state.activeSession.messages.push(optimisticUser);
    renderMessages();

    const starterEl = container.querySelector('#starter-prompts');
    if (starterEl) starterEl.remove();

    const typingNode = document.createElement('div');
    typingNode.className = 'msg-row msg-row--agent';
    typingNode.id = 'typing-indicator';
    typingNode.innerHTML = `
      <div class="msg-meta"><span class="msg-agent-tag">Fundación Alma</span> · escuchando y preparando tu respuesta…</div>
      <div class="msg-bubble"><div class="typing-dots"><span></span><span></span><span></span></div></div>
    `;
    streamEl.appendChild(typingNode);
    streamEl.scrollTop = streamEl.scrollHeight;

    inputEl.value = '';
    inputEl.style.height = 'auto';
    sendBtn.disabled = true;

    try {
      const res = await api.sendMessage(state.activeSession.id, {
        text,
        forcedAgentId: state.forcedAgentId,
        shareLatestMood: state.shareLatestMood
      });

      state.activeSession = res.session;
      const idx = state.sessions.findIndex((s) => s.id === res.session.id);
      if (idx >= 0) {
        state.sessions[idx].title = res.session.title;
        state.sessions[idx].activeAgentId = res.session.activeAgentId;
      }

      if (res.fallbackReason) {
        showToast(res.fallbackReason);
      } else if (res.handoffOccurred && res.activeAgent) {
        showToast(`Conectado con ${res.activeAgent.name} (${res.activeAgent.role})`);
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
    handleSend(inputEl.value.trim());
  });
}
