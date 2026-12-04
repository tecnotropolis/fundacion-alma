import { generateDemoReply } from '../agents/demoEngine.js';

/**
 * Pluggable LLM provider supporting:
 * - 'demo': Built-in intelligent Spanish clinical dialogue engine (zero API key needed)
 * - 'gemini': Google Gemini REST API
 * - 'openai': OpenAI Chat Completions REST API
 */

async function callGemini({ apiKey, model, temperature, systemPrompt, messages }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model || 'gemini-2.5-flash'
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents = messages.map((m) => ({
    role: m.sender === 'user' ? 'user' : 'model',
    parts: [{ text: m.text }]
  }));

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: {
        temperature: typeof temperature === 'number' ? temperature : 0.55,
        maxOutputTokens: 600
      }
    })
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gemini HTTP ${response.status}: ${errText.slice(0, 200)}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini devolvió una respuesta vacía.');
  return text.trim();
}

async function callOpenAI({ apiKey, model, temperature, systemPrompt, messages }) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: model || 'gpt-4o-mini',
      temperature: typeof temperature === 'number' ? temperature : 0.55,
      max_tokens: 600,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.map((m) => ({
          role: m.sender === 'user' ? 'user' : 'assistant',
          content: m.text
        }))
      ]
    })
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`OpenAI HTTP ${response.status}: ${errText.slice(0, 200)}`);
  }

  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error('OpenAI devolvió una respuesta vacía.');
  return text.trim();
}

export async function generateAgentResponse({
  config,
  agent,
  userMessage,
  history,
  analysis,
  latestMood,
  includeSpiritualReflections = true,
  handoffOccurred
}) {
  const provider = config.provider || 'demo';

  // Resolve API key from runtime config or environment variables
  const geminiKey = config.geminiApiKey || process.env.GEMINI_API_KEY || '';
  const openaiKey = config.openaiApiKey || process.env.OPENAI_API_KEY || '';

  const contextSuffix = latestMood
    ? `\n\nContexto emocional reciente compartido por el usuario: estado "${latestMood.label}" (intensidad ${latestMood.intensity}/5)${
        latestMood.tags?.length ? `, etiquetas: ${latestMood.tags.join(', ')}` : ''
      }.`
    : '';

  const spiritualRule = includeSpiritualReflections
    ? 'Si la persona expresa alto estrés, depresión o tristeza y lo sientes verdaderamente pertinente, puedes incluir con delicadeza un pasaje breve de la Biblia como palabra de consuelo y esperanza, sin juzgar ni imponer.'
    : 'El usuario prefirió no recibir pasajes bíblicos en esta conversación; mantén un acompañamiento puramente psicológico.';

  const safetyGuardrail = `\n\nDirectriz clínica permanente de Fundación Alma: Responde siempre en español cálido, fluido, natural y respetuoso. Orienta con claridad en momentos de alto estrés, depresión, tristeza o conflictos de pareja que surjan de forma natural en la charla (nunca lo etiquetes como "terapia de pareja"; ayuda con tacto a ir al fondo emocional del asunto, mejorar la comunicación y tomar decisiones sanas). Cuando detectes ansiedad, tensión o insomnio, propón de forma orgánica realizar la Respiración 4-7-8 o escuchar un sonido de naturaleza / frecuencia relajante disponible en la app. ${spiritualRule} No emitas diagnósticos médicos ni prescribas medicación. Si detectas riesgo de autolesión, prioriza seguridad inmediata y líneas de ayuda humana.`;

  const fullSystemPrompt = `${agent.systemPrompt}${contextSuffix}${safetyGuardrail}`;

  // Recent conversation window for token efficiency
  const recentMessages = history.slice(-12);

  if (provider === 'gemini' && geminiKey) {
    try {
      const text = await callGemini({
        apiKey: geminiKey,
        model: config.geminiModel || process.env.GEMINI_MODEL || 'gemini-2.5-flash',
        temperature: config.temperature,
        systemPrompt: fullSystemPrompt,
        messages: recentMessages
      });
      return { text, usedProvider: 'gemini', fallbackUsed: false };
    } catch (err) {
      console.warn('[Fundación Alma] Gemini fallback to demo engine:', err.message);
      const text = generateDemoReply({
        agent,
        userMessage,
        history,
        analysis,
        latestMood,
        handoffOccurred
      });
      return {
        text,
        usedProvider: 'demo',
        fallbackUsed: true,
        fallbackReason: err.message
      };
    }
  }

  if (provider === 'openai' && openaiKey) {
    try {
      const text = await callOpenAI({
        apiKey: openaiKey,
        model: config.openaiModel || process.env.OPENAI_MODEL || 'gpt-4o-mini',
        temperature: config.temperature,
        systemPrompt: fullSystemPrompt,
        messages: recentMessages
      });
      return { text, usedProvider: 'openai', fallbackUsed: false };
    } catch (err) {
      console.warn('[Fundación Alma] OpenAI fallback to demo engine:', err.message);
      const text = generateDemoReply({
        agent,
        userMessage,
        history,
        analysis,
        latestMood,
        handoffOccurred
      });
      return {
        text,
        usedProvider: 'demo',
        fallbackUsed: true,
        fallbackReason: err.message
      };
    }
  }

  // Default: Built-in intelligent demo engine
  const text = generateDemoReply({
    agent,
    userMessage,
    history,
    analysis,
    latestMood,
    handoffOccurred
  });
  return {
    text,
    usedProvider: 'demo',
    fallbackUsed: provider !== 'demo',
    fallbackReason:
      provider !== 'demo'
        ? `Falta configurar la clave API para ${provider.toUpperCase()}. Usando motor clínico integrado.`
        : null
  };
}

export async function testProviderConnection(config) {
  const provider = config.provider || 'demo';
  if (provider === 'demo') {
    return {
      ok: true,
      provider: 'demo',
      message: 'Motor Clínico Interactivo Integrado activo y listo sin requerir API Key.'
    };
  }

  const testPrompt = 'Responde brevemente en una frase en español confirmando que el motor de Fundación Alma está operativo.';
  const testHistory = [{ sender: 'user', text: 'Prueba de conexión del motor.' }];

  if (provider === 'gemini') {
    const key = config.geminiApiKey || process.env.GEMINI_API_KEY || '';
    if (!key) {
      return { ok: false, provider: 'gemini', message: 'No se encontró GEMINI_API_KEY configurada.' };
    }
    try {
      const reply = await callGemini({
        apiKey: key,
        model: config.geminiModel || 'gemini-2.5-flash',
        temperature: 0.3,
        systemPrompt: testPrompt,
        messages: testHistory
      });
      return { ok: true, provider: 'gemini', message: `Conexión exitosa con Gemini: "${reply}"` };
    } catch (err) {
      return { ok: false, provider: 'gemini', message: err.message };
    }
  }

  if (provider === 'openai') {
    const key = config.openaiApiKey || process.env.OPENAI_API_KEY || '';
    if (!key) {
      return { ok: false, provider: 'openai', message: 'No se encontró OPENAI_API_KEY configurada.' };
    }
    try {
      const reply = await callOpenAI({
        apiKey: key,
        model: config.openaiModel || 'gpt-4o-mini',
        temperature: 0.3,
        systemPrompt: testPrompt,
        messages: testHistory
      });
      return { ok: true, provider: 'openai', message: `Conexión exitosa con OpenAI: "${reply}"` };
    } catch (err) {
      return { ok: false, provider: 'openai', message: err.message };
    }
  }

  return { ok: false, provider, message: 'Proveedor no reconocido.' };
}
