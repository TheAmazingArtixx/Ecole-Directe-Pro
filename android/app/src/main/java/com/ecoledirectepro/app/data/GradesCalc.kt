package com.ecoledirectepro.app.data

/** Calculs de moyennes, coefficients et simulateur (miroir de src/lib/grades.ts). */

fun noteOn20(note: GradeNote): Double? {
    val valeur = note.valeur ?: return null
    if (!valeur.isFinite()) return null
    val sur = if (note.noteSur > 0) note.noteSur else 20.0
    return (valeur / sur) * 20.0
}

fun isUsableNote(note: GradeNote): Boolean =
    !note.nonSignificatif && note.valeur != null && note.coef > 0

fun notesForPeriod(grades: GradesData, period: GradePeriod?): List<GradeNote> {
    if (period == null) return emptyList()
    val sorted = grades.notes.sortedBy { if (it.date.ifBlank { it.dateSaisie } != "") it.date.ifBlank { it.dateSaisie } else "" }
    if (period.annuel) return sorted
    return sorted.filter { it.codePeriode == period.codePeriode }
}

fun selectablePeriods(grades: GradesData): List<GradePeriod> {
    val regular = grades.periods.filter { !it.annuel }
    val annual = grades.periods.filter { it.annuel }
    val ordered = regular + annual
    return ordered.ifEmpty { grades.periods }
}

fun defaultPeriod(grades: GradesData): GradePeriod? {
    val periods = selectablePeriods(grades)
    return periods.firstOrNull { !it.cloture } ?: periods.firstOrNull()
}

data class SubjectStats(
    val discipline: Discipline,
    val average: Double?,
    val averageSource: String, // notes | ed | none
    val classAverage: Double?,
    val noteCount: Int,
    val notes: List<GradeNote>,
)

fun weightedNotesAverage(notes: List<GradeNote>): Double? {
    var total = 0.0
    var weights = 0.0
    for (note in notes) {
        if (!isUsableNote(note)) continue
        val value = noteOn20(note) ?: continue
        total += value * note.coef
        weights += note.coef
    }
    return if (weights > 0) total / weights else null
}

fun buildSubjectStats(period: GradePeriod, notes: List<GradeNote>): List<SubjectStats> =
    period.disciplines.map { discipline ->
        val subjectNotes = notes.filter { it.codeMatiere == discipline.codeMatiere }
        val computed = weightedNotesAverage(subjectNotes)
        val average: Double?
        val source: String
        if (computed != null) {
            average = computed
            source = "notes"
        } else if (discipline.moyenne != null) {
            average = discipline.moyenne
            source = "ed"
        } else {
            average = null
            source = "none"
        }

        var classAverage = discipline.moyenneClasse
        val classNotes = subjectNotes.filter { isUsableNote(it) && it.moyenneClasse != null }
        if (classNotes.isNotEmpty()) {
            var total = 0.0
            var weights = 0.0
            for (note in classNotes) {
                total += (note.moyenneClasse ?: 0.0) * note.coef
                weights += note.coef
            }
            if (weights > 0) classAverage = total / weights
        }

        SubjectStats(
            discipline = discipline,
            average = average,
            averageSource = source,
            classAverage = classAverage,
            noteCount = subjectNotes.count { isUsableNote(it) },
            notes = subjectNotes,
        )
    }

fun weightedGeneralAverage(stats: List<SubjectStats>): Double? {
    var total = 0.0
    var weights = 0.0
    for (item in stats) {
        val average = item.average ?: continue
        val coef = if (item.discipline.coef > 0) item.discipline.coef else 1.0
        total += average * coef
        weights += coef
    }
    return if (weights > 0) total / weights else null
}

data class SimulationSubject(
    val codeMatiere: String,
    val discipline: String,
    val coef: Double,
    val before: Double?,
    val after: Double?,
    val fakeCount: Int,
)

data class SimulationResult(
    val baseline: Double?,
    val average: Double?,
    val delta: Double?,
    val subjects: List<SimulationSubject>,
)

fun simulateAverage(
    period: GradePeriod,
    notes: List<GradeNote>,
    simulatedGrades: List<SimulatedGrade>,
): SimulationResult {
    val stats = buildSubjectStats(period, notes)
    val baseline = period.moyenneGenerale ?: weightedGeneralAverage(stats)

    if (simulatedGrades.isEmpty()) {
        return SimulationResult(
            baseline = baseline,
            average = baseline,
            delta = 0.0,
            subjects = stats.map {
                SimulationSubject(
                    codeMatiere = it.discipline.codeMatiere,
                    discipline = it.discipline.discipline,
                    coef = it.discipline.coef,
                    before = it.average,
                    after = it.average,
                    fakeCount = 0,
                )
            },
        )
    }

    data class Weighted(var weighted: Double = 0.0, var weights: Double = 0.0)
    val realTotals = mutableMapOf<String, Weighted>()
    for (note in notes) {
        if (!isUsableNote(note)) continue
        val value = noteOn20(note) ?: continue
        val current = realTotals.getOrPut(note.codeMatiere) { Weighted() }
        current.weighted += value * note.coef
        current.weights += note.coef
    }

    val fakeTotals = mutableMapOf<String, Weighted>()
    for (grade in simulatedGrades) {
        val current = fakeTotals.getOrPut(grade.codeMatiere) { Weighted() }
        current.weighted += (grade.valeur / 20.0) * 20.0 * grade.coef
        current.weights += grade.coef
    }

    val simulatedStats = stats.map { item ->
        val code = item.discipline.codeMatiere
        val fakes = fakeTotals[code]
        val before = item.average
        if (fakes == null || fakes.weights <= 0) {
            item.copy(average = before)
        } else {
            val real = realTotals[code]
            val baseWeight = when {
                real != null && real.weights > 0 -> real.weights
                before != null -> 1.0
                else -> 0.0
            }
            val baseWeighted = if (before != null) before * baseWeight else 0.0
            val after = (baseWeighted + fakes.weighted) / (baseWeight + fakes.weights)
            item.copy(average = after)
        }
    }

    val average = weightedGeneralAverage(simulatedStats)
    val delta = if (average != null && baseline != null) average - baseline else null

    return SimulationResult(
        baseline = baseline,
        average = average,
        delta = delta,
        subjects = simulatedStats.mapIndexed { index, item ->
            val code = item.discipline.codeMatiere
            SimulationSubject(
                codeMatiere = code,
                discipline = item.discipline.discipline,
                coef = item.discipline.coef,
                before = stats[index].average,
                after = item.average,
                fakeCount = simulatedGrades.count { it.codeMatiere == code },
            )
        },
    )
}
