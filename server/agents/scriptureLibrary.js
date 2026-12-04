/**
 * Curated, compassionate Bible passages in Spanish for relevant emotional support.
 * Used gently alongside evidence-based psychological guidance when relevant
 * and enabled in user preferences.
 */

export const SCRIPTURE_LIBRARY = {
  stress: [
    {
      reference: 'Mateo 11:28',
      text: '«Venid a mí todos los que estáis trabajados y cargados, y yo os haré descansar.»',
      reflection: 'Un recordatorio suave de que no tienes que sostener todas tus cargas sin pausa.'
    },
    {
      reference: 'Filipenses 4:6-7',
      text: '«Por nada estéis afanosos... y la paz de Dios, que sobrepasa todo entendimiento, guardará vuestros corazones y vuestros pensamientos.»',
      reflection: 'Entregar paso a paso lo que escapa a tu control ayuda a aliviar la presión interior.'
    },
    {
      reference: 'Salmo 55:22',
      text: '«Echa sobre el Señor tu carga, y Él te sustentará.»',
      reflection: 'Permitirte descansar y pedir apoyo es parte del cuidado integral.'
    }
  ],
  anxiety: [
    {
      reference: '1 Pedro 5:7',
      text: '«Echando toda vuestra ansiedad sobre Él, porque Él tiene cuidado de vosotros.»',
      reflection: 'Incluso cuando la mente se acelera, no tienes que atravesar la incertidumbre en soledad.'
    },
    {
      reference: 'Salmo 4:8',
      text: '«En paz me acostaré, y asimismo dormiré; porque solo tú, Señor, me haces vivir confiado.»',
      reflection: 'Una palabra de quietud especialmente reconfortante para noches de insomnio o preocupación.'
    },
    {
      reference: 'Isaías 41:10',
      text: '«No temas, porque yo estoy contigo; no desmayes... siempre te ayudaré, siempre te sustentaré.»',
      reflection: 'Un ancla de compañía cuando el miedo o la agitación intentan tomar el control.'
    }
  ],
  depression: [
    {
      reference: 'Salmo 34:18',
      text: '«Cercano está el Señor a los quebrantados de corazón; y salva a los contritos de espíritu.»',
      reflection: 'El dolor profundo no te aleja del cuidado ni del valor que tienes; mereces acompañamiento real.'
    },
    {
      reference: 'Salmo 42:11',
      text: '«¿Por qué te abates, oh alma mía, y por qué te turbas dentro de mí? Espera en Dios...»',
      reflection: 'Incluso en los valles más oscuros, esta temporada difícil no define toda tu historia.'
    },
    {
      reference: 'Lamentaciones 3:22-23',
      text: '«Por la misericordia del Señor no hemos sido consumidos... nuevas son cada mañana.»',
      reflection: 'Cada día puede empezar con un paso pequeño, sin exigirte perfección.'
    }
  ],
  sadness: [
    {
      reference: 'Salmo 147:3',
      text: '«Él sana a los quebrantados de corazón, y venda sus heridas.»',
      reflection: 'Sanar toma tiempo y cuidado gentil; tu tristeza merece ser acogida con ternura.'
    },
    {
      reference: 'Salmo 23:4',
      text: '«Aunque ande en valle de sombra de muerte, no temeré mal alguno, porque tú estarás conmigo.»',
      reflection: 'Caminar acompañado hace más llevadero atravesar el duelo y la tristeza.'
    },
    {
      reference: '2 Corintios 1:3-4',
      text: '«Dios de toda consolación, el cual nos consuela en todas nuestras tribulaciones.»',
      reflection: 'No tienes que apresurar tus lágrimas ni ocultar lo que duele.'
    }
  ],
  relationship: [
    {
      reference: 'Proverbios 15:1',
      text: '«La blanda respuesta quita la ira; mas la palabra áspera hace subir el furor.»',
      reflection: 'Hablar desde la calma abre puertas que la discusión en caliente suele cerrar.'
    },
    {
      reference: 'Santiago 1:19',
      text: '«Todo hombre sea pronto para oír, tardo para hablar, tardo para airarse.»',
      reflection: 'Escuchar sin estar a la defensiva ayuda a llegar al verdadero fondo de lo que ambos sienten.'
    },
    {
      reference: '1 Corintios 13:4-5',
      text: '«El amor es sufrido, es benigno... no busca lo suyo, no se irrita, no guarda rencor.»',
      reflection: 'Un recordatorio de cuidado mutuo, respeto y paciencia en los momentos difíciles de un vínculo.'
    }
  ],
  cbt: [
    {
      reference: 'Romanos 12:2',
      text: '«Transformaos por medio de la renovación de vuestro entendimiento.»',
      reflection: 'Renovar los pensamientos automáticos con verdad y compasión transforma cómo nos sentimos.'
    },
    {
      reference: 'Proverbios 4:23',
      text: '«Sobre toda cosa guardada, guarda tu corazón; porque de él mana la vida.»',
      reflection: 'Cuidar el diálogo interno es una forma concreta de proteger tu bienestar emocional.'
    }
  ]
};

export function pickRelevantScripture({ agentId, userText = '', detectedSignals = [] }) {
  const norm = userText
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  let category = null;

  if (
    detectedSignals.includes('vinculo_pareja') ||
    norm.includes('pareja') ||
    norm.includes('esposo') ||
    norm.includes('esposa') ||
    norm.includes('novio') ||
    norm.includes('novia') ||
    norm.includes('matrimonio')
  ) {
    category = 'relationship';
  } else if (
    norm.includes('depres') ||
    norm.includes('sin ganas') ||
    norm.includes('vacio') ||
    norm.includes('desanim') ||
    norm.includes('no puedo mas')
  ) {
    category = 'depression';
  } else if (
    norm.includes('estres') ||
    norm.includes('trabajo') ||
    norm.includes('saturad') ||
    norm.includes('agotad') ||
    norm.includes('carga')
  ) {
    category = 'stress';
  } else if (
    norm.includes('ansied') ||
    norm.includes('miedo') ||
    norm.includes('panico') ||
    norm.includes('dormir') ||
    norm.includes('insomnio') ||
    agentId === 'anxiety'
  ) {
    category = 'anxiety';
  } else if (
    norm.includes('triste') ||
    norm.includes('duelo') ||
    norm.includes('llorar') ||
    norm.includes('solo') ||
    norm.includes('sola') ||
    norm.includes('perdida') ||
    agentId === 'empathy'
  ) {
    category = 'sadness';
  } else if (agentId === 'cbt' || detectedSignals.includes('pensamientos_tcc')) {
    category = 'cbt';
  }

  if (!category) return null;
  const pool = SCRIPTURE_LIBRARY[category] || [];
  if (!pool.length) return null;

  // Deterministic yet varied pick based on message length + timestamp minute
  const idx = (norm.length + new Date().getMinutes()) % pool.length;
  return pool[idx];
}
