import type {
  Discipline,
  GradeNote,
  GradePeriod,
  GradesData,
  SimulatedGrade,
} from "../types/school";

/** Convertit une note (ex. 7,5/10) sur 20. */
export function noteOn20(note: Pick<GradeNote, "valeur" | "noteSur">): number | null {
  if (note.valeur === null || !Number.isFinite(note.valeur)) return null;
  const sur = note.noteSur > 0 ? note.noteSur : 20;
  return (note.valeur / sur) * 20;
}

export function isUsableNote(note: GradeNote): boolean {
  return !note.nonSignificatif && note.valeur !== null && note.coef > 0;
}

/** Notes rattachées à une période (toutes les notes pour un bilan annuel). */
export function notesForPeriod(grades: GradesData, period: GradePeriod | null): GradeNote[] {
  if (!period) return [];
  const sorted = [...grades.notes].sort((a, b) => (a.date || a.dateSaisie).localeCompare(b.date || b.dateSaisie));
  if (period.annuel) return sorted;
  return sorted.filter((note) => note.codePeriode === period.codePeriode);
}

/** Périodes proposées dans le sélecteur : trimestres/semestres d'abord, bilan annuel ensuite. */
export function selectablePeriods(grades: GradesData): GradePeriod[] {
  const regular = grades.periods.filter((period) => !period.annuel);
  const annual = grades.periods.filter((period) => period.annuel);
  const ordered = [...regular, ...annual];
  return ordered.length > 0 ? ordered : grades.periods;
}

/** Période par défaut : la période en cours (non clôturée), sinon la première. */
export function defaultPeriod(grades: GradesData): GradePeriod | null {
  const periods = selectablePeriods(grades);
  return periods.find((period) => !period.cloture) ?? periods[0] ?? null;
}

export interface SubjectStats {
  discipline: Discipline;
  /** Moyenne de la matière calculée depuis les notes (ou moyenne ÉcoleDirecte en secours). */
  average: number | null;
  averageSource: "notes" | "ed" | "none";
  classAverage: number | null;
  noteCount: number;
  notes: GradeNote[];
}

interface Weighted {
  weighted: number;
  weights: number;
}

export function weightedNotesAverage(notes: GradeNote[]): number | null {
  let total = 0;
  let weights = 0;
  for (const note of notes) {
    if (!isUsableNote(note)) continue;
    const value = noteOn20(note);
    if (value === null) continue;
    total += value * note.coef;
    weights += note.coef;
  }
  return weights > 0 ? total / weights : null;
}

export function buildSubjectStats(period: GradePeriod, notes: GradeNote[]): SubjectStats[] {
  return period.disciplines.map((discipline) => {
    const subjectNotes = notes.filter((note) => note.codeMatiere === discipline.codeMatiere);
    const computed = weightedNotesAverage(subjectNotes);
    let average: number | null;
    let averageSource: SubjectStats["averageSource"];
    if (computed !== null) {
      average = computed;
      averageSource = "notes";
    } else if (discipline.moyenne !== null) {
      average = discipline.moyenne;
      averageSource = "ed";
    } else {
      average = null;
      averageSource = "none";
    }

    let classAverage = discipline.moyenneClasse;
    const classNotes = subjectNotes.filter((note) => isUsableNote(note) && note.moyenneClasse !== null);
    if (classNotes.length > 0) {
      let total = 0;
      let weights = 0;
      for (const note of classNotes) {
        total += (note.moyenneClasse as number) * note.coef;
        weights += note.coef;
      }
      if (weights > 0) classAverage = total / weights;
    }

    return {
      discipline,
      average,
      averageSource,
      classAverage,
      noteCount: subjectNotes.filter(isUsableNote).length,
      notes: subjectNotes,
    };
  });
}

export function weightedGeneralAverage(stats: Pick<SubjectStats, "average" | "discipline">[]): number | null {
  let total = 0;
  let weights = 0;
  for (const item of stats) {
    if (item.average === null) continue;
    const coef = item.discipline.coef > 0 ? item.discipline.coef : 1;
    total += item.average * coef;
    weights += coef;
  }
  return weights > 0 ? total / weights : null;
}

export interface SimulationResult {
  baseline: number | null;
  average: number | null;
  delta: number | null;
  subjects: {
    codeMatiere: string;
    discipline: string;
    coef: number;
    before: number | null;
    after: number | null;
    fakeCount: number;
  }[];
}

/**
 * Simule la moyenne générale en ajoutant des notes fictives (sur 20) aux notes réelles.
 * Chaque matière est pondérée par son coefficient de matière, comme dans le bulletin.
 */
export function simulateAverage(
  period: GradePeriod,
  notes: GradeNote[],
  simulatedGrades: SimulatedGrade[],
): SimulationResult {
  const stats = buildSubjectStats(period, notes);
  const baseline = period.moyenneGenerale ?? weightedGeneralAverage(stats);

  if (simulatedGrades.length === 0) {
    return {
      baseline,
      average: baseline,
      delta: 0,
      subjects: stats.map((item) => ({
        codeMatiere: item.discipline.codeMatiere,
        discipline: item.discipline.discipline,
        coef: item.discipline.coef,
        before: item.average,
        after: item.average,
        fakeCount: 0,
      })),
    };
  }

  const realTotals = new Map<string, Weighted>();
  for (const note of notes) {
    if (!isUsableNote(note)) continue;
    const value = noteOn20(note);
    if (value === null) continue;
    const current = realTotals.get(note.codeMatiere) ?? { weighted: 0, weights: 0 };
    current.weighted += value * note.coef;
    current.weights += note.coef;
    realTotals.set(note.codeMatiere, current);
  }

  const fakeTotals = new Map<string, Weighted>();
  for (const grade of simulatedGrades) {
    const current = fakeTotals.get(grade.codeMatiere) ?? { weighted: 0, weights: 0 };
    current.weighted += (grade.valeur / 20) * 20 * grade.coef;
    current.weights += grade.coef;
    fakeTotals.set(grade.codeMatiere, current);
  }

  const simulatedStats = stats.map((item) => {
    const code = item.discipline.codeMatiere;
    const fakes = fakeTotals.get(code);
    const before = item.average;
    if (!fakes || fakes.weights <= 0) {
      return { ...item, average: before };
    }

    const real = realTotals.get(code);
    const baseWeight = real && real.weights > 0 ? real.weights : before !== null ? 1 : 0;
    const baseWeighted = before !== null ? before * baseWeight : 0;
    const after = (baseWeighted + fakes.weighted) / (baseWeight + fakes.weights);

    return { ...item, average: after };
  });

  const average = weightedGeneralAverage(simulatedStats);
  const delta = average !== null && baseline !== null ? average - baseline : null;

  return {
    baseline,
    average,
    delta,
    subjects: simulatedStats.map((item, index) => ({
      codeMatiere: item.discipline.codeMatiere,
      discipline: item.discipline.discipline,
      coef: item.discipline.coef,
      before: stats[index].average,
      after: item.average,
      fakeCount: fakeTotals.get(item.discipline.codeMatiere)?.weights ? simulatedGrades.filter((g) => g.codeMatiere === item.discipline.codeMatiere).length : 0,
    })),
  };
}
