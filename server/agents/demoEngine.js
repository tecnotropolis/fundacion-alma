/**
 * Context-aware clinical demo dialogue engine in Spanish.
 * Provides empathetic, varied, multi-turn psychological accompaniment
 * when running without an external LLM API key.
 */

function extractKeySnippet(text = '') {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (clean.length <= 75) return clean;
  return clean.slice(0, 72).trim() + '…';
}

function includesAny(text, list) {
  const norm = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return list.some((k) => norm.includes(k));
}

export function generateDemoReply({
  agent,
  userMessage,
  history = [],
  analysis,
  latestMood,
  handoffOccurred
}) {
  const turnCount = history.filter((m) => m.sender === 'user').length;
  const snippet = extractKeySnippet(userMessage);

  // 1. CRISIS PROTOCOL (Faro)
  if (agent.id === 'crisis' || analysis.isCrisis) {
    if (turnCount <= 1) {
      return `Gracias por animarte a expresar algo tan difícil en este momento. Lamento profundamente que estés atravesando tanto dolor ahora mismo, y quiero que sepas que no tienes que cargarlo a solas.

Tu seguridad es lo más importante en este instante. Aquí abajo dejé acceso directo a líneas gratuitas de atención inmediata y al equipo de psicólogos de guardia de Fundación Alma para que una persona real te acompañe hoy mismo.

¿Puedes decirme si en este momento estás en un lugar físicamente seguro o si hay alguien de confianza cerca de ti?`;
    }
    return `Sigo aquí contigo. Respira despacio conmigo por un segundo y no te apresures. Lo que sientes ahora es muy intenso, pero mereces acompañamiento humano inmediato y real.

Por favor, utiliza el botón de llamada prioritaria o solicita la devolución inmediata de nuestra psicóloga de guardia justo debajo. Mientras tanto, cuéntame si pudiste comunicarte con alguien o si estás en un espacio seguro.`;
  }

  // 2. HUMAN REFERRAL EXPLICIT REQUEST
  if (analysis.wantsHumanReferral) {
    return `Me parece un paso muy valioso y responsable buscar acompañamiento con un psicólogo o psicóloga profesional de Fundación Alma. Nuestro equipo atiende por videollamada, chat clínico o presencialmente, y además puedes elegir si deseas compartir un resumen anónimo de esta charla para no empezar desde cero.

Te dejé aquí abajo un acceso directo al directorio para elegir especialista y horario. Mientras coordinas tu cita, si quieres puedes contarme un poco qué tema te gustaría priorizar en esa primera sesión.`;
  }

  // 3. ANXIETY & STRESS AGENT (Calma)
  if (agent.id === 'anxiety') {
    const intro = handoffOccurred
      ? `Hola, soy Calma, especialista de Fundación Alma en ansiedad y estrés. Sofía me compartió que estás pasando por un momento de mucha tensión y estoy aquí para ayudarte a bajar el ritmo.\n\n`
      : '';

    if (includesAny(userMessage, ['dormir', 'insomnio', 'noche', 'madrugada'])) {
      return `${intro}Cuando la mente sigue encendida por la noche, el agotamiento hace que cada preocupación se sienta mucho más grande. Es completamente comprensible que te sientas sin descanso.

Antes de intentar resolver todo hoy, podemos enviarle a tu sistema nervioso una señal física de seguridad. Te propongo hacer 3 ciclos de **Respiración 4-7-8** aquí mismo (te dejé el acceso abajo) para desacelerar el pulso. ¿Qué es lo que más vueltas te está dando en la cabeza cuando intentas dormir?`;
    }

    if (includesAny(userMessage, ['trabajo', 'jefe', 'estudio', 'examen', 'tiempo', 'saturad'])) {
      return `${intro}Esa sensación de estar al límite con tantas demandas encima agota muchísimo tanto el cuerpo como la claridad mental. No es debilidad tuya: es tu organismo avisando que lleva demasiada carga sostenida.

Probemos separar esto en dos pasos muy breves: primero, soltar un poco la tensión física con una pausa guiada; segundo, elegir una sola cosa que sí esté bajo tu control hoy. ¿Dónde notas más la ansiedad en tu cuerpo ahora mismo (pecho, estómago, hombros o mente acelerada)?`;
    }

    if (turnCount % 2 === 1) {
      return `${intro}Escucho con claridad lo abrumador que se está sintiendo esto ("${snippet}"). Cuando la ansiedad sube, el cuerpo activa una alarma real aunque no haya un peligro inmediato, y eso asusta o cansa muchísimo.

Vamos paso a paso, sin exigencias. Si te parece bien, puedes abrir ahora mismo el ejercicio interactivo de **Respiración 4-7-8** o el **Anclaje 5-4-3-2-1** que te dejé aquí abajo. ¿Qué ocurrió justo antes de que empezaras a sentir esta intensidad?`;
    }

    return `Gracias por describirlo con tanta honestidad. Ponerle palabras a lo que sientes ya empieza a quitarle un poco de fuerza a esa sensación de desborde.

Notar la emoción sin pelear contra ella ayuda a que la ola baje gradualmente. ¿Sientes que ahora mismo te ayudaría más un ejercicio guiado breve para regular el cuerpo, o prefieres que ordenemos juntos qué es lo que más te preocupa?`;
  }

  // 4. CBT / EXERCISES AGENT (Mente)
  if (agent.id === 'cbt') {
    const intro = handoffOccurred
      ? `Hola, soy Mente, agente de herramientas prácticas de Terapia Cognitivo-Conductual (TCC) en Fundación Alma. Me alegra acompañarte a ordenar estas ideas con calma.\n\n`
      : '';

    if (includesAny(userMessage, ['culpa', 'fracaso', 'inutil', 'no sirvo', 'todo mal'])) {
      return `${intro}Cuando estamos dolidos o agotados, la mente suele volverse un juez implacable y resumir todo en etiquetas duras y absolutas ("siempre", "nunca", "no sirvo"). Eso duele mucho, pero un pensamiento automático no es automáticamente un hecho.

Hagamos una pequeña prueba de realidad juntos: si una persona a la que quieres profundamente te contara exactamente esto que acabas de escribir, ¿qué le responderías tú con honestidad y compasión? También te dejé abajo el **Registro de Pensamientos TCC** por si quieres desarmarlo paso a paso.`;
    }

    if (turnCount % 2 === 1) {
      return `${intro}Es muy desgastante cuando un pensamiento entra en bucle y ocupa toda la atención. En Terapia Cognitivo-Conductual empezamos diferenciando dos cosas: el hecho concreto que ocurrió y la interpretación que nuestra mente construyó alrededor.

De lo que me compartes ("${snippet}"), ¿cuál dirías que es la frase exacta o el peor escenario que tu mente está repitiendo ahora? Podemos examinar juntos qué evidencia real tiene a favor y en contra.`;
    }

    return `Muy buen ejercicio el de observar ese pensamiento desde afuera en lugar de quedarte atrapado dentro de él. Fíjate cómo al ponerlo sobre la mesa aparece espacio para una mirada más equilibrada.

¿Qué pequeña acción concreta y realista (algo que te tome menos de 10 minutos hoy) te ayudaría a sentir un poco más de claridad o alivio frente a esta situación?`;
  }

  // 5. EMPATHY, DEPRESSION, SADNESS & ORGANIC RELATIONSHIP GUIDANCE (Alma)
  if (agent.id === 'empathy') {
    const intro = handoffOccurred
      ? `Hola, soy Clara, del equipo de acompañamiento emocional de Fundación Alma. Gracias por confiar este espacio; aquí puedes hablar con total libertad y sin juicios.\n\n`
      : '';

    const isRelationshipTopic =
      analysis?.detectedSignals?.includes('vinculo_pareja') ||
      includesAny(userMessage, [
        'pareja',
        'novio',
        'novia',
        'esposo',
        'esposa',
        'matrimonio',
        'discutimos',
        'peleamos',
        'celos',
        'infidelidad',
        'no me escucha',
        'relacion',
        'separarnos'
      ]);

    if (isRelationshipTopic) {
      if (includesAny(userMessage, ['celos', 'infidelidad', 'confianza', 'mentira'])) {
        return `${intro}Cuando se lastima la confianza o aparecen los celos y la incertidumbre, es muy difícil descansar emocionalmente porque la mente busca señales de peligro todo el tiempo. Es completamente comprensible que te sientas dolido o inquieto.

Antes de tomar una decisión apresurada desde la herida, vayamos al punto central: ¿qué ocurrió concretamente que detonó esta desconfianza, y qué necesitarías ver o escuchar con claridad para saber si puedes volver a sentir paz en ese vínculo?`;
      }

      if (includesAny(userMessage, ['discutimos', 'peleamos', 'pelea', 'no me escucha', 'distancia', 'ignora'])) {
        return `${intro}Es muy desgastante cuando las conversaciones con alguien que te importa terminan en distancia, silencios o discusiones repetidas. Muchas veces no se discute solo por el tema superficial del día, sino por lo que duele debajo: sentir que no nos escuchan o que cargamos solos.

Si miramos más allá de la última discusión, ¿qué es lo que realmente te habría gustado que tu pareja entendiera de ti en ese momento? Podemos ensayar juntos una forma serena y directa de expresarlo —hablando desde lo que tú sientes y necesitas— sin que la charla escale a reclamos.`;
      }

      if (turnCount % 2 === 1) {
        return `${intro}Gracias por abrir este tema con tanta sinceridad. Cuando algo pesa en la relación con tu pareja, termina afectando el descanso, el ánimo y hasta la claridad para tomar otras decisiones en tu día.

Para llegar al corazón de lo que estás viviendo sin darle rodeos: ¿qué es lo que hoy más te está doliendo o generando dudas en tu relación —la comunicación, los límites o sentirte solo aun estando acompañado?`;
      }

      return `Lo que describes toca un punto muy real y valioso. A veces cuando ordenamos en voz alta qué necesitamos y qué límites son sanos para nosotros, el siguiente paso se vuelve mucho más claro.

Si pudieras tener hoy una conversación honesta y tranquila con tu pareja sin miedo a que termine en discusión, ¿cuál sería esa única verdad que necesitas poner sobre la mesa?`;
    }

    if (includesAny(userMessage, ['depres', 'sin ganas', 'no puedo mas', 'vacio', 'desanim', 'agotad'])) {
      return `${intro}Siento mucho que estés cargando con un peso tan profundo. Cuando aparece el desánimo persistente o síntomas de depresión, incluso las tareas cotidianas pueden sentirse cuesta arriba; eso no significa falta de voluntad, sino un desgaste emocional real que merece cuidado profesional.

Como orientación práctica para hoy, evita exigirte grandes metas y elige **un solo paso pequeño y compasivo**: hidratarte, abrir una ventana a la luz natural o escribir una línea en tu Diario Emocional. Si esta sensación lleva más de dos semanas acompañándote, te recomiendo mucho agendar una valoración con uno de nuestros psicólogos de Fundación Alma. ¿Desde hace cuánto vienes sintiendo este cansancio?`;
    }

    if (includesAny(userMessage, ['duelo', 'murio', 'fallecio', 'perdida', 'extraño', 'extrano'])) {
      return `${intro}Siento muchísimo que estés atravesando esta pérdida. El duelo no sigue un calendario ni tiene una forma "correcta" de sentirse; hay días en los que duele en silencio y otros en los que pesa todo el cuerpo.

Estoy aquí para acompañarte mientras transitas este momento. Si te nace compartirlo, ¿qué es lo que hoy se ha sentido más difícil de llevar?`;
    }

    if (includesAny(userMessage, ['solo', 'sola', 'soledad', 'nadie'])) {
      return `${intro}Sentirse solo o incomprendido —incluso cuando hay gente alrededor— deja un cansancio emocional muy profundo. Tiene todo el sentido que hoy te sientas así.

Aunque soy una agente de acompañamiento de Fundación Alma, quiero que este rato sea un lugar donde te sientas verdaderamente escuchado y validado. ¿Desde cuándo vienes cargando con esta sensación?`;
    }

    if (turnCount % 2 === 1) {
      return `${intro}Gracias por abrirte y compartir esto. Se nota que llevas tiempo sosteniendo algo pesado ("${snippet}"), y es completamente válido sentir tristeza, cansancio o ganas de parar un momento.

No hace falta resolverlo todo hoy ni forzarte a estar positivo. Si pudieras darle un nombre a la emoción más fuerte que sientes en este instante, ¿cuál sería?`;
    }

    return `Te escucho con atención. Tiene mucho sentido que te sientas así considerando todo lo que vienes atravesando; a veces el simple hecho de no tener que justificar tu dolor ya ofrece un pequeño respiro.

¿Te gustaría seguir desahogándote un poco más sobre esto, o te serviría explorar una conversación con uno de nuestros psicólogos humanos de Fundación Alma para acompañarte con mayor continuidad?`;
  }

  // 6. TRIAGE / RECEPTION AGENT (Sofía)
  const moodNote =
    latestMood && turnCount <= 1
      ? ` Veo además que en tu registro emocional reciente marcaste sentirte "${latestMood.label.toLowerCase()}".`
      : '';

  if (turnCount <= 1) {
    return `Gracias por escribir y darte este espacio en Fundación Alma.${moodNote} Recuerda que estoy aquí como apoyo inicial de inteligencia artificial confidencial —sin reemplazar una consulta clínica— para orientarte y acompañarte.

Para poder ayudarte de la mejor manera hoy, cuéntame un poco más: ¿sientes que necesitas sobre todo un espacio de **escucha y desahogo**, bajar **ansiedad o estrés**, trabajar **pensamientos que te agobian**, o prefieres **agendar con un psicólogo profesional**?`;
  }

  return `Gracias por contarme un poco más ("${snippet}"). Quiero asegurarme de conectarte con el tipo de apoyo que mejor se ajuste a lo que necesitas ahora mismo.

¿Qué es lo que más te está pesando hoy —una emoción particular, una situación concreta o el cansancio acumulado— para que podamos profundizar juntos o derivarte con el agente especialista indicado?`;
}
