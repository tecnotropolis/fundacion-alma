import { analyzeMessageSafetyAndIntent } from './crisisDetector.js';
import { generateAgentResponse } from '../providers/llmProvider.js';
import { runClinicalConsultation } from './clinicalEngine.js';

/**
 * Unified Clinical Consultation Orchestrator for Fundación Alma.
 * Delivers a calm, cohesive 1-on-1 psychologist consultation experience:
 * - Always runs deterministic crisis safety screening first
 * - Uses stateful multi-turn clinical consultation engine in built-in mode
 * - Uses full clinical psychologist prompt when Google Gemini or OpenAI is configured
 * - Keeps UI tool suggestions subtle, contextual, and never spammy
 */

export async function processUserMessage({
  session,
  userText,
  userName = '',
  forcedAgentId,
  shareLatestMood,
  latestMood,
  includeSpiritualReflections = true,
  agents,
  aiConfig
}) {
  // Always compute stateful clinical consultation analysis & subtle contextual tools
  const clinical = runClinicalConsultation({
    session,
    userText,
    userName,
    includeSpiritualReflections
  });

  const provider = aiConfig?.provider || 'demo';
  const hasExternalKey =
    (provider === 'gemini' && Boolean(aiConfig.geminiApiKey || process.env.GEMINI_API_KEY)) ||
    (provider === 'openai' && Boolean(aiConfig.openaiApiKey || process.env.OPENAI_API_KEY));

  // Resolve underlying specialist profile (keeps admin KPI analytics accurate)
  const targetAgentId = clinical.analysis.isCrisis
    ? 'crisis'
    : forcedAgentId || clinical.agentId || 'triage';
  const matchedAgent = agents.find((a) => a.id === targetAgentId) || agents[0];

  // If no external LLM key is configured, return the rich stateful clinical consultation directly
  if (provider === 'demo' || !hasExternalKey) {
    return {
      agent: {
        ...matchedAgent,
        name: clinical.agentName,
        role: clinical.agentRole
      },
      previousAgentId: session.activeAgentId || 'triage',
      handoffOccurred: false,
      analysis: clinical.analysis,
      replyText: clinical.replyText,
      usedProvider: 'demo',
      fallbackUsed: provider !== 'demo',
      fallbackReason: null,
      uiActions: clinical.uiActions
    };
  }

  // External LLM mode (Google Gemini / OpenAI): full professional psychologist persona
  const historyWithUser = [
    ...session.messages,
    {
      sender: 'user',
      text: userText,
      timestamp: new Date().toISOString()
    }
  ];

  const psychologistProfile = {
    ...matchedAgent,
    name: clinical.agentName,
    role: clinical.agentRole,
    systemPrompt: `Eres la Dra. Sofía, psicóloga clínica profesional de Fundación Alma atendiendo una consulta individual real en español.
Tu forma de conversar debe sentirse genuinamente humana, cálida, serena, empática y profesional — nunca como un bot ni con listas robóticas repetitivas:
1. Escucha activamente y retoma detalles concretos de lo que la persona te acaba de decir (personas, emociones, tiempo que lleva así).
2. Desarrolla una consulta real progresiva: valida primero cómo se siente, haz 1 sola pregunta profunda y natural que ayude a explorar el fondo, y cuando la persona pida orientación o ya tengas suficiente contexto, ofrece pautas psicológicas claras, compasivas y accionables.
3. Si surge un conflicto con su pareja, acompáñalo de forma totalmente orgánica conforme fluye la charla (NUNCA digas que es "terapia de pareja") ayudando a ir al núcleo emocional, mejorar la comunicación y tomar decisiones sanas.
4. Responde en párrafos naturales y fáciles de leer (2 a 3 párrafos breves). Recuerda que eres acompañamiento de IA de Fundación Alma y no sustituyes diagnóstico médico ni urgencias.`
  };

  const llmResult = await generateAgentResponse({
    config: aiConfig,
    agent: psychologistProfile,
    userMessage: userText,
    history: historyWithUser,
    analysis: clinical.analysis,
    latestMood: shareLatestMood ? latestMood : null,
    includeSpiritualReflections,
    handoffOccurred: false
  });

  return {
    agent: psychologistProfile,
    previousAgentId: session.activeAgentId || 'triage',
    handoffOccurred: false,
    analysis: clinical.analysis,
    replyText: llmResult.fallbackUsed ? clinical.replyText : llmResult.text,
    usedProvider: llmResult.usedProvider,
    fallbackUsed: llmResult.fallbackUsed,
    fallbackReason: llmResult.fallbackReason,
    uiActions: clinical.uiActions
  };
}

export function buildAnonymizedTriageSummary(session, latestMood) {
  const userMessages = (session?.messages || []).filter((m) => m.sender === 'user');
  const signals = [...new Set(session?.signals || [])];

  const signalLabels = {
    crisis_safety_protocol: 'Activación de protocolo de crisis',
    ansiedad_estres: 'Indicadores de ansiedad / estrés',
    pensamientos_tcc: 'Rumiación o pensamientos automáticos (TCC)',
    tristeza_escucha: 'Necesidad de contención emocional / tristeza',
    vinculo_pareja: 'Conversación sobre vínculos y comunicación personal',
    solicitud_psicologo: 'Solicitud expresa de acompañamiento humano'
  };

  const readableSignals = signals.map((s) => signalLabels[s] || s);

  return {
    generatedAt: new Date().toISOString(),
    sessionCode: `ALM-${(session?.id || '0000').slice(0, 6).toUpperCase()}`,
    messageCount: userMessages.length,
    agentsInvolved: ['Dra. Sofía (Consulta Psicológica IA)'],
    detectedThemes: readableSignals.length ? readableSignals : ['Consulta psicológica general'],
    riskLevel: session?.highestRisk || 'low',
    recentMood: latestMood ? `${latestMood.label} (${latestMood.intensity}/5)` : 'No compartido',
    note:
      'Resumen estructural anónimo generado con consentimiento del usuario para facilitar la continuidad clínica con un psicólogo de Fundación Alma.'
  };
}
