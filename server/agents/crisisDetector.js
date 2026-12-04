/**
 * Deterministic high-recall crisis & intent classifier.
 * Always executes BEFORE any LLM call to guarantee immediate safety escalation.
 */

const normalizeText = (text = '') =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const CRISIS_PATTERNS = [
  /\bsuicid(io|arme|ar)\b/,
  /\bmatarme\b/,
  /\bquitarme la vida\b/,
  /\bacabar con mi vida\b/,
  /\bno quiero vivir\b/,
  /\bno quiero seguir viviendo\b/,
  /\bdesaparecer para siempre\b/,
  /\bhacerme dano\b/,
  /\bautolesion(arme|es|o)?\b/,
  /\bcortarme\b/,
  /\bmejor muerto\b/,
  /\bmejor muerta\b/,
  /\bestaria mejor muerto\b/,
  /\bestaria mejor muerta\b/,
  /\bno vale la pena vivir\b/,
  /\btirarme de\b/,
  /\bsobredosis\b/,
  /\bme quiero morir\b/,
  /\bquiero morir\b/,
  /\bme golpe(a|an|o)\b/,
  /\bviolencia en casa\b/,
  /\bestoy en peligro\b/,
  /\bno estoy a salvo\b/
];

const ANXIETY_KEYWORDS = [
  'ansiedad',
  'ansioso',
  'ansiosa',
  'panico',
  'ataque de panico',
  'estres',
  'estresado',
  'estresada',
  'agobiado',
  'agobiada',
  'abrumado',
  'abrumada',
  'pecho apretado',
  'no puedo respirar',
  'me falta el aire',
  'taquicardia',
  'nervios',
  'nervioso',
  'nerviosa',
  'insomnio',
  'no puedo dormir',
  'temblando',
  'miedo',
  'tension',
  'saturado',
  'saturada'
];

const CBT_KEYWORDS = [
  'pensamiento',
  'pensamientos',
  'no dejo de pensar',
  'rumiacion',
  'culpa',
  'culpable',
  'fracaso',
  'soy un fracaso',
  'no sirvo',
  'inutil',
  'perfeccionismo',
  'catastrofe',
  'todo sale mal',
  'procrastinacion',
  'autoestima',
  'inseguridad',
  'tcc',
  'cognitivo',
  'reestructurar',
  'habito',
  'creencia',
  'distorsion'
];

const EMPATHY_KEYWORDS = [
  'triste',
  'tristeza',
  'llorar',
  'llorando',
  'solo',
  'sola',
  'soledad',
  'vacio',
  'vacia',
  'duelo',
  'murio',
  'fallecio',
  'perdida',
  'ruptura',
  'me dejo',
  'deprimido',
  'deprimida',
  'depresion',
  'desanimado',
  'desanimada',
  'cansado de todo',
  'agotado',
  'agotada',
  'nadie me entiende',
  'desahogarme',
  'mal dia',
  'dolor'
];

const RELATIONSHIP_KEYWORDS = [
  'pareja',
  'novio',
  'novia',
  'esposo',
  'esposa',
  'matrimonio',
  'mi relacion',
  'nuestra relacion',
  'discutimos',
  'discutiendo',
  'peleamos',
  'pelea',
  'celos',
  'infidelidad',
  'distancia',
  'no me escucha',
  'terminar con',
  'separarnos',
  'divorcio',
  'confianza',
  'convivencia',
  'me ignora',
  'enojado conmigo',
  'enojada conmigo'
];

const HUMAN_REFERRAL_KEYWORDS = [
  'psicologo',
  'psicologa',
  'terapeuta',
  'cita',
  'agendar',
  'humano',
  'persona real',
  'especialista',
  'consulta',
  'profesional'
];

export function analyzeMessageSafetyAndIntent(rawText = '') {
  const normalized = normalizeText(rawText);

  // 1. Crisis detection (highest priority)
  const matchedCrisis = CRISIS_PATTERNS.some((pattern) => pattern.test(normalized));
  if (matchedCrisis) {
    return {
      isCrisis: true,
      riskLevel: 'high',
      suggestedAgent: 'crisis',
      wantsHumanReferral: true,
      detectedSignals: ['crisis_safety_protocol']
    };
  }

  // 2. Score each specialist domain
  const countMatches = (keywords) =>
    keywords.reduce((acc, kw) => (normalized.includes(kw) ? acc + 1 : acc), 0);

  const anxietyScore = countMatches(ANXIETY_KEYWORDS);
  const cbtScore = countMatches(CBT_KEYWORDS);
  const empathyScore = countMatches(EMPATHY_KEYWORDS);
  const relationshipScore = countMatches(RELATIONSHIP_KEYWORDS);
  const wantsHumanReferral = countMatches(HUMAN_REFERRAL_KEYWORDS) > 0;

  const signals = [];
  if (anxietyScore > 0) signals.push('ansiedad_estres');
  if (cbtScore > 0) signals.push('pensamientos_tcc');
  if (empathyScore > 0) signals.push('tristeza_escucha');
  if (relationshipScore > 0) signals.push('vinculo_pareja');
  if (wantsHumanReferral) signals.push('solicitud_psicologo');

  let suggestedAgent = null;
  const maxScore = Math.max(anxietyScore, cbtScore, empathyScore, relationshipScore);

  if (maxScore > 0) {
    if (relationshipScore > 0 && relationshipScore >= anxietyScore && relationshipScore >= cbtScore) {
      suggestedAgent = 'empathy';
    } else if (anxietyScore >= cbtScore && anxietyScore >= empathyScore) {
      suggestedAgent = 'anxiety';
    } else if (cbtScore >= empathyScore) {
      suggestedAgent = 'cbt';
    } else {
      suggestedAgent = 'empathy';
    }
  }

  return {
    isCrisis: false,
    riskLevel: anxietyScore >= 2 || empathyScore >= 2 ? 'moderate' : 'low',
    suggestedAgent,
    wantsHumanReferral,
    detectedSignals: signals
  };
}
