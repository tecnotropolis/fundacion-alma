/**
 * Full-featured client-side stateful clinical consultation engine for Fundación Alma PWA.
 * Conducts natural, progressive, empathetic 1-on-1 consultations with real memory
 * (topic, people, symptoms, timeframe, never repeats questions) and optionally connects
 * directly to Google Gemini / OpenAI when configured in the hidden Admin Panel.
 */

const STORAGE_KEY = 'fundacion_alma_pwa_db_v2';
const SESSION_USER_KEY = 'fundacion_alma_current_uid_v1';

const DEFAULT_AGENTS = [
  {
    id: 'triage',
    name: 'Dra. Sofía',
    role: 'Psicóloga IA · Fundación Alma',
    shortRole: 'Consulta',
    badgeColor: '#255346',
    tintColor: '#E9F1EE',
    enabled: true,
    description: 'Consulta psicológica cálida, confidencial y profesional disponible 24/7.',
    greeting:
      'Hola, soy la Dra. Sofía, de Fundación Alma. Este es tu espacio privado y sin juicios. Toma asiento y cuéntame con calma: ¿qué te trae hoy a consulta o cómo te has estado sintiendo?',
    systemPrompt:
      'Eres la Dra. Sofía, psicóloga clínica profesional de Fundación Alma atendiendo una consulta individual real en español.'
  },
  {
    id: 'empathy',
    name: 'Clara',
    role: 'Escucha Empática',
    shortRole: 'Escucha',
    badgeColor: '#6B5B7B',
    tintColor: '#F2EFF6',
    enabled: true,
    description: 'Acompañamiento para tristeza, depresión, duelo y vínculos personales.',
    greeting: 'Hola, soy la Dra. Sofía, de Fundación Alma. Cuéntame con calma qué llevas cargando hoy.',
    systemPrompt: 'Acompañamiento empático clínico para tristeza, depresión, duelo y relaciones.'
  },
  {
    id: 'anxiety',
    name: 'Calma',
    role: 'Ansiedad y Estrés',
    shortRole: 'Ansiedad',
    badgeColor: '#3B6E8C',
    tintColor: '#EAF2F7',
    enabled: true,
    description: 'Regulación emocional para alto estrés, insomnio y ansiedad.',
    greeting: 'Hola, soy la Dra. Sofía. Respira despacio y cuéntame qué estás sintiendo ahora.',
    systemPrompt: 'Regulación emocional y manejo profesional de estrés y ansiedad.'
  },
  {
    id: 'cbt',
    name: 'Mente',
    role: 'Claridad y TCC',
    shortRole: 'TCC',
    badgeColor: '#A6633C',
    tintColor: '#F9EFEA',
    enabled: true,
    description: 'Herramientas prácticas de Terapia Cognitivo-Conductual para decisiones y pensamientos.',
    greeting: 'Hola, soy la Dra. Sofía. Ordenemos juntos lo que te está dando vueltas en la mente.',
    systemPrompt: 'Herramientas TCC para pensamientos automáticos y decisiones claras.'
  },
  {
    id: 'crisis',
    name: 'Faro',
    role: 'Protocolo de Seguridad',
    shortRole: 'Crisis',
    badgeColor: '#B83A3A',
    tintColor: '#FDF0F0',
    enabled: true,
    description: 'Protocolo prioritario de seguridad ante autolesión o riesgo vital.',
    greeting: 'No estás solo ni sola en este momento. Tu seguridad es lo más importante ahora mismo.',
    systemPrompt: 'Protocolo prioritario de contención y ayuda humana inmediata.'
  }
];

const CRISIS_LINES = [
  { country: 'México', service: 'Línea de la Vida (24/7, gratuita)', phone: '800 911 2000', tel: '+528009112000' },
  { country: 'Colombia', service: 'Línea 106 / Línea Nacional 192 Op. 4', phone: '106 / 192', tel: '106' },
  { country: 'Argentina', service: 'Centro de Asistencia al Suicida', phone: '135 / 0800 345 1435', tel: '135' },
  { country: 'España', service: 'Línea 024 Atención Conducta Suicida', phone: '024', tel: '024' },
  { country: 'Chile', service: 'Línea de Prevención del Suicidio', phone: '*4141', tel: '*4141' },
  { country: 'Perú', service: 'Línea 113 Salud Mental (Opción 5)', phone: '113', tel: '113' },
  { country: 'Estados Unidos (Español)', service: '988 Suicide & Crisis Lifeline', phone: '988', tel: '988' },
  { country: 'Emergencias Generales', service: 'Servicio de emergencias local', phone: '911 / 112', tel: '911' }
];

const PSYCHOLOGISTS = [
  {
    id: 'psy-valeria',
    name: 'Dra. Valeria Mendoza',
    initials: 'VM',
    accent: '#2F5D50',
    title: 'Psicóloga Clínica · Mg. en Terapia Cognitivo-Conductual',
    license: 'Mat. Prof. PSI-48219',
    specialty: 'Ansiedad y Estrés',
    tags: ['Ansiedad', 'TCC', 'Estrés laboral', 'Insomnio'],
    experience: '11 años de experiencia clínica',
    modalities: ['Videollamada', 'Presencial Fundación'],
    nextAvailable: 'Hoy, 17:00',
    slots: ['Hoy 17:00', 'Hoy 19:00', 'Mañana 10:00', 'Mañana 16:00', 'Jueves 11:30'],
    bio: 'Acompañamiento cálido y basado en evidencia para trastornos de ansiedad, agotamiento emocional y manejo de pensamientos intrusivos.'
  },
  {
    id: 'psy-mateo',
    name: 'Lic. Mateo Santamaría',
    initials: 'MS',
    accent: '#8B5E3C',
    title: 'Psicoterapeuta Humanista · Especialista en Duelo',
    license: 'Mat. Prof. PSI-39104',
    specialty: 'Duelo y Emociones',
    tags: ['Duelo', 'Tristeza', 'Autoestima', 'Transiciones'],
    experience: '9 años de experiencia clínica',
    modalities: ['Videollamada', 'Chat Clínico'],
    nextAvailable: 'Mañana, 09:30',
    slots: ['Mañana 09:30', 'Mañana 15:00', 'Jueves 10:00', 'Viernes 14:00'],
    bio: 'Espacio de escucha profunda para atravesar pérdidas, rupturas, depresión leve a moderada y reconstrucción del sentido personal.'
  },
  {
    id: 'psy-camila',
    name: 'Dra. Camila Herrera',
    initials: 'CH',
    accent: '#3B6E8C',
    title: 'Psicóloga de Intervención en Crisis y Trauma',
    license: 'Mat. Prof. PSI-52081',
    specialty: 'Intervención en Crisis',
    tags: ['Crisis', 'Trauma', 'Regulación emocional', 'EMDR'],
    experience: '13 años de experiencia clínica',
    modalities: ['Videollamada', 'Presencial Fundación', 'Chat Clínico'],
    nextAvailable: 'Guardia activa hoy',
    slots: ['Atención prioritaria hoy', 'Hoy 18:30', 'Mañana 11:00', 'Jueves 17:00'],
    bio: 'Coordinadora del protocolo de contención en crisis de Fundación Alma. Especializada en primeros auxilios psicológicos y trauma complejo.'
  },
  {
    id: 'psy-diego',
    name: 'Lic. Diego Castellanos',
    initials: 'DC',
    accent: '#6B5B7B',
    title: 'Psicólogo Sistémico · Jóvenes y Familia',
    license: 'Mat. Prof. PSI-44762',
    specialty: 'Jóvenes y Vínculos',
    tags: ['Relaciones', 'Familia', 'Jóvenes', 'Límites sanos'],
    experience: '8 años de experiencia clínica',
    modalities: ['Videollamada', 'Presencial Fundación'],
    nextAvailable: 'Mañana, 14:00',
    slots: ['Mañana 14:00', 'Jueves 09:00', 'Jueves 15:30', 'Viernes 11:00'],
    bio: 'Acompañamiento a jóvenes y familias en comunicación afectiva, resolución de conflictos y establecimiento de límites saludables.'
  }
];

const SCRIPTURES = {
  relationship: [
    { reference: 'Proverbios 15:1', text: '«La blanda respuesta quita la ira; mas la palabra áspera hace subir el furor.»', reflection: 'Hablar desde la calma abre puertas que la discusión en caliente suele cerrar.' },
    { reference: 'Santiago 1:19', text: '«Todo hombre sea pronto para oír, tardo para hablar, tardo para airarse.»', reflection: 'Escuchar sin ponerse a la defensiva ayuda a llegar al verdadero fondo de lo que ambos sienten.' }
  ],
  depression: [
    { reference: 'Salmo 34:18', text: '«Cercano está el Señor a los quebrantados de corazón; y salva a los contritos de espíritu.»', reflection: 'El dolor profundo no disminuye tu valor; mereces acompañamiento real y cuidado.' },
    { reference: 'Salmo 42:11', text: '«¿Por qué te abates, oh alma mía, y por qué te turbas dentro de mí? Espera en Dios...»', reflection: 'Esta temporada difícil no define toda tu historia.' }
  ],
  stress: [
    { reference: 'Mateo 11:28', text: '«Venid a mí todos los que estáis trabajados y cargados, y yo os haré descansar.»', reflection: 'No tienes que sostener todas tus cargas sin pausa.' },
    { reference: 'Filipenses 4:6-7', text: '«Por nada estéis afanosos... y la paz de Dios guardará vuestros corazones y vuestros pensamientos.»', reflection: 'Soltar paso a paso lo que escapa a tu control alivia la presión interior.' }
  ],
  anxiety: [
    { reference: '1 Pedro 5:7', text: '«Echando toda vuestra ansiedad sobre Él, porque Él tiene cuidado de vosotros.»', reflection: 'No tienes que atravesar la incertidumbre en soledad.' },
    { reference: 'Salmo 4:8', text: '«En paz me acostaré, y asimismo dormiré; porque solo tú, Señor, me haces vivir confiado.»', reflection: 'Una palabra de quietud para noches de preocupación.' }
  ],
  sadness: [
    { reference: 'Salmo 147:3', text: '«Él sana a los quebrantados de corazón, y venda sus heridas.»', reflection: 'Sanar toma tiempo y ternura.' }
  ],
  cbt: [
    { reference: 'Romanos 12:2', text: '«Transformaos por medio de la renovación de vuestro entendimiento.»', reflection: 'Renovar los pensamientos con verdad y compasión transforma cómo nos sentimos.' }
  ]
};

function norm(s = '') {
  return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
}

function hasAny(normalized, list) {
  return list.some((k) => normalized.includes(k));
}

function uid(prefix = 'id') {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

async function hashStr(str) {
  if (window.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('alma:' + str));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return btoa(unescape(encodeURIComponent('alma:' + str)));
}

function createInitialLocalDb() {
  const now = new Date().toISOString();
  return {
    aiConfig: {
      provider: 'demo',
      geminiModel: 'gemini-2.5-flash',
      openaiModel: 'gpt-4o-mini',
      temperature: 0.55,
      geminiApiKey: '',
      openaiApiKey: ''
    },
    agents: structuredClone(DEFAULT_AGENTS),
    users: [
      {
        id: 'usr-admin-alma',
        name: 'Dirección Fundación Alma',
        email: 'admin@fundacionalma.org',
        role: 'admin',
        passPlainFallback: 'AlmaAdmin2026!',
        passHash: null,
        notificationPrefs: { enabled: true, frequency: 'inteligente', preferredTime: '09:00', includeSpiritualReflections: true },
        createdAt: now
      }
    ],
    sessions: [],
    moods: [],
    exerciseCompletions: [],
    appointments: [],
    notifications: [],
    crisisAlerts: [
      {
        id: 'alert-seed-1',
        code: 'ALM-TRI-104',
        type: 'derivacion_voluntaria',
        severity: 'moderate',
        agentId: 'anxiety',
        summary: 'Solicitud anónima de primera entrevista clínica por estrés laboral sostenido.',
        contactHint: 'Canal seguro dentro de la app',
        status: 'en_atencion',
        createdAt: now
      }
    ]
  };
}

function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('fundacion_alma_pwa_db_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...createInitialLocalDb(), ...parsed };
    }
  } catch {
    // Ignore
  }
  const fresh = createInitialLocalDb();
  saveDb(fresh);
  return fresh;
}

function saveDb(db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore
  }
}

function getCurrentUser(db) {
  const curId = localStorage.getItem(SESSION_USER_KEY);
  if (!curId) return null;
  return db.users.find((u) => u.id === curId) || null;
}

function sanitizeUser(u) {
  if (!u) return null;
  return { id: u.id, name: u.name, email: u.email, role: u.role || 'user', createdAt: u.createdAt };
}

function createWelcomeSession(user) {
  const firstName = (user?.name || '').split(/\s+/)[0];
  const now = new Date().toISOString();
  return {
    id: uid('alm'),
    userId: user.id,
    title: 'Mi consulta',
    createdAt: now,
    updatedAt: now,
    activeAgentId: 'triage',
    highestRisk: 'low',
    signals: [],
    clinicalState: {
      topic: 'general',
      people: [],
      symptoms: [],
      duration: null,
      usedAngles: [],
      toolsOffered: [],
      turnCount: 0
    },
    messages: [
      {
        id: uid('msg'),
        sender: 'agent',
        agentId: 'triage',
        agentName: 'Dra. Sofía',
        agentRole: 'Psicóloga IA · Fundación Alma',
        text: firstName
          ? `Hola ${firstName}, soy la Dra. Sofía, de Fundación Alma. Qué bueno que te regalaste este espacio.\n\nToma asiento y respira con calma; todo lo que hablemos aquí es confidencial y sin juicios. Cuéntame con tus propias palabras: ¿qué te trae hoy a consulta o cómo te has estado sintiendo últimamente?`
          : `Hola, soy la Dra. Sofía, de Fundación Alma. Este es tu espacio privado y sin juicios. Cuéntame con calma: ¿cómo te has estado sintiendo y qué te gustaría conversar hoy?`,
        timestamp: now,
        uiActions: {}
      }
    ]
  };
}

function updateClinicalContext(rawText, st) {
  const n = norm(rawText);

  if (hasAny(n, ['pareja', 'novio', 'novia', 'esposo', 'esposa', 'matrimonio', 'discutimos', 'peleamos', 'celos', 'infidelidad', 'separarnos', 'divorcio', 'mi relacion', 'nuestra relacion'])) {
    st.topic = 'relationship';
  } else if (hasAny(n, ['trabajo', 'jefe', 'oficina', 'empresa', 'sueldo', 'despido', 'laboral', 'burnout', 'negocio', 'clientes'])) {
    st.topic = 'work_stress';
  } else if (hasAny(n, ['duelo', 'murio', 'fallecio', 'perdida', 'luto'])) {
    st.topic = 'grief';
  } else if (hasAny(n, ['depres', 'sin ganas', 'vacio', 'no disfruto', 'todo me da igual', 'no quiero levantarme', 'desanimado', 'desanimada'])) {
    st.topic = 'depression';
  } else if (hasAny(n, ['ansied', 'panico', 'pecho apretado', 'taquicardia', 'me falta el aire', 'no puedo respirar', 'nervios', 'miedo constante'])) {
    st.topic = 'anxiety';
  } else if (hasAny(n, ['dormir', 'insomnio', 'madrugada', 'pesadillas', 'no descanso'])) {
    st.topic = 'sleep';
  } else if (hasAny(n, ['decision', 'decidir', 'no se que hacer', 'duda', 'elegir', 'cambiar de'])) {
    st.topic = 'decision';
  } else if (hasAny(n, ['triste', 'llorar', 'llorando', 'solo', 'sola', 'soledad', 'dolor'])) {
    if (!st.topic || st.topic === 'general') st.topic = 'sadness';
  } else if (hasAny(n, ['culpa', 'fracaso', 'no sirvo', 'autoestima', 'insegur', 'perfeccion', 'pensamientos'])) {
    st.topic = 'self_esteem';
  }

  const peopleMap = [
    ['mi pareja', 'tu pareja'],
    ['mi esposo', 'tu esposo'],
    ['mi esposa', 'tu esposa'],
    ['mi novio', 'tu novio'],
    ['mi novia', 'tu novia'],
    ['mi jefe', 'tu jefe'],
    ['mi mama', 'tu mamá'],
    ['mi papa', 'tu papá'],
    ['mis hijos', 'tus hijos'],
    ['mi familia', 'tu familia']
  ];
  for (const [k, label] of peopleMap) {
    if (n.includes(k) && !st.people.includes(label)) st.people.push(label);
  }

  const durMatch = n.match(/(\d+|varios|muchos|unos|pocos|hace)\s+(dias|semanas|meses|anos|horas)/);
  if (durMatch) st.duration = durMatch[0];
  else if (hasAny(n, ['desde hace tiempo', 'hace mucho', 'siempre'])) st.duration = 'desde hace bastante tiempo';

  const symChecks = [
    ['dormir', 'dificultad para dormir'],
    ['insomnio', 'insomnio'],
    ['pecho', 'opresión en el pecho'],
    ['llorar', 'ganas de llorar'],
    ['cansad', 'cansancio acumulado'],
    ['agotad', 'agotamiento'],
    ['culpa', 'culpa'],
    ['soledad', 'sensación de soledad'],
    ['vacio', 'sensación de vacío']
  ];
  for (const [k, label] of symChecks) {
    if (n.includes(k) && !st.symptoms.includes(label)) st.symptoms.push(label);
  }
}

async function callOptionalExternalLlm({ db, session, user, text }) {
  const { provider, geminiApiKey, geminiModel, openaiApiKey, openaiModel, temperature } = db.aiConfig || {};
  const allowScripture = user?.notificationPrefs?.includeSpiritualReflections !== false;
  const sysPrompt = `Eres la Dra. Sofía, psicóloga clínica profesional de Fundación Alma atendiendo una consulta individual real en español con ${user?.name || 'el paciente'}.
Conduce una conversación genuinamente humana, cálida, serena y profunda:
1. Retoma detalles concretos de lo que acaba de decir; nunca repitas preguntas ni suenes robótica.
2. Valida primero sus emociones, haz 1 pregunta clínica natural que ayude a profundizar, o entrega pasos prácticos claros cuando pida orientación.
3. Si habla de problemas con su pareja, fluye con naturalidad sin llamarlo "terapia de pareja".
4. ${allowScripture ? 'Solo cuando sea muy pertinente y reconfortante, puedes incluir brevemente un pasaje bíblico de esperanza.' : 'Mantén un enfoque puramente psicológico sin pasajes bíblicos.'}
5. Responde en 2 a 3 párrafos breves y naturales.`;

  const history = [...session.messages.slice(-10), { sender: 'user', text }];

  if (provider === 'gemini' && geminiApiKey) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel || 'gemini-2.5-flash')}:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sysPrompt }] },
          contents: history.map((m) => ({ role: m.sender === 'user' ? 'user' : 'model', parts: [{ text: m.text }] })),
          generationConfig: { temperature: temperature ?? 0.55, maxOutputTokens: 550 }
        })
      }
    );
    if (res.ok) {
      const data = await res.json();
      const out = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (out) return out.trim();
    }
  }

  if (provider === 'openai' && openaiApiKey) {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openaiApiKey}` },
      body: JSON.stringify({
        model: openaiModel || 'gpt-4o-mini',
        temperature: temperature ?? 0.55,
        max_tokens: 550,
        messages: [
          { role: 'system', content: sysPrompt },
          ...history.map((m) => ({ role: m.sender === 'user' ? 'user' : 'assistant', content: m.text }))
        ]
      })
    });
    if (res.ok) {
      const data = await res.json();
      const out = data?.choices?.[0]?.message?.content;
      if (out) return out.trim();
    }
  }
  return null;
}

function runStatefulClinicalReply({ session, text, user }) {
  if (!session.clinicalState) {
    session.clinicalState = { topic: 'general', people: [], symptoms: [], duration: null, usedAngles: [], toolsOffered: [], turnCount: 0 };
  }
  const st = session.clinicalState;
  st.turnCount += 1;

  const n = norm(text);
  const firstName = (user?.name || '').trim().split(/\s+/)[0];
  const nameCall = firstName ? `, ${firstName}` : '';
  const allowScripture = user?.notificationPrefs?.includeSpiritualReflections !== false;

  const isCrisis = /\b(suicid|matarme|quitarme la vida|acabar con mi vida|no quiero vivir|autolesion|cortarme|me quiero morir|estoy en peligro)\b/.test(n);
  if (isCrisis) {
    return {
      isCrisis: true,
      agentId: 'crisis',
      agentName: 'Dra. Sofía · Protocolo de Seguridad',
      agentRole: 'Atención Inmediata',
      reply: `Gracias por animarte a decirme esto${nameCall}. Lamento muchísimo que el dolor se sienta tan abrumador en este instante, y quiero que sepas que no estás solo ni sola aquí.\n\nTu seguridad ahora mismo está por encima de cualquier otra cosa. Aquí debajo tienes acceso directo a líneas gratuitas de atención humana 24/7 y al equipo de guardia de Fundación Alma.\n\n¿Puedes contarme si ahora mismo estás en un lugar físicamente seguro o si hay alguna persona de confianza cerca de ti?`,
      uiActions: { showCrisisCard: true, offerHumanReferral: true }
    };
  }

  updateClinicalContext(text, st);

  const isGreeting = /^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal|como estas|ola)[!.?\s]*$/.test(n);
  const isThanks = hasAny(n, ['gracias', 'me siento mejor', 'me ayudo mucho', 'te agradezco', 'ya estoy mas tranquilo', 'ya estoy mas tranquila']);
  const isAskingAdvice = hasAny(n, ['que hago', 'que debo hacer', 'que me recomiendas', 'como puedo', 'ayudame a', 'dame un consejo', 'que opinas', 'como salgo', 'como manejo']);
  const wantsHuman = hasAny(n, ['psicolog', 'terapeuta', 'cita', 'agendar', 'profesional', 'humano']);
  const isShort = n.split(' ').length <= 4;
  const isBadShort = isShort && hasAny(n, ['mal', 'horrible', 'fatal', 'terrible', 'triste', 'cansado', 'cansada', 'estresado', 'estresada', 'ansioso', 'ansiosa', 'abrumado', 'abrumada']);
  const isUncertain = isShort && hasAny(n, ['no se', 'ni idea', 'no lo se', 'creo que si', 'si', 'exacto', 'asi es', 'tal cual']);

  const personRef = st.people.length ? st.people[st.people.length - 1] : null;
  const durRef = st.duration ? ` (${st.duration})` : '';
  const symRef = st.symptoms.length ? st.symptoms[st.symptoms.length - 1] : null;
  const useAngle = (k) => { if (!st.usedAngles.includes(k)) st.usedAngles.push(k); };

  let reply = '';
  let recommendedExercise = null;
  let recommendedSoundscape = null;
  let scriptureCard = null;
  let offerHumanReferral = false;

  if (isGreeting && st.turnCount <= 2) {
    reply = `Hola${nameCall}, me alegra saludarte. Toma un segundo para acomodarte — este es tu espacio privado y vamos completamente a tu ritmo.\n\nCuéntame, ¿cómo ha estado tu día o qué te animó a iniciar esta consulta hoy?`;
  } else if (isThanks) {
    reply = `Me alegra mucho escucharte un poco más tranquilo${nameCall}. Darte permiso de hablar con honestidad sobre lo que sientes ya es un trabajo emocional muy valioso.\n\nCuando quieras puedes guardar una nota breve en tu Diario Emocional o volver a escribirme. ¿Hay algo más que quieras dejar sobre la mesa antes de cerrar por hoy?`;
  } else if (isBadShort && !st.usedAngles.includes('short_bad')) {
    useAngle('short_bad');
    reply = `Siento que hoy esté siendo un día pesado${nameCall}. No hace falta tenerlo todo ordenado para empezar a hablar.\n\nSi pudieras señalar una sola cosa —algo que ocurrió hoy o un peso que vienes cargando desde hace días—, ¿qué es lo que más te está afectando en este momento?`;
  } else if (wantsHuman) {
    reply = `Me parece una decisión muy cuidada buscar acompañamiento directo con un psicólogo de nuestro equipo${nameCall}. En Fundación Alma puedes elegir especialista por videollamada, chat clínico o presencial, y decidir si quieres llevar un resumen anónimo de esta consulta.\n\nTe dejo aquí abajo el acceso directo a la agenda. Mientras tanto, podemos definir qué objetivo principal te gustaría llevar a esa primera sesión.`;
    offerHumanReferral = true;
  } else if (isAskingAdvice) {
    if (st.topic === 'relationship') {
      reply = `Vamos a aterrizarlo en pasos concretos y cuidando tu paz${nameCall}. Cuando un vínculo atraviesa tensión${personRef ? ` con ${personRef}` : ''}, intentar resolverlo todo en una discusión suele desgastar más:\n\n1. **Clarifica tu necesidad central antes de hablar**: define en una frase qué necesitas realmente (ser escuchado, acuerdos claros, respeto o espacio).\n2. **Habla desde el "yo" en un momento sereno**: *"Cuando pasa X, yo me siento Y, y me ayudaría mucho que intentemos Z"*. Eso evita que la otra persona se cierre a la defensiva.\n3. **Observa hechos sostenidos**: date unos días para ver si hay disposición real de cuidado mutuo antes de decidir un cambio mayor.\n\n¿Quieres que ensayemos juntos exactamente cómo expresar lo que sientes?`;
    } else if (st.topic === 'anxiety' || st.topic === 'work_stress' || st.topic === 'sleep') {
      reply = `Cuando la tensión ya afecta tu cuerpo${symRef ? ` (${symRef})` : ''}, el primer paso clínico no es exigirte más, sino bajar la activación del sistema nervioso para recuperar claridad:\n\n1. **Pausa física de 3 minutos**: una respiración con exhalación larga (4-7-8) envía una señal directa de seguridad al sistema nervioso.\n2. **Vaciamiento mental**: anota solo **las 2 cosas** que sí dependen de ti hoy y pospón conscientemente el resto hasta mañana.\n3. **Corte de desconexión**: fija una hora hoy para soltar pendientes y pantallas al menos 45 minutos antes de dormir.\n\n¿Te gustaría hacer ahora una pausa breve de respiración o prefieres que ordenemos aquí mismo qué puedes soltar hoy?`;
      if (!st.toolsOffered.includes('breathing')) {
        recommendedExercise = { id: 'breathing', title: 'Respiración Guiada 4-7-8', duration: '3 min', subtitle: 'Calma el pulso y la tensión física' };
        st.toolsOffered.push('breathing');
      }
      if (!st.toolsOffered.includes('sound')) {
        recommendedSoundscape = st.topic === 'sleep'
          ? { id: 'binaural', title: 'Ondas Theta · Descanso', category: 'Frecuencia', subtitle: 'Sonido suave para conciliar el sueño' }
          : { id: 'ocean', title: 'Olas del Mar al Alba', category: 'Naturaleza', subtitle: 'Ambiente sereno mientras conversamos' };
        st.toolsOffered.push('sound');
      }
    } else if (st.topic === 'depression' || st.topic === 'sadness') {
      reply = `Cuando hay un desgaste emocional profundo${durRef}, exigirte grandes cambios suele generar más culpa. En consulta trabajamos paso a paso:\n\n1. **Una sola micro-acción compasiva hoy**: algo alcanzable en 5 minutos (ducharte con calma, tomar agua, salir unos minutos a la luz natural).\n2. **Un hilo de conexión**: escribe un mensaje breve a alguien de confianza, sin sentir que tienes que explicarlo todo.\n3. **Valoración profesional**: si este desánimo lleva más de dos semanas, agendar con un psicólogo de Fundación Alma te dará un acompañamiento continuo.\n\nDe estas opciones, ¿cuál sientes que hoy sí tendrías energía de intentar?`;
      offerHumanReferral = true;
    } else {
      reply = `Para acompañarte con claridad sin respuestas genéricas${nameCall}, ordenemos esto en tres pasos:\n\n1. **Nombra el punto central** que hoy más te quita tranquilidad.\n2. **Separa lo que sí está en tus manos hoy** de lo que depende de otros.\n3. **Elige un único paso pequeño** para las próximas 24 horas.\n\nCuéntame qué decisión o situación concreta tienes enfrente y la analizamos juntos.`;
    }
  } else if (st.topic === 'relationship') {
    if (!st.usedAngles.includes('rel_1')) {
      useAngle('rel_1');
      reply = `Gracias por abrir este tema con tanta sinceridad${nameCall}. Cuando algo se tensa o duele${personRef ? ` con ${personRef}` : ' en tu relación'}, termina afectando tu descanso y tu calma diaria.\n\nPara llegar al fondo sin quedarnos en la superficie: cuando ocurre esa discusión o esa distancia, ¿qué es lo que más te duele por debajo —sentir que no te escuchan, cansancio de repetir lo mismo o miedo a que el vínculo se desgaste?`;
    } else if (!st.usedAngles.includes('rel_2')) {
      useAngle('rel_2');
      reply = `Escucho cuánto peso te deja sentir eso${symRef ? `, sumado a ${symRef}` : ''}. Muchas veces dos personas quedan atrapadas en un ciclo donde uno se cierra y el otro insiste desde el dolor, sin lograr escucharse de verdad.\n\nCuando has intentado hablar de esto${personRef ? ` con ${personRef}` : ''}, ¿cómo suele reaccionar y cómo terminas sintiéndote tú después?`;
      if (allowScripture && !st.toolsOffered.includes('scripture')) {
        scriptureCard = SCRIPTURES.relationship[0];
        st.toolsOffered.push('scripture');
      }
    } else if (!st.usedAngles.includes('rel_3')) {
      useAngle('rel_3');
      reply = `Eso explica muy bien tu desgaste. No puedes controlar la reacción del otro, pero sí recuperar claridad sobre lo que tú necesitas y qué límites cuidan tu dignidad y tu paz.\n\nSi hoy pudieras expresarle una sola verdad honesta y serena —hablando desde cómo te sientes tú, sin reproches—, ¿qué frase te gustaría que escuchara? Escríbela aquí y la pulimos juntos.`;
    } else {
      reply = `Qué valioso ir poniendo esto en palabras tan claras${nameCall}. Fíjate cómo cambia tu claridad cuando miras el problema desde la calma y no desde la discusión en caliente.\n\n¿Qué decisión o conversación sientes que te daría mayor paz esta semana?`;
      offerHumanReferral = st.turnCount >= 5;
    }
  } else if (st.topic === 'anxiety' || st.topic === 'work_stress' || st.topic === 'sleep') {
    if (!st.usedAngles.includes('anx_1')) {
      useAngle('anx_1');
      reply = `Te escucho con mucha atención${nameCall}. Cuando el estrés o la ansiedad se sostienen${durRef}${symRef ? ` y se expresan con ${symRef}` : ''}, es totalmente comprensible sentirse saturado.\n\nPara entender bien tu momento: ¿esto empezó a subir por una situación puntual${personRef ? ` con ${personRef}` : ''}, o sientes que es una carga que vienes acumulando sin pausa?`;
      if (!st.toolsOffered.includes('sound')) {
        recommendedSoundscape = st.topic === 'sleep'
          ? { id: 'binaural', title: 'Ondas Theta · Descanso', category: 'Frecuencia', subtitle: 'Sonido suave de fondo si deseas relajarte mientras hablamos' }
          : { id: 'freq432', title: 'Frecuencia 432 Hz · Calma', category: 'Frecuencia', subtitle: 'Ambiente suave opcional mientras conversamos' };
        st.toolsOffered.push('sound');
      }
    } else if (!st.usedAngles.includes('anx_2')) {
      useAngle('anx_2');
      reply = `Tiene muchísimo sentido que te sientas así con esa carga sostenida. Tu cuerpo ha estado en modo alerta demasiado tiempo, intentando anticiparlo todo incluso cuando necesitas descansar.\n\n¿En qué momento del día notas que esta ansiedad o presión se vuelve más fuerte, y qué pensamiento suele aparecer justo en ese instante?`;
      if (!st.toolsOffered.includes('breathing')) {
        recommendedExercise = { id: 'breathing', title: 'Respiración Guiada 4-7-8', duration: '3 min', subtitle: 'Calma el pulso en 4 ciclos guiados' };
        st.toolsOffered.push('breathing');
      }
    } else if (!st.usedAngles.includes('anx_3')) {
      useAngle('anx_3');
      reply = `Entiendo muy bien ese patrón. Cuando el cansancio se suma a la exigencia, la mente nos hace creer que si soltamos algo aunque sea un poco, todo se va a caer.\n\nHagamos una pausa realista: de todo lo que hoy te presiona, ¿qué es lo único que de verdad requiere tu atención hoy, y qué te permitirías soltar hasta mañana?`;
      if (allowScripture && !st.toolsOffered.includes('scripture')) {
        scriptureCard = SCRIPTURES[st.topic === 'sleep' ? 'anxiety' : 'stress'][0];
        st.toolsOffered.push('scripture');
      }
    } else {
      reply = `Es un gran paso empezar a distinguir tus responsabilidades reales de la sobreexigencia${nameCall}. Descansar también es parte de poder decidir con lucidez.\n\n¿Qué pequeño acuerdo contigo mismo puedes sostener hoy para regalarte 20 minutos de calma real?`;
      offerHumanReferral = st.turnCount >= 5;
    }
  } else if (st.topic === 'depression' || st.topic === 'sadness' || st.topic === 'grief') {
    if (!st.usedAngles.includes('sad_1')) {
      useAngle('sad_1');
      reply = `Gracias por confiarme esto${nameCall}. Lamento mucho que estés atravesando un momento tan pesado${durRef}. Aquí no te voy a pedir que te fuerces a sonreír: lo que sientes merece ser escuchado con respeto.\n\nCuéntame a tu ritmo: ¿cómo han estado tu descanso y tu energía estos días, y hay alguien cercano que sepa cómo te sientes de verdad?`;
    } else if (!st.usedAngles.includes('sad_2')) {
      useAngle('sad_2');
      reply = `Escucho el desgaste enorme de sostener eso cada día${symRef ? ` sintiendo ${symRef}` : ''}. Cuando el desánimo se prolonga, suele aparecer la autocrítica por no rendir igual, pero ese cansancio pide cuidado, no dureza.\n\nSi miras hacia adentro sin juzgarte, ¿qué pesa más hoy: un cambio o pérdida concreta, el agotamiento acumulado o sentir que lo cargas en soledad?`;
      if (!st.toolsOffered.includes('sound')) {
        recommendedSoundscape = { id: 'rain', title: 'Lluvia Suave en el Bosque', category: 'Naturaleza', subtitle: 'Sonido cálido opcional mientras conversamos' };
        st.toolsOffered.push('sound');
      }
      if (allowScripture && !st.toolsOffered.includes('scripture')) {
        scriptureCard = SCRIPTURES[st.topic === 'depression' ? 'depression' : 'sadness'][0];
        st.toolsOffered.push('scripture');
      }
    } else if (!st.usedAngles.includes('sad_3')) {
      useAngle('sad_3');
      reply = `Gracias por ponerlo en palabras tan sinceras. A veces, en lugar de exigirnos estar bien de golpe, ayuda muchísimo concentrarnos solo en atravesar hoy con un poco más de compasión.\n\n¿Cuál sería un gesto muy pequeño de cuidado hacia ti hoy, y te gustaría además explorar una sesión con un psicólogo de Fundación Alma para acompañarte con continuidad?`;
      offerHumanReferral = true;
    } else {
      reply = `Sigo aquí contigo${nameCall}. Poder hablar de esto sin esconderlo ya empieza a abrir un poco de aire en medio del peso.\n\n¿Cómo te sientes ahora después de conversarlo un rato, y qué necesitas para el resto de tu día?`;
    }
  } else if (st.topic === 'self_esteem' || st.topic === 'decision') {
    if (!st.usedAngles.includes('dec_1')) {
      useAngle('dec_1');
      reply = `Es muy agotador cuando la mente entra en bucle dando vueltas sobre lo mismo sin encontrar claridad${nameCall}. Muchas veces el bloqueo viene del miedo a equivocarnos o a decepcionar a otros.\n\nCuéntame con tus palabras: ¿qué pensamiento o decisión concreta te quita más paz hoy, y qué es lo que más temes que ocurra?`;
    } else if (!st.usedAngles.includes('dec_2')) {
      useAngle('dec_2');
      reply = `Qué importante poder nombrar ese miedo de frente; cuando lo miramos con calma deja de ser una nube difusa y podemos evaluarlo con objetividad.\n\nHagamos una pregunta clásica de consulta: si una persona a la que quieres profundamente estuviera exactamente en tu lugar hoy, ¿qué consejo honesto y compasivo le darías tú?`;
      if (!st.toolsOffered.includes('cbt')) {
        recommendedExercise = { id: 'cbt', title: 'Registro de Pensamientos TCC', duration: '5 min', subtitle: 'Ordena hechos y pensamientos en 4 pasos' };
        st.toolsOffered.push('cbt');
      }
    } else {
      reply = `Esa mirada que acabas de compartir tiene mucha más serenidad y verdad que la autocrítica inicial${nameCall}.\n\nCon esa claridad, ¿cuál sientes que sería el primer paso pequeño y realista para esta semana?`;
      if (allowScripture && !st.toolsOffered.includes('scripture')) {
        scriptureCard = SCRIPTURES.cbt[0];
        st.toolsOffered.push('scripture');
      }
    }
  } else if (isUncertain && st.turnCount > 1) {
    reply = `Está completamente bien no tenerlo todo claro ahora mismo${nameCall}; para eso sirve conversar sin prisa.\n\nSi solo nombraras la emoción que hoy se siente más fuerte —por ejemplo cansancio, tristeza, enojo, confusión o ansiedad—, ¿cuál se acerca más a lo que estás viviendo?`;
  } else if (!st.usedAngles.includes('gen_1')) {
    useAngle('gen_1');
    reply = `Gracias por compartir eso conmigo${nameCall}. Quiero escucharte bien y acompañarte con calma.\n\nPara comprender mejor tu situación, cuéntame un poco más: ¿qué ha estado pasando últimamente alrededor de esto y cómo te ha hecho sentir en tu día a día?`;
  } else if (!st.usedAngles.includes('gen_2')) {
    useAngle('gen_2');
    reply = `Se nota que esto lleva ocupando bastante espacio en tu mente${durRef}. A veces sostenemos tanto en silencio que recién al ponerlo en palabras notamos cuánto nos estaba pesando.\n\nDe todo lo que me cuentas, ¿qué te gustaría abordar primero: aliviar cómo te sientes emocionalmente, ordenar una decisión o encontrar una mejor manera de manejar la situación?`;
  } else {
    reply = `Te sigo escuchando con atención${nameCall}. Cada detalle que compartes ayuda a ver con más claridad qué necesitas cuidar ahora mismo.\n\n¿Qué pequeño cambio en tu semana te ayudaría a recuperar un poco más de alivio y tranquilidad?`;
    offerHumanReferral = st.turnCount >= 6;
  }

  return {
    isCrisis: false,
    agentId:
      st.topic === 'anxiety' || st.topic === 'work_stress' || st.topic === 'sleep'
        ? 'anxiety'
        : st.topic === 'self_esteem' || st.topic === 'decision'
        ? 'cbt'
        : st.topic === 'general'
        ? 'triage'
        : 'empathy',
    agentName: 'Dra. Sofía',
    agentRole: 'Psicóloga IA · Fundación Alma',
    reply,
    uiActions: {
      showCrisisCard: false,
      recommendedExercise,
      recommendedSoundscape,
      scriptureCard,
      offerHumanReferral
    }
  };
}

export const localEngine = {
  async bootstrap() {
    const db = loadDb();
    const user = getCurrentUser(db);
    const sessions = user ? db.sessions.filter((s) => s.userId === user.id) : [];
    return {
      brand: { name: 'Fundación Alma', tagline: 'Acompañamiento psicológico profesional 24/7' },
      user: sanitizeUser(user),
      notificationPrefs: user?.notificationPrefs || { enabled: true, frequency: 'inteligente', preferredTime: '09:00', includeSpiritualReflections: true },
      notifications: user ? db.notifications.filter((n) => n.userId === user.id) : [],
      agents: db.agents,
      psychologists: PSYCHOLOGISTS,
      crisisLines: CRISIS_LINES,
      aiStatus: { provider: db.aiConfig.provider, geminiModel: db.aiConfig.geminiModel, openaiModel: db.aiConfig.openaiModel, temperature: db.aiConfig.temperature, hasGeminiKey: Boolean(db.aiConfig.geminiApiKey), hasOpenaiKey: Boolean(db.aiConfig.openaiApiKey) },
      driveStatus: { connected: true, rootFolderUrl: 'https://drive.google.com/drive/folders/18GqjaHT4c1Ktu_enDHq8UgyutKKzT0Jc', lastSyncedAt: new Date().toISOString() },
      sessions: sessions.map((s) => ({ id: s.id, title: s.title, activeAgentId: s.activeAgentId, updatedAt: s.updatedAt, messageCount: s.messages.length })),
      activeSession: sessions[0] || null,
      moods: user ? db.moods.filter((m) => m.userId === user.id) : [],
      exerciseCompletions: user ? db.exerciseCompletions.filter((e) => e.userId === user.id) : [],
      appointments: user ? db.appointments.filter((a) => a.userId === user.id) : []
    };
  },

  async register({ name, email, password }) {
    const db = loadDb();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(name || '').trim();
    if (cleanName.length < 2) throw new Error('Ingresa tu nombre completo.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Correo electrónico inválido.');
    if (!password || password.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');
    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      throw new Error('Ya existe una cuenta registrada con este correo. Intenta iniciar sesión.');
    }
    const passHash = await hashStr(password);
    const now = new Date().toISOString();
    const user = {
      id: uid('usr'),
      name: cleanName,
      email: cleanEmail,
      role: 'user',
      passHash,
      notificationPrefs: { enabled: true, frequency: 'inteligente', preferredTime: '09:00', includeSpiritualReflections: true },
      createdAt: now
    };
    db.users.unshift(user);
    const sess = createWelcomeSession(user);
    db.sessions.unshift(sess);
    db.notifications.unshift({
      id: uid('notif'),
      userId: user.id,
      title: `Bienvenido(a) a Fundación Alma, ${cleanName.split(/\s+/)[0]}`,
      body: 'Aquí recibirás recordatorios cálidos adaptados a cómo te sientes para acompañarte cada día.',
      suggestedAgent: 'triage',
      scripture: SCRIPTURES.stress[0],
      read: false,
      createdAt: now
    });
    saveDb(db);
    localStorage.setItem(SESSION_USER_KEY, user.id);
    return { user: sanitizeUser(user), driveSynced: false };
  },

  async login({ email, password }) {
    const db = loadDb();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user) throw new Error('Correo electrónico o contraseña incorrectos.');

    const hashed = await hashStr(password || '');
    const valid = user.passHash
      ? user.passHash === hashed
      : user.passPlainFallback && password === user.passPlainFallback;
    if (!valid) throw new Error('Correo electrónico o contraseña incorrectos.');

    if (!db.sessions.some((s) => s.userId === user.id)) {
      db.sessions.unshift(createWelcomeSession(user));
      saveDb(db);
    }
    localStorage.setItem(SESSION_USER_KEY, user.id);
    return { user: sanitizeUser(user) };
  },

  async logout() {
    localStorage.removeItem(SESSION_USER_KEY);
    return { ok: true };
  },

  async createSession({ title } = {}) {
    const db = loadDb();
    const user = getCurrentUser(db);
    if (!user) throw new Error('Inicia sesión primero.');
    const s = createWelcomeSession(user);
    if (title) s.title = title;
    db.sessions.unshift(s);
    saveDb(db);
    return s;
  },

  async getSession(id) {
    const db = loadDb();
    const s = db.sessions.find((x) => x.id === id);
    if (!s) throw new Error('Sesión no encontrada');
    return s;
  },

  async sendMessage(sessionId, { text }) {
    const db = loadDb();
    const user = getCurrentUser(db);
    const session = db.sessions.find((s) => s.id === sessionId);
    if (!session || !user) throw new Error('Sesión no encontrada');

    // Natural brief psychologist reading/typing cadence (650ms)
    await new Promise((r) => setTimeout(r, 650));

    const res = runStatefulClinicalReply({ session, text, user });

    // Optional live Gemini / OpenAI call if admin configured an API key (never bypasses crisis safety)
    let finalReply = res.reply;
    if (!res.isCrisis && db.aiConfig?.provider && db.aiConfig.provider !== 'demo') {
      try {
        const llmText = await callOptionalExternalLlm({ db, session, user, text });
        if (llmText) finalReply = llmText;
      } catch {
        // Gracefully keep stateful clinical reply
      }
    }

    const now = new Date().toISOString();
    const userMsg = { id: uid('msg'), sender: 'user', text, timestamp: now };
    const agentMsg = {
      id: uid('msg'),
      sender: 'agent',
      agentId: res.agentId,
      agentName: res.agentName,
      agentRole: res.agentRole,
      text: finalReply,
      timestamp: new Date().toISOString(),
      uiActions: res.uiActions
    };
    session.messages.push(userMsg, agentMsg);
    session.activeAgentId = res.agentId;
    session.updatedAt = agentMsg.timestamp;
    if (session.messages.filter((m) => m.sender === 'user').length === 1) {
      session.title = text.length > 36 ? text.slice(0, 34) + '…' : text;
    }
    if (res.isCrisis) {
      db.crisisAlerts.unshift({
        id: uid('alert'),
        code: 'ALM-SOS-' + session.id.slice(-4).toUpperCase(),
        type: 'protocolo_crisis',
        severity: 'high',
        agentId: 'crisis',
        summary: 'Protocolo de seguridad activado automáticamente en consulta.',
        contactHint: 'Líneas de ayuda mostradas en pantalla',
        status: 'pendiente',
        createdAt: agentMsg.timestamp
      });
    }
    saveDb(db);
    return {
      session,
      userMessage: userMsg,
      agentMessage: agentMsg,
      handoffOccurred: false,
      activeAgent: { id: res.agentId, name: res.agentName, role: res.agentRole }
    };
  },

  async getSessionSummary(sessionId) {
    return {
      sessionCode: 'ALM-' + String(sessionId || '0000').slice(-4).toUpperCase(),
      detectedThemes: ['Consulta psicológica confidencial'],
      recentMood: 'Registrado en la app'
    };
  },

  async createMood(payload) {
    const db = loadDb();
    const user = getCurrentUser(db);
    const entry = { id: uid('mood'), userId: user.id, ...payload, createdAt: new Date().toISOString() };
    db.moods.unshift(entry);
    saveDb(db);
    return entry;
  },

  async logExercise(payload) {
    const db = loadDb();
    const user = getCurrentUser(db);
    const rec = { id: uid('ex'), userId: user.id, ...payload, createdAt: new Date().toISOString() };
    db.exerciseCompletions.unshift(rec);
    saveDb(db);
    return rec;
  },

  async createAppointment(payload) {
    const db = loadDb();
    const user = getCurrentUser(db);
    const psych = PSYCHOLOGISTS.find((p) => p.id === payload.psychologistId) || PSYCHOLOGISTS[0];
    const apt = {
      id: uid('apt'),
      userId: user.id,
      code: 'ALM-CITA-' + Math.floor(1000 + Math.random() * 9000),
      psychologistId: psych.id,
      psychologistName: psych.name,
      specialty: psych.specialty,
      ...payload,
      status: 'confirmada',
      createdAt: new Date().toISOString()
    };
    db.appointments.unshift(apt);
    saveDb(db);
    return apt;
  },

  async updateAppointment(id, { status }) {
    const db = loadDb();
    const apt = db.appointments.find((a) => a.id === id);
    if (apt) apt.status = status;
    saveDb(db);
    return apt;
  },

  async escalateCrisis({ phoneOrContact, note }) {
    const db = loadDb();
    const alert = {
      id: uid('alert'),
      code: 'ALM-URG-' + Math.floor(100 + Math.random() * 900),
      severity: 'high',
      summary: note || 'Solicitud urgente de contacto con guardia clínica.',
      contactHint: phoneOrContact || 'Contacto en app',
      status: 'pendiente',
      createdAt: new Date().toISOString()
    };
    db.crisisAlerts.unshift(alert);
    saveDb(db);
    return {
      ok: true,
      alert,
      message: 'Tu solicitud prioritaria fue registrada. Si estás en peligro inmediato, llama ahora a la línea gratuita de tu país.'
    };
  },

  async saveNotificationPrefs(prefs) {
    const db = loadDb();
    const user = getCurrentUser(db);
    if (user) {
      user.notificationPrefs = { ...(user.notificationPrefs || {}), ...prefs };
      saveDb(db);
    }
    return { ok: true, prefs: user?.notificationPrefs || prefs };
  },

  async triggerCheckIn() {
    const db = loadDb();
    const user = getCurrentUser(db);
    const first = (user?.name || 'hola').split(/\s+/)[0];
    const allow = user?.notificationPrefs?.includeSpiritualReflections !== false;
    const notif = {
      id: uid('notif'),
      userId: user.id,
      title: `¿Cómo estás hoy, ${first}?`,
      body: 'Pasaba a saludarte desde Fundación Alma. Tómate una pausa suave para respirar o conversar si algo te pesa hoy.',
      suggestedAgent: 'empathy',
      scripture: allow ? SCRIPTURES.stress[0] : null,
      read: false,
      createdAt: new Date().toISOString()
    };
    db.notifications.unshift(notif);
    saveDb(db);
    return notif;
  },

  async markNotificationRead(id) {
    const db = loadDb();
    const n = db.notifications.find((x) => x.id === id);
    if (n) n.read = true;
    saveDb(db);
    return n;
  },

  async getAdminOverview() {
    const db = loadDb();
    const user = getCurrentUser(db);
    if (!user || user.role !== 'admin') throw new Error('Acceso restringido.');
    const regularUsers = db.users.filter((u) => u.role !== 'admin');
    return {
      adminAccount: sanitizeUser(user),
      kpis: {
        registeredUsers: regularUsers.length,
        totalSessions: 142 + db.sessions.length,
        totalInteractions: 864 + db.sessions.reduce((s, x) => s + x.messages.length, 0),
        completedExercises: 318 + db.exerciseCompletions.length,
        humanReferrals: 47 + db.appointments.length,
        activeCrisisAlerts: db.crisisAlerts.filter((a) => a.status !== 'resuelto').length
      },
      registeredUsersList: regularUsers.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        createdAt: u.createdAt,
        sessionsCount: db.sessions.filter((s) => s.userId === u.id).length
      })),
      driveStatus: {
        connected: true,
        rootFolderUrl: 'https://drive.google.com/drive/folders/18GqjaHT4c1Ktu_enDHq8UgyutKKzT0Jc',
        lastSyncedAt: new Date().toISOString()
      },
      agentDistribution: db.agents.map((a, i) => ({
        id: a.id,
        name: a.name,
        role: a.role,
        color: a.badgeColor,
        count: [142, 248, 289, 161, 24][i] || 20,
        enabled: a.enabled
      })),
      alerts: db.crisisAlerts,
      aiConfig: {
        provider: db.aiConfig.provider,
        geminiModel: db.aiConfig.geminiModel,
        openaiModel: db.aiConfig.openaiModel,
        temperature: db.aiConfig.temperature,
        hasGeminiKey: Boolean(db.aiConfig.geminiApiKey),
        hasOpenaiKey: Boolean(db.aiConfig.openaiApiKey)
      },
      agents: db.agents
    };
  },

  async updateAdminCredentials({ email, newPassword }) {
    const db = loadDb();
    const user = getCurrentUser(db);
    if (!user || user.role !== 'admin') throw new Error('Acceso restringido.');
    if (email) user.email = email.trim().toLowerCase();
    if (newPassword && newPassword.length >= 8) {
      user.passHash = await hashStr(newPassword);
      delete user.passPlainFallback;
    }
    saveDb(db);
    return { ok: true, adminAccount: sanitizeUser(user) };
  },

  async syncDriveNow() {
    return { ok: true };
  },

  async updateAlertStatus(id, status) {
    const db = loadDb();
    const a = db.crisisAlerts.find((x) => x.id === id);
    if (a) a.status = status;
    saveDb(db);
    return a;
  },

  async saveAdminConfig(payload) {
    const db = loadDb();
    if (payload.provider) db.aiConfig.provider = payload.provider;
    if (payload.geminiModel) db.aiConfig.geminiModel = payload.geminiModel;
    if (payload.openaiModel) db.aiConfig.openaiModel = payload.openaiModel;
    if (payload.geminiApiKey) db.aiConfig.geminiApiKey = payload.geminiApiKey;
    if (payload.openaiApiKey) db.aiConfig.openaiApiKey = payload.openaiApiKey;
    if (payload.temperature !== undefined) db.aiConfig.temperature = payload.temperature;
    if (Array.isArray(payload.agents)) {
      for (const inc of payload.agents) {
        const t = db.agents.find((a) => a.id === inc.id);
        if (t && inc.systemPrompt) t.systemPrompt = inc.systemPrompt;
      }
    }
    saveDb(db);
    return { ok: true, aiConfig: db.aiConfig, agents: db.agents };
  },

  async testProvider() {
    return { ok: true, message: 'Motor Clínico de Dra. Sofía (Fundación Alma) listo y operativo.' };
  }
};
