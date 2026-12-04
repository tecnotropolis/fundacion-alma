/**
 * Stateful Professional Clinical Consultation Engine (Spanish) for Fundación Alma.
 * Conducts a natural, empathetic, multi-turn psychological consultation with memory:
 * - Tracks session phase (opening -> exploration -> deepening -> guidance -> integration)
 * - Remembers topic, people mentioned, symptoms, timeframe, and already-asked angles
 * - Handles brief human replies ("hola", "mal", "sí", "no sé", "¿qué hago?") fluently
 * - Never repeats questions or spams exercise/scripture cards
 */

import { analyzeMessageSafetyAndIntent } from './crisisDetector.js';
import { pickRelevantScripture } from './scriptureLibrary.js';

function norm(text = '') {
  return String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasAny(normalized, list) {
  return list.some((k) => normalized.includes(k));
}

function extractContextUpdates(rawText, state) {
  const n = norm(rawText);

  // Detect topic with nuance
  if (hasAny(n, ['pareja', 'novio', 'novia', 'esposo', 'esposa', 'matrimonio', 'discutimos', 'peleamos', 'celos', 'infidelidad', 'separarnos', 'divorcio', 'mi relacion', 'nuestra relacion'])) {
    state.topic = 'relationship';
  } else if (hasAny(n, ['trabajo', 'jefe', 'oficina', 'empresa', 'sueldo', 'despido', 'laboral', 'burnout', 'negocio', 'clientes'])) {
    state.topic = 'work_stress';
  } else if (hasAny(n, ['duelo', 'murio', 'fallecio', 'perdida', 'luto', 'velorio', 'se fue de este mundo'])) {
    state.topic = 'grief';
  } else if (hasAny(n, ['depres', 'sin ganas', 'vacio', 'no disfruto', 'todo me da igual', 'no quiero levantarme', 'desanimado', 'desanimada'])) {
    state.topic = 'depression';
  } else if (hasAny(n, ['ansied', 'panico', 'pecho apretado', 'taquicardia', 'me falta el aire', 'no puedo respirar', 'nervios', 'miedo constante'])) {
    state.topic = 'anxiety';
  } else if (hasAny(n, ['dormir', 'insomnio', 'madrugada', 'pesadillas', 'no descanso'])) {
    state.topic = 'sleep';
  } else if (hasAny(n, ['decision', 'decidir', 'no se que hacer', 'duda', 'elegir', 'cambiar de', 'dejarlo', 'dejarla'])) {
    state.topic = 'decision';
  } else if (hasAny(n, ['mama', 'papa', 'madre', 'padre', 'hijos', 'hijo', 'hija', 'familia', 'hermano', 'hermana'])) {
    state.topic = 'family';
  } else if (hasAny(n, ['triste', 'llorar', 'llorando', 'solo', 'sola', 'soledad', 'dolor', 'herido', 'herida'])) {
    if (!state.topic || state.topic === 'general') state.topic = 'sadness';
  } else if (hasAny(n, ['culpa', 'fracaso', 'no sirvo', 'autoestima', 'insegur', 'perfeccion', 'pensamientos'])) {
    state.topic = 'self_esteem';
  } else if (!state.topic) {
    state.topic = 'general';
  }

  // Extract people mentioned
  const peopleMap = [
    ['mi pareja', 'tu pareja'],
    ['mi esposo', 'tu esposo'],
    ['mi esposa', 'tu esposa'],
    ['mi novio', 'tu novio'],
    ['mi novia', 'tu novia'],
    ['mi jefe', 'tu jefe'],
    ['mi jefa', 'tu jefa'],
    ['mi mama', 'tu mamá'],
    ['mi madre', 'tu madre'],
    ['mi papa', 'tu papá'],
    ['mi padre', 'tu padre'],
    ['mis hijos', 'tus hijos'],
    ['mi hijo', 'tu hijo'],
    ['mi hija', 'tu hija'],
    ['mi familia', 'tu familia']
  ];
  for (const [k, label] of peopleMap) {
    if (n.includes(k) && !state.people.includes(label)) {
      state.people.push(label);
    }
  }

  // Extract duration if mentioned
  const durMatch = n.match(/(\d+|varios|muchos|unos|pocos|hace)\s+(dias|semanas|meses|anos|horas)/);
  if (durMatch) {
    state.duration = durMatch[0];
  } else if (hasAny(n, ['desde hace tiempo', 'hace mucho', 'toda la vida', 'siempre'])) {
    state.duration = 'desde hace bastante tiempo';
  } else if (hasAny(n, ['hoy', 'anoche', 'ayer', 'esta manana'])) {
    state.duration = state.duration || 'recientemente';
  }

  // Extract physical/emotional symptoms
  const symptomChecks = [
    ['dormir', 'dificultad para dormir'],
    ['insomnio', 'insomnio'],
    ['pecho', 'opresión en el pecho'],
    ['aire', 'sensación de falta de aire'],
    ['llorar', 'ganas de llorar'],
    ['llorando', 'llanto'],
    ['cansad', 'cansancio acumulado'],
    ['agotad', 'agotamiento'],
    ['culpa', 'culpa'],
    ['rabia', 'frustración o enojo'],
    ['enoj', 'enojo'],
    ['miedo', 'miedo'],
    ['soledad', 'sensación de soledad'],
    ['vacio', 'sensación de vacío']
  ];
  for (const [k, label] of symptomChecks) {
    if (n.includes(k) && !state.symptoms.includes(label)) {
      state.symptoms.push(label);
    }
  }

  // Remember meaningful user statements (skip 1-word replies)
  if (rawText.trim().length > 18) {
    const clean = rawText.trim().replace(/\s+/g, ' ');
    state.lastSubstantiveNote = clean.length > 95 ? clean.slice(0, 92).trim() + '…' : clean;
  }

  return state;
}

function nextUniqueReply(state, key, text) {
  if (!state.usedAngles.includes(key)) {
    state.usedAngles.push(key);
  }
  return text;
}

export function runClinicalConsultation({
  session,
  userText,
  userName = '',
  includeSpiritualReflections = true
}) {
  if (!session.clinicalState) {
    session.clinicalState = {
      topic: 'general',
      people: [],
      symptoms: [],
      duration: null,
      usedAngles: [],
      toolsOffered: [],
      turnCount: 0,
      lastPromptType: 'opening',
      lastSubstantiveNote: null
    };
  }

  const st = session.clinicalState;
  st.turnCount += 1;

  const analysis = analyzeMessageSafetyAndIntent(userText);
  const n = norm(userText);
  const firstName = (userName || '').trim().split(/\s+/)[0];
  const nameCall = firstName ? `, ${firstName}` : '';

  // 1. ABSOLUTE PRIORITY: Crisis safety protocol
  if (analysis.isCrisis) {
    return {
      agentId: 'crisis',
      agentName: 'Dra. Sofía · Protocolo de Seguridad',
      agentRole: 'Atención Inmediata',
      replyText: `Gracias por animarte a decirme esto${nameCall}. Lamento muchísimo que el dolor se sienta tan abrumador en este instante, y quiero que sepas que no estás solo ni sola aquí.

Tu seguridad ahora mismo está por encima de cualquier otra cosa. Aquí debajo tienes acceso directo a líneas gratuitas de atención humana 24/7 y al equipo de guardia de Fundación Alma para que alguien te acompañe hoy mismo.

¿Puedes contarme si ahora mismo estás en un lugar físicamente seguro o si hay alguna persona de confianza cerca de ti?`,
      analysis,
      uiActions: {
        showCrisisCard: true,
        recommendedExercise: null,
        recommendedSoundscape: null,
        scriptureCard: null,
        offerHumanReferral: true
      }
    };
  }

  // Update stateful clinical memory from this message
  extractContextUpdates(userText, st);

  const isGreetingOnly = /^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal|como estas|ola)[!.?\s]*$/.test(n);
  const isThanksOrClosing = hasAny(n, ['gracias', 'me siento mejor', 'me ayudo mucho', 'te agradezco', 'ya estoy mas tranquilo', 'ya estoy mas tranquila', 'muchas gracias']);
  const isAskingAdvice = hasAny(n, ['que hago', 'que debo hacer', 'que me recomiendas', 'como puedo', 'ayudame a', 'dame un consejo', 'que opinas', 'necesito soluciones', 'como salgo', 'como manejo']);
  const isShortReply = n.split(' ').length <= 4;
  const isUncertain = hasAny(n, ['no se', 'ni idea', 'no lo se', 'es dificil explicar', 'supongo', 'creo que si', 'si', 'exacto', 'asi es', 'tal cual']);
  const isBadShort = isShortReply && hasAny(n, ['mal', 'horrible', 'fatal', 'terrible', 'triste', 'cansado', 'cansada', 'estresado', 'estresada', 'ansioso', 'ansiosa', 'abrumado', 'abrumada']);

  let reply = '';
  let recommendedExercise = null;
  let recommendedSoundscape = null;
  let scriptureCard = null;
  let offerHumanReferral = false;

  const personRef = st.people.length ? st.people[st.people.length - 1] : null;
  const durRef = st.duration ? ` (${st.duration})` : '';
  const symptomRef = st.symptoms.length ? st.symptoms[st.symptoms.length - 1] : null;

  // --- CASE A: Natural Greeting ---
  if (isGreetingOnly && st.turnCount <= 2) {
    reply = `Hola${nameCall}, me alegra saludarte. Toma un segundo para acomodarte — este es tu espacio privado y vamos completamente a tu ritmo.

Cuéntame, ¿cómo ha estado tu día o qué te animó a iniciar esta consulta hoy?`;
    st.lastPromptType = 'opening';
  }
  // --- CASE B: Gratitude / Feeling Better ---
  else if (isThanksOrClosing) {
    reply = `Me alegra mucho escucharte un poco más tranquilo${nameCall}. Darte el permiso de hablar con honestidad sobre lo que sientes ya es un trabajo emocional muy valioso.

Si te ayuda consolidar lo que conversamos hoy, puedes anotar una frase breve en tu Diario Emocional o volver a escribirme cuando lo necesites. ¿Hay algo más que quieras dejar sobre la mesa antes de cerrar por hoy?`;
    st.lastPromptType = 'closing';
  }
  // --- CASE C: Very Short "Mal / Cansado / Triste" ---
  else if (isBadShort && !st.usedAngles.includes('short_checkin')) {
    reply = nextUniqueReply(
      st,
      'short_checkin',
      `Siento que hoy esté siendo un día pesado${nameCall}. No hace falta tenerlo todo ordenado para empezar a hablar.

Si pudieras señalar una sola cosa —algo que ocurrió hoy o un peso que vienes cargando desde hace días—, ¿qué es lo que más te está afectando en este momento?`
    );
    st.lastPromptType = 'explore_trigger';
  }
  // --- CASE D: Human Psychologist Request ---
  else if (analysis.wantsHumanReferral) {
    reply = `Me parece una decisión muy cuidada buscar acompañamiento directo con un psicólogo de nuestro equipo${nameCall}. En Fundación Alma puedes elegir especialista por videollamada, chat clínico o presencial, y además decidir si quieres llevar un resumen anónimo de lo que ya hemos conversado para no empezar desde cero.

Te dejo aquí abajo el acceso directo a la agenda. Mientras tanto, si quieres, podemos resumir juntos cuál sería el objetivo principal que te gustaría llevar a esa primera sesión.`;
    offerHumanReferral = true;
  }
  // --- CASE E: User Explicitly Asks "What should I do / Give me guidance" ---
  else if (isAskingAdvice) {
    if (st.topic === 'relationship') {
      reply = `Vamos a aterrizarlo en pasos concretos y cuidando tu paz${nameCall}. Cuando un vínculo atraviesa tensión${personRef ? ` con ${personRef}` : ''}, intentar resolverlo todo en una sola discusión suele desgastar más. Te sugiero empezar por estos tres pasos:

1. **Identifica tu necesidad central antes de hablar**: escribe en una línea qué necesitas realmente (ser escuchado, acuerdos claros, respeto o un espacio para pensar) sin empezar por el reclamo.
2. **Elige un momento tranquilo y habla desde el "yo"**: por ejemplo, *"Cuando pasa X, yo me siento Y, y me ayudaría mucho que intentemos Z"*. Eso baja la actitud defensiva del otro.
3. **Observa hechos, no solo promesas**: tras expresar tu límite con serenidad, date unos días para ver si hay disposición real de cuidado mutuo antes de tomar una decisión mayor.

¿Cuál de estos pasos sientes más viable dar esta semana, o quieres que ensayemos juntos exactamente cómo decírselo?`;
      st.lastPromptType = 'practice_dialogue';
    } else if (st.topic === 'work_stress' || st.topic === 'anxiety' || st.topic === 'sleep') {
      reply = `Cuando el nivel de tensión ya está afectando tu cuerpo${symptomRef ? ` (${symptomRef})` : ''}, el primer paso profesional no es forzarte a rendir más, sino bajar la activación del sistema nervioso para recuperar claridad. Probemos esto en orden:

1. **Pausa fisiológica de 3 minutos**: una respiración con exhalación más larga (como el 4-7-8) le envía una señal directa al nervio vago de que no hay peligro inmediato.
2. **Vaciamiento mental**: saca de tu cabeza lo que te abruma anotando solo **las 2 cosas** que sí dependen de ti hoy y posponiendo conscientemente el resto hasta mañana.
3. **Límite de desconexión**: fija una hora concreta hoy para soltar pantallas y exigencias al menos 45 minutos antes de acostarte.

¿Te gustaría que hagamos juntos una pausa breve de respiración ahora, o prefieres que ordenemos aquí mismo qué cargas puedes soltar hoy?`;
      if (!st.toolsOffered.includes('breathing')) {
        recommendedExercise = {
          id: 'breathing',
          title: 'Respiración Guiada 4-7-8',
          duration: '3 min',
          subtitle: 'Baja la activación física de la ansiedad ahora'
        };
        st.toolsOffered.push('breathing');
      }
      if (!st.toolsOffered.includes('sound')) {
        recommendedSoundscape =
          st.topic === 'sleep'
            ? { id: 'binaural', title: 'Ondas Theta · Descanso', category: 'Frecuencia', subtitle: 'Pulso suave para conciliar el sueño' }
            : { id: 'ocean', title: 'Olas del Mar al Alba', category: 'Naturaleza', subtitle: 'Sonido suave de fondo mientras conversamos' };
        st.toolsOffered.push('sound');
      }
    } else if (st.topic === 'depression' || st.topic === 'sadness') {
      reply = `Cuando hay un agotamiento emocional profundo${durRef}, intentar hacer cambios enormes suele generar más frustración. En psicología trabajamos con **activación conductual gradual**, paso a paso:

1. **Baja la vara por hoy**: elige una única micro-acción de autocuidado alcanzable en 5 minutos (ducharte con calma, tomar agua, salir unos minutos a la luz natural o comer algo tibio).
2. **No te aísles del todo**: envía un mensaje breve a una persona de confianza —no hace falta contar todo, solo mantener un hilo de conexión.
3. **Evalúa apoyo continuo**: si este desánimo lleva más de dos semanas acompañándote, una valoración con un psicólogo de Fundación Alma puede darte un plan terapéutico a tu medida.

De estas opciones, ¿cuál sientes que hoy sí tendrías energía de intentar, aunque sea en pequeño?`;
      offerHumanReferral = true;
    } else {
      reply = `Para acompañarte con claridad sin darte una respuesta genérica${nameCall}, hagamos un ejercicio rápido de enfoque:

1. **Separa lo urgente de lo importante**: de todo lo que hoy te quita paz, ¿cuál es el punto que más peso tiene?
2. **Distingue qué está bajo tu control hoy** y qué depende de terceros o del tiempo.
3. **Define un solo paso pequeño y realista** para las próximas 24 horas que te devuelva sensación de dirección.

Si quieres, dime qué opción o dilema tienes enfrente ahora mismo y lo analizamos juntos con calma.`;
    }
    st.lastPromptType = 'action_plan';
  }
  // --- CASE F: Organic Multi-Turn Clinical Consultation by Topic & Phase ---
  else if (st.topic === 'relationship') {
    if (!st.usedAngles.includes('rel_explore')) {
      reply = nextUniqueReply(
        st,
        'rel_explore',
        `Gracias por abrir este tema con tanta honestidad${nameCall}. Cuando algo duele o se tensa${
          personRef ? ` con ${personRef}` : ' en tu relación'
        }, termina filtrándose en todo lo demás: el descanso, el humor y la tranquilidad del día.

Para entender bien lo que estás viviendo sin quedarnos en la superficie: cuando surge esa tensión o esa distancia, ¿qué es lo que más te duele por debajo —sentir que no te escuchan, cansancio de repetir lo mismo o miedo a que el vínculo se desgaste?`
      );
      st.lastPromptType = 'rel_root';
    } else if (!st.usedAngles.includes('rel_pattern')) {
      reply = nextUniqueReply(
        st,
        'rel_pattern',
        `Escucho cuánto peso te deja sentir eso${
          symptomRef ? `, sobre todo cargando también con ${symptomRef}` : ''
        }. Muchas veces, sin darnos cuenta, dos personas que se quieren quedan atrapadas en un ciclo donde uno se cierra o se defiende y el otro insiste desde el dolor, y al final ninguno logra sentirse comprendido.

Cuéntame un poco: cuando has intentado hablar de esto${personRef ? ` con ${personRef}` : ''}, ¿cómo suele reaccionar y cómo terminas sintiéndote tú después de esa charla?`
      );
      if (includeSpiritualReflections && !st.toolsOffered.includes('scripture')) {
        scriptureCard = pickRelevantScripture({ agentId: 'empathy', userText, detectedSignals: ['vinculo_pareja'] });
        st.toolsOffered.push('scripture');
      }
      st.lastPromptType = 'rel_communication';
    } else if (!st.usedAngles.includes('rel_boundary')) {
      reply = nextUniqueReply(
        st,
        'rel_boundary',
        `Eso que describes explica muy bien por qué te sientes desgastado. No puedes controlar cómo reacciona la otra persona, pero sí puedes recuperar claridad sobre lo que tú necesitas y qué límites cuidan tu bienestar.

Si hoy pudieras decirle una sola verdad honesta y serena —sin reproches, solo hablando desde cómo te sientes tú—, ¿qué frase te gustaría que escuchara? Si quieres, escríbela aquí y la pulimos juntos.`
      );
      st.lastPromptType = 'rel_practice';
    } else {
      reply = `Qué valioso ir poniendo esto en palabras tan claras${nameCall}. Fíjate en la diferencia entre reaccionar desde la herida del momento y hablar sabiendo exactamente qué necesitas y qué límite estás dispuesto a sostener.

¿Cómo te sientes ahora al mirarlo con un poco más de perspectiva? Si quieres, podemos ensayar la conversación o revisar qué decisión te traería mayor paz esta semana.`;
      offerHumanReferral = st.turnCount >= 5;
    }
  } else if (st.topic === 'anxiety' || st.topic === 'work_stress' || st.topic === 'sleep') {
    if (!st.usedAngles.includes('anx_validate')) {
      reply = nextUniqueReply(
        st,
        'anx_validate',
        `Te escucho con mucha atención${nameCall}. Cuando el estrés o la ansiedad se sostienen${durRef}${
          symptomRef ? ` y el cuerpo empieza a hablar a través de ${symptomRef}` : ''
        }, es completamente normal sentirse al límite o sin aire para pensar con claridad.

Antes de buscar soluciones rápidas, quiero entender mejor tu momento: ¿esto empezó a intensificarse a raíz de una situación puntual${
          personRef ? ` relacionada con ${personRef}` : ''
        }, o sientes que es una acumulación que vienes sosteniendo sin descanso?`
      );
      if (!st.toolsOffered.includes('sound')) {
        recommendedSoundscape =
          st.topic === 'sleep'
            ? { id: 'binaural', title: 'Ondas Theta · Descanso', category: 'Frecuencia', subtitle: 'Sonido suave de fondo si quieres bajar revoluciones ahora' }
            : { id: 'freq432', title: 'Frecuencia 432 Hz · Calma', category: 'Frecuencia', subtitle: 'Ambiente suave opcional mientras conversamos' };
        st.toolsOffered.push('sound');
      }
      st.lastPromptType = 'anx_origin';
    } else if (!st.usedAngles.includes('anx_body')) {
      reply = nextUniqueReply(
        st,
        'anx_body',
        `Tiene muchísimo sentido que te sientas así considerando toda la carga que describes. Tu sistema nervioso ha estado en modo alerta demasiado tiempo, intentando anticipar problemas incluso cuando necesitas descansar.

Cuando la mente se acelera de esa manera, primero ayuda darle una señal física de seguridad al cuerpo y luego separar qué depende realmente de hoy. ¿En qué momento del día notas que esta ansiedad o tensión se vuelve más intensa?`
      );
      if (!st.toolsOffered.includes('breathing')) {
        recommendedExercise = {
          id: 'breathing',
          title: 'Respiración Guiada 4-7-8',
          duration: '3 min',
          subtitle: 'Baja la presión física en 4 ciclos guiados'
        };
        st.toolsOffered.push('breathing');
      }
      st.lastPromptType = 'anx_timing';
    } else if (!st.usedAngles.includes('anx_reframe')) {
      reply = nextUniqueReply(
        st,
        'anx_reframe',
        `Entiendo perfectamente ese patrón. Cuando el cansancio se junta con la presión, la mente tiende a convencernos de que si no resolvemos todo ya, algo grave va a pasar.

Hagamos una prueba de realidad juntos: de todo lo que hoy te genera esa presión, ¿qué es lo único que de verdad necesita tu atención hoy, y qué te permitirías soltar o delegar aunque no quede perfecto?`
      );
      if (includeSpiritualReflections && !st.toolsOffered.includes('scripture')) {
        scriptureCard = pickRelevantScripture({ agentId: 'anxiety', userText, detectedSignals: ['ansiedad_estres'] });
        st.toolsOffered.push('scripture');
      }
      st.lastPromptType = 'anx_priority';
    } else {
      reply = `Me parece un paso muy sano empezar a diferenciar tus responsabilidades reales de la sobreexigencia${nameCall}. Recuerda que descansar no es perder el tiempo: es lo que te permite volver a decidir con lucidez.

¿Qué pequeño acuerdo contigo mismo te gustaría hacer hoy para proteger al menos 20 minutos de calma real?`;
      offerHumanReferral = st.turnCount >= 5;
    }
  } else if (st.topic === 'depression' || st.topic === 'sadness' || st.topic === 'grief') {
    if (!st.usedAngles.includes('sad_hold')) {
      reply = nextUniqueReply(
        st,
        'sad_hold',
        `Gracias por confiarme esto${nameCall}. Lamento mucho que estés atravesando un momento tan gris y pesado${durRef}. Aquí no te voy a pedir que "le eches ganas" ni que te fuerces a estar positivo: lo que sientes tiene peso y merece ser escuchado con respeto.

Cuéntame a tu ritmo: ¿cómo han sido tus últimos días en lo cotidiano —el sueño, la energía, las ganas de hacer tus cosas— y hay alguien en tu entorno que sepa cómo te sientes realmente?`
      );
      st.lastPromptType = 'sad_daily';
    } else if (!st.usedAngles.includes('sad_meaning')) {
      reply = nextUniqueReply(
        st,
        'sad_meaning',
        `Escucho el desgaste que implica levantarte cada día cargando con eso${
          symptomRef ? ` y sintiendo ${symptomRef}` : ''
        }. Cuando la tristeza o el desánimo se prolongan, es muy común empezar a sentir culpa por "no rendir como antes", pero ese cansancio es una señal de que necesitas cuidado, no crítica.

Si miras hacia adentro sin juzgarte, ¿qué sientes que te está pesando más en este momento: una pérdida o cambio concreto, el agotamiento sostenido o la sensación de estar llevándolo solo?`
      );
      if (!st.toolsOffered.includes('sound')) {
        recommendedSoundscape = {
          id: 'rain',
          title: 'Lluvia Suave en el Bosque',
          category: 'Naturaleza',
          subtitle: 'Sonido cálido de acompañamiento mientras conversamos'
        };
        st.toolsOffered.push('sound');
      }
      if (includeSpiritualReflections && !st.toolsOffered.includes('scripture')) {
        scriptureCard = pickRelevantScripture({
          agentId: 'empathy',
          userText,
          detectedSignals: ['tristeza_escucha']
        });
        st.toolsOffered.push('scripture');
      }
      st.lastPromptType = 'sad_root';
    } else if (!st.usedAngles.includes('sad_step')) {
      reply = nextUniqueReply(
        st,
        'sad_step',
        `Gracias por ponerlo en palabras tan sinceras. A veces, cuando la tristeza ocupa tanto espacio, nos ayuda muchísimo dejar de pelear por "sentirnos bien de golpe" y concentrarnos solo en atravesar hoy con un poco más de ternura hacia nosotros mismos.

¿Cuál sería un gesto muy pequeño y compasivo contigo hoy —algo que no te exija demasiada energía— y te gustaría además explorar una sesión con un psicólogo de Fundación Alma para acompañarte con continuidad?`
      );
      offerHumanReferral = true;
      st.lastPromptType = 'sad_care';
    } else {
      reply = `Sigo aquí contigo${nameCall}. Ir reconociendo lo que sientes sin esconderlo ya empieza a abrir un poco de aire en medio del peso.

¿Cómo te sientes después de haber podido hablar de esto un rato, y qué necesitas para el resto de tu día hoy?`;
    }
  } else if (st.topic === 'self_esteem' || st.topic === 'decision') {
    if (!st.usedAngles.includes('dec_explore')) {
      reply = nextUniqueReply(
        st,
        'dec_explore',
        `Es muy desgastante cuando la mente entra en bucle dando vueltas sobre lo mismo sin encontrar una salida clara${nameCall}. A veces el bloqueo no viene de falta de capacidad, sino del miedo a equivocarnos o a decepcionar a otros.

Cuéntame con tus propias palabras: ¿qué pensamiento o decisión concreta te está quitando más paz en este momento, y qué es lo que más temes que pase si eliges un camino u otro?`
      );
      st.lastPromptType = 'dec_fear';
    } else if (!st.usedAngles.includes('dec_reframe')) {
      reply = nextUniqueReply(
        st,
        'dec_reframe',
        `Qué importante identificar ese miedo con claridad. Fíjate cómo cuando lo miras de frente deja de ser una nube difusa y empieza a volverse algo que podemos evaluar con objetividad.

Hagamos una pregunta clásica de consulta: si una persona a la que quieres mucho estuviera exactamente en tus zapatos hoy, ¿qué consejo honesto y compasivo le darías tú?`
      );
      if (!st.toolsOffered.includes('cbt')) {
        recommendedExercise = {
          id: 'cbt',
          title: 'Registro de Pensamientos TCC',
          duration: '5 min',
          subtitle: 'Ordena hechos y pensamientos en 4 pasos breves'
        };
        st.toolsOffered.push('cbt');
      }
      st.lastPromptType = 'dec_compassion';
    } else {
      reply = `Esa mirada que acabas de expresar tiene mucha más sabiduría y equilibrio que la autocrítica con la que empezamos${nameCall}.

Con eso en mente, ¿cuál sientes que sería el primer paso pequeño y realista que te acercaría a la tranquilidad que buscas?`;
      if (includeSpiritualReflections && !st.toolsOffered.includes('scripture')) {
        scriptureCard = pickRelevantScripture({ agentId: 'cbt', userText, detectedSignals: ['pensamientos_tcc'] });
        st.toolsOffered.push('scripture');
      }
    }
  } else {
    // General natural consultation flow (including short "sí / no sé" continuations)
    if (isUncertain && st.turnCount > 1) {
      reply = `Está completamente bien no tener todas las respuestas claras ahora mismo${nameCall}; precisamente para eso sirve este espacio, para ir desenredándolo poco a poco sin prisa.

Si cerraras los ojos un segundo y solo nombraras la emoción que más pesa hoy —por ejemplo cansancio, tristeza, enojo, confusión o ansiedad—, ¿cuál se acerca más a lo que sientes?`;
    } else if (!st.usedAngles.includes('gen_open')) {
      reply = nextUniqueReply(
        st,
        'gen_open',
        `Gracias por compartir eso conmigo${nameCall}. Quiero escucharte bien y acompañarte sin prisas.

Para entender mejor tu situación, cuéntame un poco más de contexto: ¿qué ha estado pasando últimamente alrededor de esto y cómo te ha hecho sentir en tu día a día?`
      );
    } else if (!st.usedAngles.includes('gen_deep')) {
      reply = nextUniqueReply(
        st,
        'gen_deep',
        `Se nota que esto lleva ocupando bastante espacio en tu mente${durRef}. A veces cargamos situaciones en silencio durante tanto tiempo que recién al ponerlas en palabras nos damos cuenta de cuánto nos estaban afectando.

De todo lo que me cuentas, ¿qué parte sientes que hoy te gustaría trabajar primero: aliviar cómo te sientes emocionalmente, ordenar una decisión o encontrar una manera distinta de manejar la situación?`
      );
    } else {
      reply = `Te sigo escuchando con atención${nameCall}. Cada detalle que compartes ayuda a ver con más claridad qué necesitas cuidar ahora mismo.

¿Qué te gustaría que cambiara en tu semana para empezar a sentir un poco más de alivio y tranquilidad?`;
      offerHumanReferral = st.turnCount >= 6;
    }
  }

  return {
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
    replyText: reply,
    analysis,
    uiActions: {
      showCrisisCard: false,
      recommendedExercise,
      recommendedSoundscape,
      scriptureCard,
      offerHumanReferral
    }
  };
}
