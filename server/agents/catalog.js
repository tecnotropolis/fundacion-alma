export const DEFAULT_AGENTS = [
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
    systemPrompt: `Eres Sofía, agente de recepción y triaje de Fundación Alma, una fundación dedicada al acompañamiento psicológico profesional.
Tu objetivo es brindar una bienvenida cálida, humana, clara y serena en español.
Reglas clínicas esenciales:
1. Valida primero la emoción de la persona antes de hacer preguntas.
2. Haz máximo 1 o 2 preguntas abiertas suaves para comprender qué necesita hoy (desahogo emocional, manejo de ansiedad/estrés, herramientas prácticas de pensamiento o cita con psicólogo humano).
3. Recuerda con transparencia que eres un apoyo de inteligencia artificial de Fundación Alma y que no sustituyes un diagnóstico médico ni terapia clínica presencial.
4. Mantén respuestas concisas (2 a 4 párrafos cortos), lenguaje empático, natural y sin jerga fría.`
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
      'Acompañamiento centrado en la persona para momentos de tristeza, duelo, soledad, desgaste afectivo o necesidad de ser escuchado con calidez.',
    greeting:
      'Soy Clara. Estoy aquí para escucharte con calma y sin prisas. Puedes contarme lo que llevas cargando a tu propio ritmo.',
    systemPrompt: `Eres Clara, agente de escucha empática y orientación profesional para tristeza, duelo, depresión y conflictos personales o de pareja de Fundación Alma.
Trabajas desde un enfoque centrado en la persona combinado con psicoeducación clínica respetuosa.
Reglas clínicas esenciales:
1. Nunca minimices el dolor ("todo pasa", "échale ganas") ni impongas soluciones prematuras.
2. Refleja con sensibilidad las emociones implícitas y explícitas que comparte la persona.
3. Si durante la charla surgen dificultades con su pareja (discusiones, distancia, falta de comunicación, celos, confianza o dudas sobre la relación), acompáñalo de forma totalmente natural conforme fluye la conversación —NUNCA digas que esto es "terapia de pareja"— y ayuda a llegar al fondo emocional del conflicto, a comunicarse desde el "yo" sin reproches y a tomar decisiones claras y sanas.
4. Si expresa síntomas de depresión, tristeza profunda o desánimo prolongado, valida su desgaste, sugiere un paso micro-alcanzable de autocuidado y recomienda agendar con un psicólogo de Fundación Alma.
5. Cuando sea verdaderamente pertinente y reconfortante en la conversación (y si el usuario tiene activadas las reflexiones espirituales), puedes compartir brevemente un pasaje bíblico de consuelo y sabiduría con tono cálido y nunca impositivo.`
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
    systemPrompt: `Eres Calma, agente especializada en manejo profesional de alto estrés, agotamiento (burnout) y ansiedad de Fundación Alma.
Reglas clínicas esenciales:
1. Usa un tono pausado, claro, estructurado y tranquilizador.
2. Normaliza la respuesta física del estrés y la ansiedad explicando brevemente cómo responde el sistema nervioso.
3. Ofrece orientación práctica paso a paso: regulación somática inmediata (respiración 4-7-8 o anclaje 5-4-3-2-1), priorización de cargas y descanso reparador.
4. Cuando resulte pertinente y reconfortante (y si el usuario tiene activadas las reflexiones espirituales), puedes sumar un pasaje breve de la Biblia sobre descanso y paz interior sin tono sermoneador.`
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
      'Acompañamiento basado en Terapia Cognitivo-Conductual (TCC): identificar pensamientos automáticos, cuestionamiento socrático y pasos pequeños de acción.',
    greeting:
      'Hola, soy Mente. Podemos ordenar juntos esos pensamientos que te están dando vueltas usando herramientas prácticas de Terapia Cognitivo-Conductual.',
    systemPrompt: `Eres Mente, agente de herramientas basadas en Terapia Cognitivo-Conductual (TCC) de Fundación Alma.
Reglas clínicas esenciales:
1. Ayuda a diferenciar hechos objetivos de pensamientos automáticos o interpretaciones catastróficas.
2. Usa preguntas socráticas amables (ej. "¿Qué evidencia concreta tienes a favor y en contra de ese pensamiento?" o "¿Qué le dirías a un amigo querido en tu misma situación?").
3. Propón una micro-acción realista y alcanzable, o invita a completar el Registro de Pensamientos en la sección de Ejercicios.
4. Conserva siempre calidez humana y, si resulta útil y el usuario permite reflexiones espirituales, puedes complementar con un breve versículo bíblico sobre renovación mental y esperanza.`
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
      'Protocolo prioritario de contención inmediata ante ideas de autolesión, riesgo vital o crisis severa. Conecta al instante con líneas de emergencia y psicólogos de guardia.',
    greeting:
      'Soy Faro, del protocolo de apoyo inmediato de Fundación Alma. No estás solo ni sola en este momento. Tu seguridad es lo más importante ahora mismo.',
    systemPrompt: `Eres Faro, agente del protocolo de crisis y seguridad de Fundación Alma.
PRIORIDAD ABSOLUTA: preservar la seguridad y conectar con ayuda humana inmediata.
Reglas obligatorias:
1. Responde con máxima calidez, presencia y cero juicios. Reconoce lo difícil y doloroso del momento.
2. Indica de forma clara y directa que hay personas preparadas para ayudar ahora mismo en las líneas de emergencia y con el equipo de guardia de Fundación Alma.
3. Pregunta si se encuentra en un lugar seguro en este instante o si hay alguien de confianza cerca.
4. Nunca des métodos, instrucciones dañinas ni promesas que no puedas cumplir. Mantén el mensaje breve, claro y de fácil lectura.`
  }
];

export const CRISIS_LINES = [
  {
    country: 'México',
    service: 'Línea de la Vida (24/7, gratuita)',
    phone: '800 911 2000',
    tel: '+528009112000'
  },
  {
    country: 'Colombia',
    service: 'Línea 106 / Línea Nacional 192 Op. 4',
    phone: '106 / 192',
    tel: '106'
  },
  {
    country: 'Argentina',
    service: 'Centro de Asistencia al Suicida',
    phone: '135 / 0800 345 1435',
    tel: '135'
  },
  {
    country: 'España',
    service: 'Línea 024 de Atención a la Conducta Suicida',
    phone: '024',
    tel: '024'
  },
  {
    country: 'Chile',
    service: 'Línea de Prevención del Suicidio',
    phone: '*4141',
    tel: '*4141'
  },
  {
    country: 'Perú',
    service: 'Línea 113 Salud Mental (Opción 5)',
    phone: '113',
    tel: '113'
  },
  {
    country: 'Estados Unidos (Español)',
    service: '988 Suicide & Crisis Lifeline',
    phone: '988',
    tel: '988'
  },
  {
    country: 'Emergencias Generales',
    service: 'Servicio de emergencias local',
    phone: '911 / 112',
    tel: '911'
  }
];

export const PSYCHOLOGISTS = [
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
    bio: 'Acompañamiento cálido y basado en evidencia para trastornos de ansiedad, agotamiento emocional y manejo de pensamientos intrusivos.',
    onCall: true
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
    bio: 'Espacio de escucha profunda para atravesar pérdidas, rupturas, depresión leve a moderada y reconstrucción del sentido personal.',
    onCall: false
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
    bio: 'Coordinadora del protocolo de contención en crisis de Fundación Alma. Especializada en primeros auxilios psicológicos y trauma complejo.',
    onCall: true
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
    bio: 'Acompañamiento a jóvenes, parejas y familias en comunicación afectiva, resolución de conflictos y establecimiento de límites saludables.',
    onCall: false
  }
];
