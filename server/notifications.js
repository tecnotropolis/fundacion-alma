import crypto from 'crypto';
import { pickRelevantScripture } from './agents/scriptureLibrary.js';

export const DEFAULT_NOTIFICATION_PREFS = {
  enabled: true,
  frequency: 'inteligente', // inteligente | diaria | cada_6h | cada_24h
  preferredTime: '09:00',
  includeSpiritualReflections: true
};

export function getUserNotificationPrefs(user) {
  return {
    ...DEFAULT_NOTIFICATION_PREFS,
    ...(user?.notificationPrefs || {})
  };
}

export function buildAdaptiveCheckIn({ user, latestMood, latestSession }) {
  const firstName = (user?.name || '').trim().split(/\s+/)[0] || 'hola';
  const prefs = getUserNotificationPrefs(user);
  const signals = latestSession?.signals || [];
  const moodKey = latestMood?.key || '';

  let title = `¿Cómo estás hoy, ${firstName}?`;
  let body =
    'Pasaba a saludarte desde Fundación Alma. Tómate un minuto para registrar cómo te sientes hoy o conversar si necesitas apoyo.';
  let tone = 'general';
  let suggestedAgent = 'triage';
  let suggestedIntervalHours = 24;

  if (moodKey === 'abrumado' || moodKey === 'agotado' || signals.includes('ansiedad_estres')) {
    title = `Pausa breve para ti, ${firstName}`;
    body =
      'Notamos que recientemente pasaste por momentos de alto estrés o agotamiento. ¿Cómo está tu cuerpo y tu respiración ahora mismo?';
    tone = 'stress';
    suggestedAgent = 'anxiety';
    suggestedIntervalHours = 6;
  } else if (signals.includes('tristeza_escucha') || latestSession?.highestRisk === 'moderate') {
    title = `Fundación Alma está contigo, ${firstName}`;
    body =
      'Queremos saber cómo has seguido después de nuestra última charla. No tienes que llevar el peso de estos días a solas.';
    tone = 'sadness';
    suggestedAgent = 'empathy';
    suggestedIntervalHours = 8;
  } else if (signals.includes('pensamientos_tcc')) {
    title = `Un momento de claridad, ${firstName}`;
    body =
      '¿Cómo han estado tus pensamientos hoy? Si algo te sigue dando vueltas, podemos ordenarlo juntos en un par de minutos.';
    tone = 'cbt';
    suggestedAgent = 'cbt';
    suggestedIntervalHours = 12;
  }

  let scripture = null;
  if (prefs.includeSpiritualReflections) {
    scripture = pickRelevantScripture({
      agentId: suggestedAgent,
      userText: tone === 'stress' ? 'estres agotado' : tone === 'sadness' ? 'triste depresion' : 'ansiedad',
      detectedSignals: signals
    });
  }

  if (prefs.frequency === 'cada_6h') suggestedIntervalHours = 6;
  else if (prefs.frequency === 'diaria' || prefs.frequency === 'cada_24h') suggestedIntervalHours = 24;

  return {
    id: 'notif-' + crypto.randomUUID().slice(0, 8),
    userId: user.id,
    title,
    body,
    tone,
    suggestedAgent,
    suggestedIntervalHours,
    scripture,
    read: false,
    createdAt: new Date().toISOString()
  };
}
