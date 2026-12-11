// Badges computed from the stored state (nothing extra to persist).
export function computeBadges(s, vocabLearned = 0) {
  const total = s.attempts.length;
  const exams = s.exams.filter(e => e.kind === "exam").length;
  const mastered = Object.values(s.notebook).filter(n => n.mastered).length;
  const pods = Object.keys(s.podcasts || {}).length;
  const best = s.exams.reduce((m, e) => Math.max(m, e.scaled?.total || 0), 0);
  return [
    { id: "start", icon: "🚀", title: "Premier pas", desc: "Répondre à 10 questions", done: total >= 10 },
    { id: "placed", icon: "🎯", title: "Positionné", desc: "Passer le test de positionnement", done: s.placement.done },
    { id: "q100", icon: "💯", title: "Centurion", desc: "100 questions répondues", done: total >= 100 },
    { id: "q500", icon: "🔥", title: "Marathonien", desc: "500 questions répondues", done: total >= 500 },
    { id: "q1000", icon: "🏔️", title: "Sommet", desc: "1 000 questions répondues", done: total >= 1000 },
    { id: "streak3", icon: "📅", title: "Régulier", desc: "3 jours d'affilée", done: s.streak.best >= 3 },
    { id: "streak7", icon: "⚡", title: "Une semaine", desc: "7 jours d'affilée", done: s.streak.best >= 7 },
    { id: "streak30", icon: "🏆", title: "Un mois", desc: "30 jours d'affilée", done: s.streak.best >= 30 },
    { id: "exam1", icon: "📝", title: "Examen blanc", desc: "Terminer un examen blanc", done: exams >= 1 },
    { id: "exam5", icon: "🎓", title: "Habitué", desc: "5 examens blancs", done: exams >= 5 },
    { id: "lvl600", icon: "🔓", title: "Niveau 600", desc: "Débloquer le niveau 600", done: s.maxLevel >= 600 },
    { id: "lvl800", icon: "🔑", title: "Niveau 800", desc: "Débloquer le niveau 800", done: s.maxLevel >= 800 },
    { id: "lvl900", icon: "👑", title: "Niveau 900+", desc: "Débloquer le niveau 900+", done: s.maxLevel >= 900 },
    { id: "nb20", icon: "🧠", title: "Correcteur", desc: "20 erreurs maîtrisées", done: mastered >= 20 },
    { id: "vocab50", icon: "📚", title: "Lexique", desc: "50 mots révisés", done: vocabLearned >= 50 },
    { id: "pod5", icon: "🎧", title: "Oreille BBC", desc: "5 podcasts écoutés", done: pods >= 5 },
    { id: "s700", icon: "🥈", title: "Cap des 700", desc: "Score estimé ≥ 700", done: best >= 700 },
    { id: "s850", icon: "🥇", title: "Cap des 850", desc: "Score estimé ≥ 850", done: best >= 850 }
  ];
}

export function motivation(s, todayCount, dailyGoal) {
  const h = new Date().getHours();
  if (todayCount >= dailyGoal) return "Objectif du jour atteint. Tu peux continuer, ou revenir demain pour garder la série.";
  if (todayCount > 0) return `Encore ${dailyGoal - todayCount} question${dailyGoal - todayCount > 1 ? "s" : ""} pour valider la journée.`;
  if (s.streak.current >= 3) return `${s.streak.current} jours d'affilée. Une série de 10 questions suffit pour garder le rythme.`;
  return h < 12 ? "Bonne idée de commencer tôt : 10 minutes maintenant valent une heure la veille de l'examen." : "Dix questions, c'est cinq minutes. Lance une série.";
}
