import { analyzeMessageSafetyAndIntent } from './crisisDetector.js';
import { generateAgentResponse } from '../providers/llmProvider.js';
import { pickRelevantScripture } from './scriptureLibrary.js';

/**
 * Multi-Agent Orchestrator for Fundación Alma.
 * Coordinates safety screening, specialist handoffs, UI action recommendations,
 * optional relevant scripture reflections, and anonymized clinical summaries.
 */

export async function processUserMessage({
  session,
  userText,
  forcedAgentId,
  shareLatestMood,
  latestMood,
  includeSpiritualReflections = true,
  agents,
  aiConfig
}) {
  const analysis = analyzeMessageSafetyAndIntent(userText);
  const enabledAgents = agents.filter((a) => a.enabled);
  const findAgent = (id) =>
    enabledAgents.find((a) => a.id === id) ||
    agents.find((a) => a.id === id) ||
    agents[0];

  const previousAgentId = session.activeAgentId || 'triage';
  let targetAgentId = previousAgentId;

  // Priority 1: Crisis safety protocol ALWAYS overrides everything
  if (analysis.isCrisis) {
    targetAgentId = 'crisis';
  } else if (forcedAgentId && enabledAgents.some((a) => a.id === forcedAgentId)) {
    // Priority 2: User explicitly switched specialist agent
    targetAgentId = forcedAgentId;
  } else if (analysis.suggestedAgent && enabledAgents.some((a) => a.id === analysis.suggestedAgent)) {
    // Priority 3: Automatic clinical routing from triage or clear topic shift
    if (previousAgentId === 'triage' || previousAgentId === 'crisis' || analysis.riskLevel === 'moderate') {
      targetAgentId = analysis.suggestedAgent;
    }
  }

  const targetAgent = findAgent(targetAgentId);
  const handoffOccurred = targetAgent.id !== previousAgentId;

  // Build updated history snapshot for LLM
  const historyWithUser = [
    ...session.messages,
    {
      sender: 'user',
      text: userText,
      timestamp: new Date().toISOString()
    }
  ];

  const llmResult = await generateAgentResponse({
    config: aiConfig,
    agent: targetAgent,
    userMessage: userText,
    history: historyWithUser,
    analysis,
    latestMood: shareLatestMood ? latestMood : null,
    includeSpiritualReflections,
    handoffOccurred
  });

  // Determine contextual interactive exercise & calming soundscape recommendations
  let recommendedExercise = null;
  let recommendedSoundscape = null;
  const lower = userText.toLowerCase();

  if (targetAgent.id === 'anxiety' || analysis.detectedSignals.includes('ansiedad_estres')) {
    if (lower.includes('dormir') || lower.includes('insomnio') || lower.includes('noche') || lower.includes('madrugada')) {
      recommendedExercise = {
        id: 'breathing',
        title: 'Respiración Guiada 4-7-8',
        duration: '3 min',
        subtitle: 'Prepara tu cuerpo y pulso para descansar mejor'
      };
      recommendedSoundscape = {
        id: 'binaural',
        title: 'Ondas Theta · Descanso y Sueño',
        category: 'Frecuencia',
        subtitle: 'Pulso suave de 6 Hz para soltar la mente antes de dormir'
      };
    } else if (lower.includes('respir') || lower.includes('aire') || lower.includes('pecho') || lower.includes('panico')) {
      recommendedExercise = {
        id: 'breathing',
        title: 'Respiración Guiada 4-7-8',
        duration: '3 min',
        subtitle: 'Calma el sistema nervioso paso a paso'
      };
      recommendedSoundscape = {
        id: 'ocean',
        title: 'Olas del Mar al Alba',
        category: 'Naturaleza',
        subtitle: 'Vaivén lento que acompaña tu respiración'
      };
    } else {
      recommendedExercise = {
        id: 'breathing',
        title: 'Respiración Guiada 4-7-8',
        duration: '3 min',
        subtitle: 'Reduce el estrés agudo en 4 ciclos suaves'
      };
      recommendedSoundscape = {
        id: 'freq432',
        title: 'Frecuencia 432 Hz · Calma Profunda',
        category: 'Frecuencia',
        subtitle: 'Armónicos cálidos mientras conversamos'
      };
    }
  } else if (targetAgent.id === 'empathy' && !analysis.isCrisis) {
    if (lower.includes('triste') || lower.includes('depres') || lower.includes('llor') || lower.includes('cansad')) {
      recommendedSoundscape = {
        id: 'rain',
        title: 'Lluvia Suave en el Bosque',
        category: 'Naturaleza',
        subtitle: 'Ambiente sereno y acogedor mientras te desahogas'
      };
    } else if (analysis.detectedSignals.includes('vinculo_pareja')) {
      recommendedSoundscape = {
        id: 'freq528',
        title: 'Frecuencia 528 Hz · Paz Interior',
        category: 'Frecuencia',
        subtitle: 'Acompañamiento suave para conversar con claridad'
      };
    }
  } else if (targetAgent.id === 'cbt') {
    recommendedExercise = {
      id: 'cbt',
      title: 'Registro de Pensamientos TCC',
      duration: '5 min',
      subtitle: 'Desarma pensamientos automáticos con evidencia real'
    };
    recommendedSoundscape = {
      id: 'freq432',
      title: 'Frecuencia 432 Hz · Calma Profunda',
      category: 'Frecuencia',
      subtitle: 'Silencia el ruido mental mientras ordenamos tus ideas'
    };
  }

  // Attach a relevant comforting Bible passage when emotionally relevant & enabled
  let scriptureCard = null;
  const userTurnCount = historyWithUser.filter((m) => m.sender === 'user').length;
  const hasEmotionalDepth =
    analysis.detectedSignals.length > 0 ||
    targetAgent.id === 'anxiety' ||
    targetAgent.id === 'empathy' ||
    targetAgent.id === 'cbt';

  if (includeSpiritualReflections && !analysis.isCrisis && hasEmotionalDepth && userTurnCount % 2 === 1) {
    scriptureCard = pickRelevantScripture({
      agentId: targetAgent.id,
      userText,
      detectedSignals: analysis.detectedSignals
    });
  }

  const offerHumanReferral =
    analysis.isCrisis ||
    analysis.wantsHumanReferral ||
    (session.messages.length >= 6 && targetAgent.id !== 'triage');

  return {
    agent: targetAgent,
    previousAgentId,
    handoffOccurred,
    analysis,
    replyText: llmResult.text,
    usedProvider: llmResult.usedProvider,
    fallbackUsed: llmResult.fallbackUsed,
    fallbackReason: llmResult.fallbackReason,
    uiActions: {
      showCrisisCard: analysis.isCrisis,
      recommendedExercise,
      recommendedSoundscape,
      scriptureCard,
      offerHumanReferral
    }
  };
}

export function buildAnonymizedTriageSummary(session, latestMood) {
  const userMessages = (session?.messages || []).filter((m) => m.sender === 'user');
  const agentsUsed = [...new Set((session?.messages || []).filter((m) => m.agentName).map((m) => `${m.agentName} (${m.agentRole})`))];
  const signals = [...new Set((session?.signals || []))];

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
    agentsInvolved: agentsUsed.length ? agentsUsed : ['Sofía (Recepción y Triaje)'],
    detectedThemes: readableSignals.length ? readableSignals : ['Orientación psicológica general'],
    riskLevel: session?.highestRisk || 'low',
    recentMood: latestMood ? `${latestMood.label} (${latestMood.intensity}/5)` : 'No compartido',
    note:
      'Resumen estructural anónimo generado con consentimiento del usuario para facilitar la continuidad clínica con un psicólogo de Fundación Alma.'
  };
}
