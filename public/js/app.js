import { api } from './api.js';
import { initZenPondCanvas } from './zenCanvas.js';
import { soundEngine } from './soundEngine.js';
import { renderChatView } from './views/chatView.js';
import { renderJournalView } from './views/journalView.js';
import { renderExercisesView } from './views/exercisesView.js';
import { renderDirectoryView } from './views/directoryView.js';
import { renderNotificationsView } from './views/notificationsView.js';
import { renderAdminView } from './views/adminView.js';

const VIEW_TITLES = {
  chat: 'Motor de Atención Multiagente',
  journal: 'Diario Emocional',
  exercises: 'Ejercicios Guiados',
  directory: 'Psicólogos de Fundación Alma',
  notifications: 'Notificaciones y Seguimiento',
  admin: 'Panel Web Fundación Alma'
};

const state = {
  currentView: 'chat',
  user: null,
  notificationPrefs: null,
  notifications: [],
  agents: [],
  psychologists: [],
  crisisLines: [],
  aiStatus: null,
  driveStatus: null,
  sessions: [],
  activeSession: null,
  moods: [],
  exerciseCompletions: [],
  appointments: [],
  forcedAgentId: null,
  shareLatestMood: false,
  activeExerciseTab: 'breathing',
  directoryFilter: 'Todas'
};

const authScreen = document.getElementById('auth-screen');
const appShell = document.getElementById('app-shell');
const viewContainer = document.getElementById('view-container');
const mobileSubtitle = document.getElementById('mobile-view-subtitle');
const sosModal = document.getElementById('sos-modal');
const appModal = document.getElementById('app-modal');
const appModalContent = document.getElementById('app-modal-content');
const toastEl = document.getElementById('toast');

let toastTimer = null;

function showToast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 3400);
}

function updateEngineBadge() {
  const nameEl = document.getElementById('rail-engine-name');
  if (!nameEl) return;
  const p = state.aiStatus?.provider || 'demo';
  if (p === 'gemini') nameEl.textContent = `Google Gemini · ${state.aiStatus.geminiModel}`;
  else if (p === 'openai') nameEl.textContent = `OpenAI · ${state.aiStatus.openaiModel}`;
  else nameEl.textContent = 'Multiagente + Drive';
}

function updateUserDisplay() {
  const nameEl = document.getElementById('rail-user-name');
  const emailEl = document.getElementById('rail-user-email');
  if (nameEl) nameEl.textContent = state.user?.name || 'Usuario';
  if (emailEl) emailEl.textContent = state.user?.email || '';
}

function updateNotificationBadge() {
  const unread = (state.notifications || []).filter((n) => !n.read).length;
  const railBadge = document.getElementById('rail-notif-badge');
  const mobBadge = document.getElementById('mobile-notif-badge');
  [railBadge, mobBadge].forEach((el) => {
    if (!el) return;
    el.textContent = String(unread);
    el.hidden = unread === 0;
  });
}

function dispatchBrowserNotification(notif) {
  if (!notif || typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return;
  }
  const body = notif.scripture
    ? `${notif.body} (${notif.scripture.reference})`
    : notif.body;

  if (navigator.serviceWorker?.controller) {
    navigator.serviceWorker.ready
      .then((reg) =>
        reg.showNotification(notif.title, {
          body,
          icon: './assets/icon-192.png',
          badge: './assets/icon-192.png',
          tag: notif.id
        })
      )
      .catch(() => {});
  } else {
    try {
      new Notification(notif.title, { body, icon: './assets/icon-192.png' });
    } catch {
      // Fallback already handled via in-app toast & inbox
    }
  }
}

function renderSosLines() {
  const list = document.getElementById('sos-lines-list');
  if (!list) return;
  list.innerHTML = (state.crisisLines || [])
    .map(
      (line) => `
      <a class="crisis-line-card" href="tel:${encodeURIComponent(line.tel)}">
        <span class="crisis-line-country">${line.country}</span>
        <span class="crisis-line-service">${line.service}</span>
        <span class="crisis-line-phone">${line.phone}</span>
      </a>`
    )
    .join('');
}

function openSosModal() {
  renderSosLines();
  const feedback = document.getElementById('sos-escalate-feedback');
  if (feedback) feedback.hidden = true;
  sosModal.hidden = false;
}

function closeSosModal() {
  sosModal.hidden = true;
}

function openModal(html) {
  appModalContent.innerHTML = html;
  appModal.hidden = false;
}

function closeModal() {
  appModal.hidden = true;
  appModalContent.innerHTML = '';
}

function navigate(viewName) {
  const isAdmin = state.user?.role === 'admin';
  if (viewName === 'admin' && !isAdmin) viewName = 'chat';
  if (!VIEW_TITLES[viewName]) viewName = 'chat';
  state.currentView = viewName;

  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });

  if (mobileSubtitle) {
    mobileSubtitle.textContent = VIEW_TITLES[viewName];
  }

  const ctx = {
    state,
    navigate,
    openSosModal,
    openModal,
    closeModal,
    showToast,
    updateEngineBadge,
    updateNotificationBadge,
    dispatchBrowserNotification
  };

  const clinicalBanner = document.getElementById('clinical-banner');
  if (clinicalBanner && localStorage.getItem('alma_banner_dismissed') !== '1') {
    clinicalBanner.hidden = viewName === 'chat';
  }

  if (viewName === 'chat') renderChatView(viewContainer, ctx);
  else if (viewName === 'journal') renderJournalView(viewContainer, ctx);
  else if (viewName === 'exercises') renderExercisesView(viewContainer, ctx);
  else if (viewName === 'directory') renderDirectoryView(viewContainer, ctx);
  else if (viewName === 'notifications') renderNotificationsView(viewContainer, ctx);
  else if (viewName === 'admin') renderAdminView(viewContainer, ctx);
}

// --- AUTH SCREEN & HANAKURA ZEN LANDING WIRING ---
const registerForm = document.getElementById('register-form');
const loginForm = document.getElementById('login-form');
const registerError = document.getElementById('register-error');
const loginError = document.getElementById('login-error');
const zenHeadingText = document.getElementById('zen-heading-text');
const zenSubcopyText = document.getElementById('zen-subcopy-text');
const zenSwitchRegister = document.getElementById('zen-switch-register');
const zenSwitchLogin = document.getElementById('zen-switch-login');

let stopZenCanvas = null;
let zenSceneObserver = null;
let currentLandingScene = 'pond';

const SCENE_AUDIO_LABELS = {
  pond: 'Estanque al alba · Activo',
  pillars: 'Calma 432 Hz · Activo',
  stories: 'Armonía 528 Hz · Activo'
};

function updateZenAudioPill() {
  const pill = document.getElementById('zen-audio-toggle');
  const label = document.getElementById('zen-audio-label');
  if (!pill || !label) return;
  const active = soundEngine.getState().currentId === 'zenGarden';
  pill.classList.toggle('playing', active);
  pill.setAttribute('aria-pressed', active ? 'true' : 'false');
  label.textContent = active
    ? SCENE_AUDIO_LABELS[currentLandingScene] || 'Sonido zen · Activo'
    : 'Sonido del estanque · Activar';
}

function toggleLandingZenAudio(forceStart = false) {
  const isZenPlaying = soundEngine.getState().currentId === 'zenGarden';
  if (isZenPlaying && !forceStart) {
    soundEngine.stop();
  } else if (!isZenPlaying) {
    soundEngine.play('zenGarden');
    soundEngine.setLandingScene(currentLandingScene);
  }
  updateZenAudioPill();
}

document.getElementById('zen-audio-toggle')?.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleLandingZenAudio(false);
});

function ensureZenCanvasActive() {
  if (!stopZenCanvas) {
    const canvas = document.getElementById('zen-pond-canvas');
    if (canvas) {
      stopZenCanvas = initZenPondCanvas(canvas, {
        onPondInteract: ({ strong }) => {
          const isZenPlaying = soundEngine.getState().currentId === 'zenGarden';
          if (strong) {
            if (!isZenPlaying) {
              toggleLandingZenAudio(true);
            }
            soundEngine.playWaterDrop(true);
          } else if (isZenPlaying) {
            soundEngine.playWaterDrop(false);
          }
        }
      });
    }
  }

  if (!zenSceneObserver && typeof IntersectionObserver !== 'undefined') {
    const sceneMap = [
      { id: 'inicio', key: 'pond' },
      { id: 'como-acompanamos', key: 'pillars' },
      { id: 'historias', key: 'stories' }
    ];
    zenSceneObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.35) {
            const found = sceneMap.find((s) => s.id === entry.target.id);
            if (found && found.key !== currentLandingScene) {
              currentLandingScene = found.key;
              soundEngine.setLandingScene(currentLandingScene);
              updateZenAudioPill();
            }
          }
        }
      },
      { threshold: [0.35, 0.6] }
    );
    for (const s of sceneMap) {
      const el = document.getElementById(s.id);
      if (el) zenSceneObserver.observe(el);
    }
  }

  updateZenAudioPill();
}

function teardownZenCanvas() {
  if (stopZenCanvas) {
    stopZenCanvas();
    stopZenCanvas = null;
  }
  if (zenSceneObserver) {
    zenSceneObserver.disconnect();
    zenSceneObserver = null;
  }
  if (soundEngine.getState().currentId === 'zenGarden') {
    soundEngine.stop();
  }
  updateZenAudioPill();
}

function switchAuthMode(mode) {
  const isRegister = mode === 'register';
  registerForm.hidden = !isRegister;
  loginForm.hidden = isRegister;
  if (zenSwitchRegister) zenSwitchRegister.hidden = !isRegister;
  if (zenSwitchLogin) zenSwitchLogin.hidden = isRegister;
  if (zenHeadingText) zenHeadingText.textContent = isRegister ? 'Crear cuenta' : 'Iniciar sesión';
  if (zenSubcopyText) {
    zenSubcopyText.textContent = isRegister
      ? 'Crea tu espacio confidencial y encuentra una forma más serena de atravesar cada día.'
      : 'Bienvenido de vuelta. Tu espacio confidencial de Fundación Alma te espera.';
  }
  registerError.hidden = true;
  loginError.hidden = true;
}

function goToAuthSection(mode) {
  switchAuthMode(mode);
  const target = document.getElementById('inicio');
  target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  setTimeout(() => {
    const focusEl = document.getElementById(mode === 'login' ? 'login-email' : 'reg-name');
    focusEl?.focus({ preventScroll: true });
  }, 420);
}

document.querySelectorAll('[data-auth-mode]').forEach((tab) => {
  tab.addEventListener('click', () => switchAuthMode(tab.dataset.authMode));
});

document.getElementById('bottom-go-register')?.addEventListener('click', () => goToAuthSection('register'));
document.getElementById('landing-nav-sos')?.addEventListener('click', openSosModal);
document.getElementById('footer-sos-btn')?.addEventListener('click', openSosModal);

document.querySelectorAll('[data-toggle-pass]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.togglePass);
    if (!input) return;
    const isPass = input.type === 'password';
    input.type = isPass ? 'text' : 'password';
    btn.textContent = isPass ? 'Ocultar' : 'Ver';
  });
});

registerForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  registerError.hidden = true;

  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const confirm = document.getElementById('reg-password-confirm').value;

  if (password !== confirm) {
    registerError.textContent = 'Las contraseñas no coinciden. Verifica e intenta de nuevo.';
    registerError.hidden = false;
    return;
  }

  const btn = document.getElementById('register-submit-btn');
  btn.disabled = true;
  btn.textContent = 'Creando cuenta y respaldando en Drive…';

  try {
    const res = await api.register({ name, email, password });
    registerForm.reset();
    await loadBootstrapAndRender();
    showToast(
      res.driveSynced
        ? `¡Bienvenido(a) a Fundación Alma! Cuenta respaldada en Google Drive.`
        : `¡Bienvenido(a) a Fundación Alma!`
    );
  } catch (err) {
    registerError.textContent = err.message;
    registerError.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Crear mi cuenta confidencial';
  }
});

loginForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.hidden = true;

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const btn = document.getElementById('login-submit-btn');
  btn.disabled = true;
  btn.textContent = 'Ingresando…';

  try {
    await api.login({ email, password });
    loginForm.reset();
    await loadBootstrapAndRender();
    showToast('Sesión iniciada correctamente');
  } catch (err) {
    loginError.textContent = err.message;
    loginError.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Ingresar a Fundación Alma';
  }
});

async function handleLogout() {
  try {
    await api.logout();
    state.user = null;
    state.sessions = [];
    state.activeSession = null;
    state.notifications = [];
    appShell.hidden = true;
    authScreen.hidden = false;
    switchAuthMode('register');
    requestAnimationFrame(() => ensureZenCanvasActive());
    showToast('Sesión cerrada de forma segura');
  } catch (err) {
    showToast(err.message);
  }
}

document.getElementById('rail-logout-btn')?.addEventListener('click', handleLogout);
document.getElementById('mobile-logout-btn')?.addEventListener('click', handleLogout);

// Wire navigation buttons
document.querySelectorAll('[data-view]').forEach((btn) => {
  btn.addEventListener('click', () => navigate(btn.dataset.view));
});

// Wire SOS buttons & modal (accessible both logged-out and logged-in!)
document.getElementById('auth-sos-btn')?.addEventListener('click', openSosModal);
document.getElementById('rail-sos-btn')?.addEventListener('click', openSosModal);
document.getElementById('mobile-sos-btn')?.addEventListener('click', openSosModal);
document.getElementById('close-sos-modal')?.addEventListener('click', closeSosModal);

sosModal.addEventListener('click', (e) => {
  if (e.target === sosModal) closeSosModal();
});
appModal.addEventListener('click', (e) => {
  if (e.target === appModal) closeModal();
});

// SOS priority human callback form
document.getElementById('sos-escalate-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('sos-contact-input');
  const submitBtn = document.getElementById('sos-escalate-submit');
  const feedback = document.getElementById('sos-escalate-feedback');

  submitBtn.disabled = true;
  try {
    const res = await api.escalateCrisis({
      phoneOrContact: input.value.trim(),
      note: 'Solicitud de contacto prioritario desde botón SOS de Fundación Alma.'
    });
    feedback.textContent = `${res.message} (Código de guardia: ${res.alert.code})`;
    feedback.hidden = false;
    input.value = '';
    showToast('Alerta prioritaria enviada al equipo de guardia');
  } catch (err) {
    showToast(err.message);
  } finally {
    submitBtn.disabled = false;
  }
});

// Dismissible clinical notice banner
const banner = document.getElementById('clinical-banner');
if (localStorage.getItem('alma_banner_dismissed') === '1' && banner) {
  banner.hidden = true;
}
document.getElementById('dismiss-banner-btn')?.addEventListener('click', () => {
  if (banner) banner.hidden = true;
  localStorage.setItem('alma_banner_dismissed', '1');
});

// PWA Install Prompt
let deferredInstallPrompt = null;
const installBtn = document.getElementById('install-pwa-btn');
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (installBtn) installBtn.hidden = false;
});
installBtn?.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installBtn.hidden = true;
});

// Service Worker registration
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

async function loadBootstrapAndRender() {
  const data = await api.bootstrap();
  state.user = data.user || null;
  state.notificationPrefs = data.notificationPrefs || null;
  state.notifications = data.notifications || [];
  state.agents = data.agents || [];
  state.psychologists = data.psychologists || [];
  state.crisisLines = data.crisisLines || [];
  state.aiStatus = data.aiStatus || null;
  state.driveStatus = data.driveStatus || null;
  state.sessions = data.sessions || [];
  state.activeSession = data.activeSession || null;
  state.moods = data.moods || [];
  state.exerciseCompletions = data.exerciseCompletions || [];
  state.appointments = data.appointments || [];

  if (!state.user) {
    appShell.hidden = true;
    authScreen.hidden = false;
    requestAnimationFrame(() => ensureZenCanvasActive());
    return;
  }

  teardownZenCanvas();
  authScreen.hidden = true;
  appShell.hidden = false;

  const isAdmin = state.user.role === 'admin';
  const adminDivider = document.getElementById('rail-admin-divider');
  const railAdminBtn = document.getElementById('rail-nav-admin');
  const mobAdminBtn = document.getElementById('mob-nav-admin');
  const mobNotifBtn = document.getElementById('mob-nav-notifications');
  if (adminDivider) adminDivider.hidden = !isAdmin;
  if (railAdminBtn) railAdminBtn.hidden = !isAdmin;
  if (mobAdminBtn) mobAdminBtn.hidden = !isAdmin;
  if (mobNotifBtn) mobNotifBtn.hidden = isAdmin;

  updateUserDisplay();
  updateEngineBadge();
  updateNotificationBadge();
  navigate(isAdmin ? 'admin' : 'chat');
}

loadBootstrapAndRender().catch((err) => {
  authScreen.hidden = true;
  appShell.hidden = false;
  viewContainer.innerHTML = `
    <div class="surface-card">
      <h1>No pudimos conectar con el motor de Fundación Alma</h1>
      <p class="page-lead" style="margin-top:8px;">${err.message}</p>
    </div>
  `;
});
