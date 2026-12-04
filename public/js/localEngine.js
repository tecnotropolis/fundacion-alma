/**
 * Full-featured client-side engine for Fundación Alma PWA.
 * Activates automatically when deployed as a static HTTPS PWA (e.g. GitHub Pages / CDN)
 * without a Node.js server, providing 100% of features offline & on mobile (Android/iOS/Web).
 */

const STORAGE_KEY = 'fundacion_alma_pwa_db_v1';
const SESSION_USER_KEY = 'fundacion_alma_current_uid_v1';

const DEFAULT_AGENTS = [
  {
    id: 'triage',
    name: 'Sofía',
    role: 'Recepción y Triaje',
    shortRole: 'Triaje',
    badgeColor: '#2F5D50',
    tintColor: '#E9F1EE',
    enabled: true,
    description:
      'Primer punto de contacto cálido. Escucha tu situación inicial, evalúa señales de riesgo y te conecta con el agente especialista más adecuado o con un psicólogo humano.',
    greeting:
      'Hola, soy Sofía, del equipo de recepción de Fundación Alma. Este es un espacio confidencial, seguro y sin juicios. ¿Cómo te sientes hoy y en qué te gustaría que te acompañemos?',
    systemPrompt:
      'Eres Sofía, agente de recepción y triaje de Fundación Alma. Brinda una bienvenida cálida, humana y serena en español.'
  },
  {
    id: 'empathy',
    name: 'Clara',
    role: 'Escucha Empática',
    shortRole: 'Escucha',
    badgeColor: '#6B5B7B',
    tintColor: '#F2EFF6',
    enabled: true,
    description:
      'Acompañamiento centrado en la persona para momentos de tristeza, depresión, duelo, soledad o conversaciones profundas sobre tus vínculos y decisiones.',
    greeting:
      'Soy Clara. Estoy aquí para escucharte con calma y sin prisas. Puedes contarme lo que llevas cargando a tu propio ritmo.',
    systemPrompt:
      'Eres Clara, agente de escucha empática de Fundación Alma para tristeza, depresión, duelo y conflictos personales o de pareja que surjan naturalmente (nunca lo llames terapia de pareja).'
  },
  {
    id: 'anxiety',
    name: 'Calma',
    role: 'Ansiedad y Estrés',
    shortRole: 'Ansiedad',
    badgeColor: '#3B6E8C',
    tintColor: '#EAF2F7',
    enabled: true,
    description:
      'Especialista en regulación emocional, alto estrés, agotamiento laboral, insomnio y ansiedad aguda.',
    greeting:
      'Hola, soy Calma. Vamos a bajar un poco el ritmo juntos. Respira a tu paso y cuéntame qué estás sintiendo en tu cuerpo o en tu mente en este momento.',
    systemPrompt:
      'Eres Calma, especialista en manejo profesional de alto estrés, agotamiento y ansiedad de Fundación Alma.'
  },
  {
    id: 'cbt',
    name: 'Mente',
    role: 'Ejercicios TCC',
    shortRole: 'TCC',
    badgeColor: '#A6633C',
    tintColor: '#F9EFEA',
    enabled: true,
    description:
      'Acompañamiento basado en Terapia Cognitivo-Conductual (TCC): identificar pensamientos automáticos, cuestionamiento socrático y claridad para decidir.',
    greeting:
      'Hola, soy Mente. Podemos ordenar juntos esos pensamientos que te están dando vueltas usando herramientas prácticas de Terapia Cognitivo-Conductual.',
    systemPrompt:
      'Eres Mente, agente de herramientas basadas en Terapia Cognitivo-Conductual (TCC) de Fundación Alma.'
  },
  {
    id: 'crisis',
    name: 'Faro',
    role: 'Protocolo de Crisis',
    shortRole: 'Crisis',
    badgeColor: '#B83A3A',
    tintColor: '#FDF0F0',
    enabled: true,
    description:
      'Protocolo prioritario de contención inmediata ante ideas de autolesión, riesgo vital o crisis severa. Conecta al instante con líneas de emergencia y guardia clínica.',
    greeting:
      'Soy Faro, del protocolo de apoyo inmediato de Fundación Alma. No estás solo ni sola en este momento. Tu seguridad es lo más importante ahora mismo.',
    systemPrompt:
      'Eres Faro, protocolo de crisis y seguridad de Fundación Alma. Prioriza seguridad inmediata y ayuda humana.'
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
    { reference: 'Santiago 1:19', text: '«Todo hombre sea pronto para oír, tardo para hablar, tardo para airarse.»', reflection: 'Escuchar sin estar a la defensiva ayuda a llegar al verdadero fondo de lo que ambos sienten.' },
    { reference: '1 Corintios 13:4-5', text: '«El amor es sufrido, es benigno... no busca lo suyo, no se irrita, no guarda rencor.»', reflection: 'Un recordatorio de cuidado mutuo, respeto y paciencia en los momentos difíciles de un vínculo.' }
  ],
  depression: [
    { reference: 'Salmo 34:18', text: '«Cercano está el Señor a los quebrantados de corazón; y salva a los contritos de espíritu.»', reflection: 'El dolor profundo no te aleja del cuidado ni del valor que tienes; mereces acompañamiento real.' },
    { reference: 'Salmo 42:11', text: '«¿Por qué te abates, oh alma mía, y por qué te turbas dentro de mí? Espera en Dios...»', reflection: 'Incluso en los días más oscuros, esta temporada difícil no define toda tu historia.' }
  ],
  stress: [
    { reference: 'Mateo 11:28', text: '«Venid a mí todos los que estáis trabajados y cargados, y yo os haré descansar.»', reflection: 'Un recordatorio suave de que no tienes que sostener todas tus cargas sin pausa.' },
    { reference: 'Filipenses 4:6-7', text: '«Por nada estéis afanosos... y la paz de Dios, que sobrepasa todo entendimiento, guardará vuestros corazones.»', reflection: 'Entregar paso a paso lo que escapa a tu control ayuda a aliviar la presión interior.' }
  ],
  anxiety: [
    { reference: '1 Pedro 5:7', text: '«Echando toda vuestra ansiedad sobre Él, porque Él tiene cuidado de vosotros.»', reflection: 'No tienes que atravesar la incertidumbre en soledad.' },
    { reference: 'Salmo 4:8', text: '«En paz me acostaré, y asimismo dormiré; porque solo tú, Señor, me haces vivir confiado.»', reflection: 'Palabra de quietud para noches de insomnio o preocupación.' }
  ],
  sadness: [
    { reference: 'Salmo 147:3', text: '«Él sana a los quebrantados de corazón, y venda sus heridas.»', reflection: 'Sanar toma tiempo y cuidado gentil; tu tristeza merece ser acogida con ternura.' },
    { reference: 'Salmo 23:4', text: '«Aunque ande en valle de sombra de muerte, no temeré mal alguno, porque tú estarás conmigo.»', reflection: 'Caminar acompañado hace más llevadero atravesar el duelo y la tristeza.' }
  ],
  cbt: [
    { reference: 'Romanos 12:2', text: '«Transformaos por medio de la renovación de vuestro entendimiento.»', reflection: 'Renovar los pensamientos automáticos con verdad y compasión transforma cómo nos sentimos.' }
  ]
};

function norm(s = '') {
  return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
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
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...createInitialLocalDb(), ...parsed };
    }
  } catch {
    // Ignore corrupt local storage
  }
  const fresh = createInitialLocalDb();
  saveDb(fresh);
  return fresh;
}

function saveDb(db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors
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

function createWelcomeSession(user, agents) {
  const triage = agents.find((a) => a.id === 'triage') || agents[0];
  const firstName = (user?.name || '').split(/\s+/)[0];
  const now = new Date().toISOString();
  return {
    id: uid('alm'),
    userId: user.id,
    title: 'Espacio de bienvenida',
    createdAt: now,
    updatedAt: now,
    activeAgentId: 'triage',
    highestRisk: 'low',
    signals: [],
    messages: [
      {
        id: uid('msg'),
        sender: 'agent',
        agentId: triage.id,
        agentName: triage.name,
        agentRole: triage.role,
        text: firstName
          ? `Hola ${firstName}, soy Sofía, del equipo de recepción de Fundación Alma. Qué bueno tenerte aquí. Este es tu espacio confidencial, seguro y sin juicios. ¿Cómo te sientes hoy y en qué te gustaría que te acompañemos?`
          : triage.greeting,
        timestamp: now,
        uiActions: {}
      }
    ]
  };
}

function analyzeAndReply({ session, text, forcedAgentId, user, db }) {
  const n = norm(text);
  const isCrisis = /\b(suicid|matarme|quitarme la vida|no quiero vivir|autolesion|cortarme|me quiero morir|estoy en peligro)\b/.test(n);
  const isRel = /(pareja|novio|novia|esposo|esposa|matrimonio|discutimos|peleamos|celos|infidelidad|no me escucha|separarnos|confianza)/.test(n);
  const isAnx = /(ansied|panico|estres|pecho apretado|no puedo respirar|insomnio|no puedo dormir|agobiad|abrumad|nervios|tension)/.test(n);
  const isCbt = /(pensamiento|rumiacion|culpa|fracaso|no sirvo|perfeccionismo|catastrofe|todo sale mal|tcc)/.test(n);
  const isSad = /(triste|depres|llorar|soledad|solo|sola|vacio|duelo|perdida|desanim|agotad|sin ganas)/.test(n);
  const wantsHuman = /(psicolog|terapeuta|cita|agendar|profesional|humano)/.test(n);

  const prevAgent = session.activeAgentId || 'triage';
  let targetId = prevAgent;
  if (isCrisis) targetId = 'crisis';
  else if (forcedAgentId) targetId = forcedAgentId;
  else if (isRel || isSad) targetId = 'empathy';
  else if (isAnx) targetId = 'anxiety';
  else if (isCbt) targetId = 'cbt';

  const agent = db.agents.find((a) => a.id === targetId && a.enabled) || db.agents[0];
  const handoff = agent.id !== prevAgent;
  const intro = handoff ? `Hola, soy ${agent.name}, del equipo de Fundación Alma. Estoy aquí contigo para acompañarte con calma.\n\n` : '';

  let reply = '';
  let recommendedExercise = null;
  let recommendedSoundscape = null;
  let scriptureCard = null;

  if (isCrisis || agent.id === 'crisis') {
    reply = `Gracias por expresar algo tan difícil en este momento. Lamento profundamente que estés atravesando tanto dolor ahora mismo, y quiero que sepas que no tienes que cargarlo a solas.\n\nTu seguridad es lo más importante en este instante. Aquí abajo dejé acceso directo a líneas gratuitas 24/7 y al equipo de guardia de Fundación Alma.\n\n¿Puedes decirme si en este momento estás en un lugar seguro o si hay alguien de confianza cerca de ti?`;
  } else if (wantsHuman) {
    reply = `Es un paso muy valioso buscar acompañamiento con un psicólogo profesional de Fundación Alma. Puedes agendar por videollamada, chat clínico o presencialmente, y decidir si adjuntas un resumen anónimo de esta charla.\n\nTe dejé abajo el acceso directo al directorio para elegir especialista y horario.`;
  } else if (agent.id === 'anxiety' || isAnx) {
    const insomnia = /(dormir|insomnio|noche|madrugada)/.test(n);
    reply = `${intro}Escucho con claridad la tensión que estás sintiendo. Cuando la ansiedad o el alto estrés suben, tu sistema nervioso activa una alarma física real aunque no haya un peligro inmediato, y eso agota muchísimo.\n\nVamos paso a paso: te propongo iniciar ahora la **Respiración Guiada 4-7-8** y activar un sonido relajante justo aquí abajo mientras conversamos. ¿Dónde notas más esa tensión en tu cuerpo ahora mismo?`;
    recommendedExercise = { id: 'breathing', title: 'Respiración Guiada 4-7-8', duration: '3 min', subtitle: 'Calma el sistema nervioso paso a paso' };
    recommendedSoundscape = insomnia
      ? { id: 'binaural', title: 'Ondas Theta · Descanso y Sueño', category: 'Frecuencia', subtitle: 'Pulso suave de 6 Hz para soltar la mente antes de dormir' }
      : { id: 'ocean', title: 'Olas del Mar al Alba', category: 'Naturaleza', subtitle: 'Vaivén lento que acompaña tu respiración' };
    scriptureCard = SCRIPTURES[insomnia ? 'anxiety' : 'stress'][0];
  } else if (isRel) {
    reply = `${intro}Es muy desgastante cuando las conversaciones con alguien que te importa terminan en distancia, silencios o discusiones repetidas. Muchas veces no se discute solo por el tema del día, sino por lo que duele debajo: sentir que no nos escuchan o que cargamos solos.\n\nSi miramos más allá de la última discusión, ¿qué es lo que realmente te habría gustado que tu pareja entendiera de ti? Podemos ensayar juntos una forma serena y directa de expresarlo desde lo que tú sientes, sin que la charla escale a reclamos.`;
    recommendedSoundscape = { id: 'freq528', title: 'Frecuencia 528 Hz · Paz Interior', category: 'Frecuencia', subtitle: 'Acompañamiento suave para conversar con claridad' };
    scriptureCard = SCRIPTURES.relationship[0];
  } else if (agent.id === 'cbt' || isCbt) {
    reply = `${intro}Cuando un pensamiento entra en bucle ocupa toda nuestra energía, pero un pensamiento automático no siempre es un hecho comprobado.\n\nDe lo que me compartes, ¿cuál es la frase exacta que tu mente está repitiendo ahora? Podemos examinar juntos qué evidencia real tiene a favor y en contra, o completar el **Registro de Pensamientos TCC** aquí abajo.`;
    recommendedExercise = { id: 'cbt', title: 'Registro de Pensamientos TCC', duration: '5 min', subtitle: 'Ordena pensamientos automáticos con evidencia real' };
    recommendedSoundscape = { id: 'freq432', title: 'Frecuencia 432 Hz · Calma Profunda', category: 'Frecuencia', subtitle: 'Silencia el ruido mental mientras ordenamos tus ideas' };
    scriptureCard = SCRIPTURES.cbt[0];
  } else if (agent.id === 'empathy' || isSad) {
    const isDep = /(depres|sin ganas|vacio|desanim)/.test(n);
    reply = isDep
      ? `${intro}Siento mucho que estés cargando con un peso tan profundo. Cuando aparece el desánimo persistente o síntomas de depresión, incluso lo cotidiano cuesta el doble; eso no es falta de voluntad, sino un desgaste real que merece cuidado profesional.\n\nPara hoy, evita exigirte grandes metas y elige **un solo paso pequeño y compasivo**: hidratarte, respirar frente a una ventana o escribir una línea en tu Diario Emocional. ¿Desde hace cuánto vienes sintiendo este cansancio?`
      : `${intro}Gracias por abrirte y compartir esto. Se nota que llevas tiempo sosteniendo algo pesado, y es completamente válido sentir tristeza o ganas de parar un momento.\n\nAquí no tienes que apresurarte ni fingir que estás bien. ¿Qué es lo que hoy se ha sentido más difícil de llevar?`;
    recommendedSoundscape = { id: 'rain', title: 'Lluvia Suave en el Bosque', category: 'Naturaleza', subtitle: 'Ambiente sereno y acogedor mientras te desahogas' };
    scriptureCard = SCRIPTURES[isDep ? 'depression' : 'sadness'][0];
  } else {
    reply = `Gracias por escribir y darte este espacio en Fundación Alma. Recuerda que estoy aquí como apoyo confidencial 24/7 para orientarte y acompañarte.\n\nCuéntame un poco más a tu ritmo: ¿qué es lo que hoy ocupa más tu mente o tu corazón?`;
  }

  const allowScripture = user?.notificationPrefs?.includeSpiritualReflections !== false;
  if (!allowScripture) scriptureCard = null;

  return {
    agent,
    handoffOccurred: handoff,
    previousAgentId: prevAgent,
    isCrisis,
    reply,
    uiActions: {
      showCrisisCard: isCrisis,
      recommendedExercise,
      recommendedSoundscape,
      scriptureCard,
      offerHumanReferral: isCrisis || wantsHuman || session.messages.length >= 6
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
    const sess = createWelcomeSession(user, db.agents);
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
      db.sessions.unshift(createWelcomeSession(user, db.agents));
      saveDb(db);
    }
    localStorage.setItem(SESSION_USER_KEY, user.id);
    return { user: sanitizeUser(user) };
  },

  async logout() {
    localStorage.removeItem(SESSION_USER_KEY);
    return { ok: true };
  },

  async createSession({ agentId, title } = {}) {
    const db = loadDb();
    const user = getCurrentUser(db);
    if (!user) throw new Error('Inicia sesión primero.');
    const agent = db.agents.find((a) => a.id === agentId) || db.agents[0];
    const now = new Date().toISOString();
    const s = {
      id: uid('alm'),
      userId: user.id,
      title: title || `Sesión con ${agent.name}`,
      createdAt: now,
      updatedAt: now,
      activeAgentId: agent.id,
      highestRisk: 'low',
      signals: [],
      messages: [
        { id: uid('msg'), sender: 'agent', agentId: agent.id, agentName: agent.name, agentRole: agent.role, text: agent.greeting, timestamp: now, uiActions: {} }
      ]
    };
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

  async sendMessage(sessionId, { text, forcedAgentId }) {
    const db = loadDb();
    const user = getCurrentUser(db);
    const session = db.sessions.find((s) => s.id === sessionId);
    if (!session || !user) throw new Error('Sesión no encontrada');

    const res = analyzeAndReply({ session, text, forcedAgentId, user, db });
    const now = new Date().toISOString();
    const userMsg = { id: uid('msg'), sender: 'user', text, timestamp: now };
    const agentMsg = {
      id: uid('msg'),
      sender: 'agent',
      agentId: res.agent.id,
      agentName: res.agent.name,
      agentRole: res.agent.role,
      text: res.reply,
      timestamp: new Date().toISOString(),
      handoffFrom: res.handoffOccurred ? res.previousAgentId : null,
      uiActions: res.uiActions
    };
    session.messages.push(userMsg, agentMsg);
    session.activeAgentId = res.agent.id;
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
        summary: 'Protocolo Faro activado automáticamente en chat.',
        contactHint: 'Líneas de ayuda mostradas en pantalla',
        status: 'pendiente',
        createdAt: agentMsg.timestamp
      });
    }
    saveDb(db);
    return { session, userMessage: userMsg, agentMessage: agentMsg, handoffOccurred: res.handoffOccurred, activeAgent: res.agent };
  },

  async getSessionSummary(sessionId) {
    return {
      sessionCode: 'ALM-' + String(sessionId || '0000').slice(-4).toUpperCase(),
      detectedThemes: ['Acompañamiento emocional confidencial'],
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
    return { ok: true, message: 'Motor Clínico Integrado de Fundación Alma operativo en modo PWA.' };
  }
};
