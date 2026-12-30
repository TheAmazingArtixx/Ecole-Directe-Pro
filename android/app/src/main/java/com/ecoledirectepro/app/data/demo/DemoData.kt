package com.ecoledirectepro.app.data.demo

import com.ecoledirectepro.app.data.Course
import com.ecoledirectepro.app.data.Discipline
import com.ecoledirectepro.app.data.GradeNote
import com.ecoledirectepro.app.data.GradePeriod
import com.ecoledirectepro.app.data.GradesData
import com.ecoledirectepro.app.data.HomeworkDocument
import com.ecoledirectepro.app.data.HomeworkItem
import com.ecoledirectepro.app.data.MessageDetail
import com.ecoledirectepro.app.data.MessageFile
import com.ecoledirectepro.app.data.MessageFolder
import com.ecoledirectepro.app.data.MessageFolderType
import com.ecoledirectepro.app.data.MessageParty
import com.ecoledirectepro.app.data.MessageSummary
import com.ecoledirectepro.app.data.SchoolLifeData
import com.ecoledirectepro.app.data.SchoolLifeItem
import com.ecoledirectepro.app.data.addDays
import com.ecoledirectepro.app.data.clamp
import com.ecoledirectepro.app.data.formatDisplayDate
import com.ecoledirectepro.app.data.getSubjectStyle
import com.ecoledirectepro.app.data.parseLocalDate
import com.ecoledirectepro.app.data.startOfWeek
import com.ecoledirectepro.app.data.toISODate
import com.ecoledirectepro.app.data.toLocalDateTimeString
import com.ecoledirectepro.app.data.weightedNotesAverage
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.temporal.ChronoUnit

/**
 * Jeu de données fictif du mode démo (miroir de src/lib/demo/demoData.ts).
 * Les dates sont générées autour de la date du jour.
 */

data class DemoStudent(
    val id: Long = 1042,
    val firstName: String = "Léa",
    val lastName: String = "Martin",
    val email: String = "lea.martin@exemple.fr",
    val schoolName: String = "Lycée Victor Hugo",
    val className: String = "Première 2",
    val classCode: String = "1RE2",
    val identifiant: String = "lea.martin",
)

val DEMO_STUDENT = DemoStudent()

data class DemoSubject(
    val code: String,
    val name: String,
    val teacher: String,
    val coef: Double,
    val room: String,
    val color: String,
    val short: String,
)

val DEMO_SUBJECTS = listOf(
    DemoSubject("MATHS", "Mathématiques", "M. Laurent", 6.0, "S204", "#2563EB", "MA"),
    DemoSubject("FRANC", "Français", "Mme Moreau", 4.0, "B112", "#7C3AED", "FR"),
    DemoSubject("HIST", "Histoire-Géographie", "M. Petit", 3.0, "B108", "#D97706", "HG"),
    DemoSubject("ANGL", "Anglais LVA", "Mrs. Clark", 3.0, "A203", "#0EA5E9", "AN"),
    DemoSubject("ESP", "Espagnol LVB", "Sra. Garcia", 3.0, "A205", "#EC4899", "ES"),
    DemoSubject("SVT", "Sciences de la vie et de la Terre", "Mme Dubois", 3.0, "S105", "#10B981", "SV"),
    DemoSubject("PHCH", "Physique-Chimie", "M. Bernard", 3.0, "S112", "#F97316", "PC"),
    DemoSubject("SES", "Sciences économiques et sociales", "Mme Robert", 3.0, "B201", "#6366F1", "SE"),
    DemoSubject("NSI", "Numérique et sciences informatiques", "Mme Leroy", 3.0, "S301", "#8B5CF6", "NS"),
    DemoSubject("EPS", "Éducation physique et sportive", "M. Thomas", 2.0, "Gymnase", "#14B8A6", "EP"),
)

fun demoSubject(code: String): DemoSubject =
    DEMO_SUBJECTS.firstOrNull { it.code == code }
        ?: DemoSubject(
            code = code,
            name = code.ifBlank { "Matière" },
            teacher = "Équipe pédagogique",
            coef = 1.0,
            room = "Salle de classe",
            color = getSubjectStyle(code).color,
            short = getSubjectStyle(code).short,
        )

private fun round2(value: Double): Double = Math.round(value * 100.0) / 100.0

/* ------------------------------------------------------------------ */
/* Notes                                                               */
/* ------------------------------------------------------------------ */

private data class NoteSeed(
    val code: String,
    val devoir: String,
    val type: String,
    val valeur: Double,
    val coef: Double,
    val classAvg: Double,
    val daysAgo: Long,
    val commentaire: String? = null,
)

private val T1_SEEDS = listOf(
    NoteSeed("MATHS", "DS n°1 — Second degré", "DEVOIR SUR TABLE", 12.5, 2.0, 11.2, 108, "Des erreurs de calcul évitables. La méthode est là."),
    NoteSeed("MATHS", "Interrogation — Dérivation", "INTERROGATION ECRITE", 13.0, 1.0, 11.8, 94),
    NoteSeed("FRANC", "Dissertation — Le romantisme", "DEVOIR SUR TABLE", 12.0, 2.0, 11.4, 112, "Une copie sérieuse, mais l'argumentation gagnerait à être plus personnelle."),
    NoteSeed("FRANC", "Lecture analytique", "INTERROGATION ORALE", 13.5, 1.0, 12.2, 95),
    NoteSeed("HIST", "Composition — Révolutions", "DEVOIR SUR TABLE", 11.5, 2.0, 11.0, 105),
    NoteSeed("HIST", "Repères chronologiques", "INTERROGATION ECRITE", 12.0, 1.0, 11.4, 88),
    NoteSeed("ANGL", "Listening comprehension", "INTERROGATION ECRITE", 14.0, 1.0, 12.8, 110),
    NoteSeed("ANGL", "Creative writing", "DEVOIR MAISON", 13.0, 1.5, 12.1, 86),
    NoteSeed("ESP", "Vocabulaire — La famille", "INTERROGATION ECRITE", 11.5, 1.0, 12.0, 107),
    NoteSeed("ESP", "Expresión oral", "INTERROGATION ORALE", 13.0, 1.5, 12.4, 82),
    NoteSeed("SVT", "DS — La Terre et la vie", "DEVOIR SUR TABLE", 13.5, 2.0, 12.0, 104),
    NoteSeed("SVT", "Compte rendu de TP", "TRAVAUX PRATIQUES", 15.0, 1.0, 13.6, 84),
    NoteSeed("PHCH", "DS — Ondes et signaux", "DEVOIR SUR TABLE", 11.0, 2.0, 10.7, 103, "Les formules sont connues, mais il faut davantage justifier les étapes."),
    NoteSeed("PHCH", "TP — Mesures et incertitudes", "TRAVAUX PRATIQUES", 13.0, 1.0, 12.8, 85),
    NoteSeed("SES", "DS — Le marché", "DEVOIR SUR TABLE", 12.5, 2.0, 11.5, 101),
    NoteSeed("NSI", "Projet — Jeu du pendu", "DEVOIR MAISON", 15.0, 2.0, 13.7, 106, "Un projet propre et bien documenté. Beau travail !"),
    NoteSeed("NSI", "Interro — Représentation des données", "INTERROGATION ECRITE", 14.0, 1.0, 12.9, 90),
    NoteSeed("EPS", "Cycle 1 — Demi-fond", "TRAVAUX PRATIQUES", 15.0, 2.0, 14.0, 98),
)

private val T2_SEEDS = listOf(
    NoteSeed("MATHS", "DS n°2 — Suites numériques", "DEVOIR SUR TABLE", 16.0, 2.0, 12.4, 28, "Très bonne maîtrise du cours et des raisonnements par récurrence."),
    NoteSeed("MATHS", "Interrogation — Probabilités", "INTERROGATION ECRITE", 15.5, 1.0, 12.9, 19),
    NoteSeed("MATHS", "DS n°3 — Produit scalaire", "DEVOIR SUR TABLE", 14.5, 2.0, 11.8, 6),
    NoteSeed("FRANC", "Commentaire — La Peste", "DEVOIR SUR TABLE", 13.0, 2.0, 11.6, 24, "Une analyse fine, encore un peu timide dans l'interprétation."),
    NoteSeed("FRANC", "Oral blanc", "INTERROGATION ORALE", 15.0, 1.0, 12.8, 12),
    NoteSeed("HIST", "Composition — Métropolisation", "DEVOIR SUR TABLE", 12.5, 2.0, 11.2, 26),
    NoteSeed("HIST", "Croquis — Espaces maritimes", "EXERCICE", 14.0, 1.0, 11.9, 14),
    NoteSeed("ANGL", "Compréhension orale", "INTERROGATION ECRITE", 16.0, 1.0, 13.1, 27),
    NoteSeed("ANGL", "Essay — Social networks", "DEVOIR MAISON", 14.5, 1.5, 12.3, 16),
    NoteSeed("ESP", "Interrogation — Subjonctif", "INTERROGATION ECRITE", 13.5, 1.0, 11.8, 22),
    NoteSeed("ESP", "Expresión oral — Ciudades", "INTERROGATION ORALE", 12.0, 1.5, 12.1, 9),
    NoteSeed("SVT", "DS — Génétique", "DEVOIR SUR TABLE", 15.0, 2.0, 12.1, 21, "Des schémas clairs et des explications précises. Continue ainsi !"),
    NoteSeed("SVT", "TP — Photosynthèse", "TRAVAUX PRATIQUES", 16.5, 1.0, 14.2, 11),
    NoteSeed("PHCH", "DS — Transformations de la matière", "DEVOIR SUR TABLE", 12.0, 2.0, 10.9, 25, "En progrès. Soigne la rédaction des calculs."),
    NoteSeed("PHCH", "TP — Dosage colorimétrique", "TRAVAUX PRATIQUES", 14.5, 1.0, 13.0, 8),
    NoteSeed("SES", "DS — Financement des entreprises", "DEVOIR SUR TABLE", 13.5, 2.0, 11.5, 20),
    NoteSeed("SES", "Interrogation — Création de richesse", "INTERROGATION ECRITE", 15.0, 1.0, 12.0, 7),
    NoteSeed("NSI", "Projet — Arbres binaires", "DEVOIR MAISON", 17.0, 2.0, 14.4, 18, "Excellent projet, algorithme optimal et code très lisible."),
    NoteSeed("NSI", "Interro — Bases de données", "INTERROGATION ECRITE", 15.0, 1.0, 13.2, 5),
    NoteSeed("EPS", "Cycle 2 — Badminton", "TRAVAUX PRATIQUES", 16.0, 2.0, 14.2, 15),
)

private fun buildAppreciation(average: Double): String = when {
    average >= 16 -> "Excellent niveau, travail rigoureux et régulier. Continue ainsi !"
    average >= 14.5 -> "Très bon trimestre, marqué par une réelle progression et de la curiosité."
    average >= 13 -> "Ensemble satisfaisant. Les acquis sont solides et le travail est régulier."
    average >= 12 -> "Trimestre correct. Encore un peu plus de régularité permettrait de progresser davantage."
    else -> "Des bases fragiles à consolider. Un travail plus méthodique est attendu."
}

private fun weightedAvg(entries: List<Pair<Double?, Double>>): Double? {
    var total = 0.0
    var weights = 0.0
    for ((average, coefRaw) in entries) {
        if (average == null) continue
        val coef = if (coefRaw > 0) coefRaw else 1.0
        total += average * coef
        weights += coef
    }
    return if (weights > 0) total / weights else null
}

fun buildDemoGrades(today: LocalDate = LocalDate.now()): GradesData {
    var idCounter = 3000L

    fun makeNotes(seeds: List<NoteSeed>, codePeriode: String): List<GradeNote> =
        seeds.map { seed ->
            idCounter += 1
            val subject = demoSubject(seed.code)
            val minClasse = clamp(kotlin.math.min(seed.valeur, seed.classAvg) - 5.5, 2.0, 19.0)
            val maxClasse = clamp(kotlin.math.max(seed.valeur, seed.classAvg) + 3.4, 8.0, 19.5)
            GradeNote(
                id = idCounter,
                devoir = seed.devoir,
                codePeriode = codePeriode,
                codeMatiere = seed.code,
                libelleMatiere = subject.name,
                typeDevoir = seed.type,
                commentaire = seed.commentaire ?: "",
                coef = seed.coef,
                noteSur = 20.0,
                valeur = seed.valeur,
                nonSignificatif = false,
                date = toISODate(today.minusDays(seed.daysAgo)),
                dateSaisie = toISODate(today.minusDays(seed.daysAgo - 2)),
                moyenneClasse = seed.classAvg,
                minClasse = round2(minClasse),
                maxClasse = round2(maxClasse),
            )
        }

    val t1Notes = makeNotes(T1_SEEDS, "A001")
    val t2Notes = makeNotes(T2_SEEDS, "A002")
    val notes = (t1Notes + t2Notes).sortedBy { it.date }

    fun buildPeriod(
        codePeriode: String,
        periode: String,
        periodNotes: List<GradeNote>,
        dateDebut: String,
        dateFin: String,
        cloture: Boolean,
        dateConseil: String? = null,
        decision: String? = null,
        appreciation: String? = null,
    ): GradePeriod {
        val disciplines = mutableListOf<Discipline>()
        for (subject in DEMO_SUBJECTS) {
            val subjectNotes = periodNotes.filter { it.codeMatiere == subject.code }
            if (subjectNotes.isEmpty()) continue
            val average = weightedNotesAverage(subjectNotes) ?: continue
            val classAverage = weightedAvg(subjectNotes.map { it.moyenneClasse to it.coef }) ?: average
            disciplines.add(
                Discipline(
                    id = 100L + disciplines.size,
                    codeMatiere = subject.code,
                    discipline = subject.name,
                    moyenne = round2(average),
                    moyenneClasse = round2(classAverage),
                    moyenneMin = round2(clamp(classAverage - 4.1, 4.0, 19.0)),
                    moyenneMax = round2(clamp(classAverage + 4.2, 8.0, 19.5)),
                    coef = subject.coef,
                    effectif = subjectNotes.size,
                    rang = if (average >= classAverage) (3 + disciplines.size).toDouble() else (12 + disciplines.size).toDouble(),
                    professeurs = listOf(com.ecoledirectepro.app.data.Prof(500L + disciplines.size, subject.teacher)),
                    appreciation = buildAppreciation(average),
                ),
            )
        }

        val moyenneGenerale = weightedAvg(disciplines.map { it.moyenne to it.coef })
        val moyenneClasse = weightedAvg(disciplines.map { it.moyenneClasse to it.coef })

        return GradePeriod(
            idPeriode = codePeriode,
            codePeriode = codePeriode,
            periode = periode,
            annuel = false,
            dateDebut = dateDebut,
            dateFin = dateFin,
            cloture = cloture,
            dateConseil = dateConseil,
            moyenneGenerale = moyenneGenerale?.let { round2(it) },
            moyenneClasse = moyenneClasse?.let { round2(it) },
            moyenneMin = moyenneClasse?.let { round2(clamp(it - 2.9, 5.0, 12.0)) },
            moyenneMax = moyenneClasse?.let { round2(clamp(it + 4.4, 12.0, 18.5)) },
            nomPP = "Mme Moreau",
            decisionDuConseil = decision,
            appreciation = appreciation,
            disciplines = disciplines,
        )
    }

    val periods = listOf(
        buildPeriod(
            codePeriode = "A001",
            periode = "1er trimestre",
            periodNotes = t1Notes,
            dateDebut = toISODate(today.minusDays(125)),
            dateFin = toISODate(today.minusDays(38)),
            cloture = true,
            dateConseil = toISODate(today.minusDays(34)),
            decision = "Encouragements",
            appreciation = "Un premier trimestre sérieux et régulier. Les progrès en mathématiques et en NSI sont remarquables ; continue de consolider la rigueur en physique-chimie.",
        ),
        buildPeriod(
            codePeriode = "A002",
            periode = "2e trimestre",
            periodNotes = t2Notes,
            dateDebut = toISODate(today.minusDays(37)),
            dateFin = toISODate(today.plusDays(48)),
            cloture = false,
        ),
    )

    return GradesData(periods = periods, notes = notes, moyenneSur = 20.0)
}

/* ------------------------------------------------------------------ */
/* Emploi du temps                                                     */
/* ------------------------------------------------------------------ */

private data class ScheduleEntry(
    val start: String,
    val end: String,
    val code: String,
    val salle: String? = null,
    val groupe: String? = null,
)

private val WEEK_SCHEDULE: List<List<ScheduleEntry>> = listOf(
    // Lundi
    listOf(
        ScheduleEntry("08:00", "09:00", "MATHS"),
        ScheduleEntry("09:00", "10:00", "FRANC"),
        ScheduleEntry("10:15", "11:15", "HIST"),
        ScheduleEntry("11:15", "12:10", "ANGL"),
        ScheduleEntry("13:30", "15:30", "SVT", groupe = "Groupe 2"),
        ScheduleEntry("15:45", "16:45", "EPS"),
    ),
    // Mardi
    listOf(
        ScheduleEntry("08:00", "10:00", "NSI"),
        ScheduleEntry("10:15", "11:15", "SES"),
        ScheduleEntry("11:15", "12:10", "ESP"),
        ScheduleEntry("13:30", "14:30", "PHCH"),
        ScheduleEntry("14:30", "15:30", "MATHS"),
        ScheduleEntry("15:45", "16:45", "ANGL"),
    ),
    // Mercredi
    listOf(
        ScheduleEntry("08:00", "09:00", "FRANC"),
        ScheduleEntry("09:00", "10:00", "HIST"),
        ScheduleEntry("10:15", "11:15", "MATHS"),
        ScheduleEntry("11:15", "12:10", "PHCH"),
    ),
    // Jeudi
    listOf(
        ScheduleEntry("08:00", "10:00", "MATHS"),
        ScheduleEntry("10:15", "11:15", "SES"),
        ScheduleEntry("11:15", "12:10", "ESP"),
        ScheduleEntry("13:30", "14:30", "SVT"),
        ScheduleEntry("14:30", "15:30", "EPS"),
        ScheduleEntry("15:45", "16:45", "NSI"),
    ),
    // Vendredi
    listOf(
        ScheduleEntry("08:00", "09:00", "PHCH"),
        ScheduleEntry("09:00", "10:00", "ANGL"),
        ScheduleEntry("10:15", "11:15", "FRANC"),
        ScheduleEntry("11:15", "12:10", "HIST"),
        ScheduleEntry("13:30", "14:30", "SES"),
        ScheduleEntry("14:30", "15:30", "NSI"),
    ),
    // Samedi : pas de cours
    emptyList(),
)

fun buildDemoTimetable(startISO: String, endISO: String, today: LocalDate = LocalDate.now()): List<Course> {
    val start = try {
        LocalDate.parse(startISO)
    } catch (_: Exception) {
        return emptyList()
    }
    val end = try {
        LocalDate.parse(endISO)
    } catch (_: Exception) {
        return emptyList()
    }
    if (end.isBefore(start)) return emptyList()

    val currentWeekMonday = startOfWeek(today)
    val courses = mutableListOf<Course>()
    var cursor = start
    while (!cursor.isAfter(end)) {
        val weekday = cursor.dayOfWeek.value - 1 // 0 = lundi
        if (weekday <= 5) {
            val entries = WEEK_SCHEDULE.getOrNull(weekday) ?: emptyList()
            val iso = toISODate(cursor)
            val weekOffset = ChronoUnit.WEEKS.between(startOfWeek(cursor), currentWeekMonday).toInt()
            entries.forEachIndexed { index, entry ->
                val subject = demoSubject(entry.code)
                val isModified = weekOffset == 0 && weekday == 2 && entry.code == "MATHS" && entry.start == "10:15"
                val isCancelled = weekOffset == 0 && weekday == 4 && entry.code == "NSI" && entry.start == "14:30"
                val room = if (isModified) "A12" else (entry.salle ?: subject.room)
                courses.add(
                    Course(
                        id = (iso.replace("-", "") + index.toString().padStart(2, '0')).toLongOrNull() ?: (index + 1).toLong(),
                        text = subject.name,
                        matiere = subject.name,
                        codeMatiere = subject.code,
                        typeCours = "COURS",
                        start = "$iso ${entry.start}",
                        end = "$iso ${entry.end}",
                        color = subject.color,
                        prof = subject.teacher,
                        salle = room,
                        classe = DEMO_STUDENT.className,
                        groupe = entry.groupe,
                        isModifie = isModified,
                        isAnnule = isCancelled,
                        contenuDeSeance = false,
                        devoirAFaire = false,
                    ),
                )
            }
        }
        cursor = cursor.plusDays(1)
    }
    return courses.sortedBy { it.start }
}

/* ------------------------------------------------------------------ */
/* Cahier de textes                                                    */
/* ------------------------------------------------------------------ */

private data class HomeworkSeed(
    val offset: Long,
    val code: String,
    val interrogation: Boolean = false,
    val rendreEnLigne: Boolean = false,
    val done: Boolean = false,
    val contenu: String,
    val session: String? = null,
    val documents: List<HomeworkDocument> = emptyList(),
)

private val HOMEWORK_SEEDS = listOf(
    HomeworkSeed(
        offset = 0,
        code = "MATHS",
        contenu = "<p>Réviser le chapitre 4 et faire les exercices suivants :</p><ul><li><strong>Exercice 42 p. 86</strong> (questions 1 à 3)</li><li><strong>Exercice 43 p. 86</strong></li></ul><p>Revoir la correction du DS n°3 pour ceux qui le souhaitent.</p>",
        session = "<p><strong>Fonctions polynômes du second degré</strong> — forme canonique, extremum et variations.</p><p>Reprise des exercices 38 et 39, puis introduction du chapitre sur les suites numériques.</p>",
    ),
    HomeworkSeed(
        offset = 0,
        code = "FRANC",
        contenu = "<p>Lire les <strong>chapitres 5 et 6</strong> de <em>La Peste</em> d'Albert Camus.</p><p>Préparer deux citations qui montrent l'évolution du personnage de Rieux. Elles serviront de base au commentaire de la semaine prochaine.</p>",
        session = "<p>Étude de l'incipit de <em>La Peste</em> : le narrateur témoin et la mise en place de l'atmosphère d'Oran.</p><p>Échange oral sur les pistes de lecture.</p>",
    ),
    HomeworkSeed(
        offset = 0,
        code = "ANGL",
        done = true,
        contenu = "<p>Apprendre le vocabulaire de l'unité 4 (media &amp; society) et rédiger cinq phrases avec les nouveaux mots.</p>",
        session = "<p>Unit 4 — Media and democracy. Listening activity and vocabulary bank.</p>",
    ),
    HomeworkSeed(
        offset = 1,
        code = "SVT",
        contenu = "<p>Rédiger le <strong>compte rendu du TP</strong> sur la photosynthèse :</p><ol><li>Protocole expérimental</li><li>Tableau de résultats</li><li>Interprétation en trois paragraphes</li></ol>",
        session = "<p>TP : mise en évidence de la production de dioxygène par une plante verte à la lumière.</p><p>Utilisation de la sonde à dioxygène et exploitation des mesures.</p>",
        documents = listOf(HomeworkDocument(id = 8801, libelle = "Protocole_TP_photosynthese.pdf", type = "FICHIER_CDT", taille = 482000.0)),
    ),
    HomeworkSeed(
        offset = 1,
        code = "SES",
        contenu = "<p>Préparer une <strong>fiche de révision</strong> sur le marché et la concurrence : notions clés, mécanismes à schématiser et un exemple d'actualité.</p>",
        session = "<p>Le marché : offre, demande, prix d'équilibre et situations de concurrence imparfaite.</p>",
    ),
    HomeworkSeed(
        offset = 2,
        code = "NSI",
        contenu = "<p>Terminer l'exercice sur les <strong>arbres binaires</strong> : implémenter les fonctions <code>taille</code>, <code>hauteur</code> et <code>est_equilibre</code> en Python.</p><p>Déposer le fichier sur l'espace de rendu avant le cours.</p>",
        session = "<p>Structures de données : arbres binaires et parcours en profondeur.</p>",
    ),
    HomeworkSeed(
        offset = 2,
        code = "PHCH",
        contenu = "<p>Exercices <strong>12 à 15 p. 74</strong>. Rédiger les calculs avec les unités et les chiffres significatifs.</p>",
        session = "<p>Transformations acido-basiques et suivi pH-métrique.</p>",
    ),
    HomeworkSeed(
        offset = 3,
        code = "ESP",
        interrogation = true,
        contenu = "<p><strong>Interrogation :</strong> réviser le subjonctif présent et le vocabulaire de la ville.</p><p>Savoir présenter sa ville idéale en 8 à 10 phrases.</p>",
        session = "<p>Lexique : la ciudad y los medios de transporte. Introducción al subjuntivo.</p>",
    ),
    HomeworkSeed(
        offset = 4,
        code = "HIST",
        done = true,
        contenu = "<p>Finaliser le <strong>croquis sur la métropolisation</strong> : titre, légende organisée en trois parties et localisations soignées.</p>",
        session = "<p>La métropolisation : processus, acteurs et conséquences spatiales.</p>",
    ),
    HomeworkSeed(
        offset = 7,
        code = "MATHS",
        rendreEnLigne = true,
        contenu = "<p><strong>DM n°5</strong> à rendre en ligne : exercice 1 (suite arithmétique et géométrique) et problème sur les intérêts composés.</p>",
        session = "<p>Suites numériques : variations, limite et modélisation.</p>",
        documents = listOf(HomeworkDocument(id = 8802, libelle = "DM5_enonce.pdf", type = "FICHIER_CDT", taille = 218000.0)),
    ),
    HomeworkSeed(
        offset = 8,
        code = "FRANC",
        contenu = "<p>Préparer la dissertation : <em>« Le roman doit-il nous faire oublier le monde ou nous aider à le comprendre ? »</em></p><p>Construire un plan détaillé avec trois arguments et des exemples précis.</p>",
        session = "<p>Méthodologie de la dissertation littéraire : problématiser un sujet.</p>",
    ),
)

private fun previousSchoolDay(date: LocalDate): LocalDate {
    var cursor = date
    while (cursor.dayOfWeek.value == 6 || cursor.dayOfWeek.value == 7) cursor = cursor.minusDays(1)
    return cursor
}

private fun addSchoolDays(start: LocalDate, schoolDays: Long): LocalDate {
    var cursor = start
    val direction = if (schoolDays >= 0) 1L else -1L
    var remaining = kotlin.math.abs(schoolDays)
    while (remaining > 0) {
        cursor = cursor.plusDays(direction)
        val isWeekend = cursor.dayOfWeek.value == 6 || cursor.dayOfWeek.value == 7
        val isNewYear = cursor.monthValue == 1 && cursor.dayOfMonth == 1
        if (!isWeekend && !isNewYear) remaining -= 1
    }
    return cursor
}

fun buildDemoHomework(today: LocalDate = LocalDate.now(), overrides: Map<Long, Boolean> = emptyMap()): List<HomeworkItem> =
    HOMEWORK_SEEDS.mapIndexed { index, seed ->
        val id = 5101L + index
        val subject = demoSubject(seed.code)
        val date = toISODate(addSchoolDays(today, seed.offset))
        val done = overrides[id] ?: seed.done
        HomeworkItem(
            id = id,
            date = date,
            matiere = subject.name,
            codeMatiere = subject.code,
            nomProf = subject.teacher,
            interrogation = seed.interrogation,
            rendreEnLigne = seed.rendreEnLigne,
            donneLe = toISODate(addSchoolDays(parseLocalDate(date), -((index % 4) + 1L))),
            effectue = done,
            hasTask = true,
            contenu = seed.contenu,
            contenuDeSeance = seed.session,
            documents = seed.documents.map { it.copy(idDevoir = id) },
            detailLoaded = true,
        )
    }.sortedWith(compareBy<HomeworkItem> { it.date }.thenBy { it.id })

fun buildDemoHomeworkSummary(items: List<HomeworkItem>): List<HomeworkItem> =
    items.map { it.copy(contenu = null, contenuDeSeance = null, documents = emptyList(), detailLoaded = false) }

/* ------------------------------------------------------------------ */
/* Messagerie                                                          */
/* ------------------------------------------------------------------ */

private data class DemoMessageSeed(
    val id: Long,
    val folderType: MessageFolderType,
    val idClasseur: Long,
    val hoursAgo: Long,
    val from: MessageParty,
    val to: List<MessageParty>? = null,
    val subject: String,
    val content: String,
    val files: List<MessageFile> = emptyList(),
    val read: Boolean = false,
)

private val LEA = MessageParty(prenom = "Léa", nom = "Martin")

private val MESSAGE_SEEDS = listOf(
    DemoMessageSeed(
        id = 7001, folderType = MessageFolderType.RECEIVED, idClasseur = 0, hoursAgo = 2,
        from = MessageParty(civilite = "Mme", prenom = "Claire", nom = "Moreau"),
        subject = "Remise du carnet de lecture", read = false,
        files = listOf(MessageFile(id = 9001, libelle = "Liste_des_lectures.pdf", type = "FICHIER_MESSAGERIE", taille = 214000.0)),
        content = "<p>Bonjour à toutes et à tous,</p><p>J'espère que vous avez passé de bonnes fêtes. Pour bien démarrer ce deuxième trimestre, je vous rappelle que le <strong>carnet de lecture</strong> sur <em>La Peste</em> est à remettre au plus tard <strong>vendredi prochain</strong>.</p><p>Il doit contenir :</p><ul><li>une fiche de lecture complète (auteur, contexte, résumé, personnages) ;</li><li>trois passages commentés de votre choix ;</li><li>une appréciation personnelle argumentée.</li></ul><p>Vous trouverez en pièce jointe la liste des lectures complémentaires. N'hésitez pas à venir me voir à la fin du cours si vous avez des questions.</p><p>Bien cordialement,<br>Mme Moreau</p>",
    ),
    DemoMessageSeed(
        id = 7002, folderType = MessageFolderType.RECEIVED, idClasseur = 0, hoursAgo = 26,
        from = MessageParty(prenom = "Service", nom = "Vie scolaire"),
        subject = "Absence du 12 décembre — justificatif", read = true,
        content = "<p>Bonjour Mme Martin,</p><p>Nous avons bien reçu le justificatif d'absence de Léa pour la journée du vendredi 12 décembre. L'absence a été enregistrée comme <strong>justifiée</strong>.</p><p>Nous vous remercions de votre réactivité.</p><p>Cordialement,<br>Le service Vie scolaire</p>",
    ),
    DemoMessageSeed(
        id = 7003, folderType = MessageFolderType.RECEIVED, idClasseur = 0, hoursAgo = 50,
        from = MessageParty(civilite = "M.", prenom = "Julien", nom = "Laurent"),
        subject = "Préparation du DS n°4 de mathématiques", read = false,
        content = "<p>Bonjour,</p><p>Le prochain devoir surveillé de mathématiques aura lieu la semaine prochaine et portera sur les chapitres suivants :</p><ul><li>suites arithmétiques et géométriques ;</li><li>probabilités conditionnelles ;</li><li>produit scalaire dans le plan.</li></ul><p>Pour vous entraîner, je vous conseille de refaire les exercices 45, 48 et 52 du manuel ainsi que le sujet distribué en classe.</p><p>Bon courage dans vos révisions,<br>M. Laurent</p>",
    ),
    DemoMessageSeed(
        id = 7004, folderType = MessageFolderType.RECEIVED, idClasseur = 0, hoursAgo = 76,
        from = MessageParty(civilite = "Mme", prenom = "Sophie", nom = "Dubois"),
        subject = "Sortie géologique — autorisation à retourner", read = true,
        files = listOf(MessageFile(id = 9002, libelle = "Autorisation_sortie_geologique.pdf", type = "FICHIER_MESSAGERIE", taille = 348000.0)),
        content = "<p>Bonjour,</p><p>Dans le cadre du programme de SVT, les classes de Première participeront à une <strong>sortie géologique</strong> d'une journée sur le site des falaises.</p><p>Merci de compléter et de signer l'autorisation en pièce jointe avant la fin de la semaine prochaine. Les élèves doivent prévoir des chaussures de marche, un pique-nique et une gourde.</p><p>Je reste à votre disposition pour toute question.</p><p>Mme Dubois</p>",
    ),
    DemoMessageSeed(
        id = 7005, folderType = MessageFolderType.RECEIVED, idClasseur = 0, hoursAgo = 140,
        from = MessageParty(prenom = "Secrétariat", nom = "Général"),
        subject = "Conseil de classe du 2e trimestre", read = true,
        content = "<p>Bonjour,</p><p>Le conseil de classe de la 1re 2 se tiendra le <strong>jeudi 25 mars à 17 h 30</strong> en salle du conseil.</p><p>Les délégués de classe y participeront avec les professeurs et les représentants des parents d'élèves.</p><p>Bien cordialement,<br>Le secrétariat</p>",
    ),
    DemoMessageSeed(
        id = 7006, folderType = MessageFolderType.RECEIVED, idClasseur = 0, hoursAgo = 170,
        from = MessageParty(prenom = "Club", nom = "Robotique"),
        subject = "Réunion du club robotique — jeudi midi", read = false,
        content = "<p>Salut à toutes et à tous !</p><p>La prochaine réunion du <strong>club robotique</strong> aura lieu jeudi entre 12 h 30 et 13 h 30 en salle S301. Au programme : finalisation du châssis et premiers tests du capteur à ultrasons.</p><p>Apportez votre ordinateur si vous pouvez. À jeudi !</p><p>Le club robotique</p>",
    ),
    DemoMessageSeed(
        id = 7007, folderType = MessageFolderType.RECEIVED, idClasseur = 42, hoursAgo = 120,
        from = MessageParty(prenom = "Secrétariat", nom = "Général"),
        subject = "Certificat de scolarité 2025-2026", read = true,
        files = listOf(MessageFile(id = 9003, libelle = "Certificat_scolarite.pdf", type = "FICHIER_MESSAGERIE", taille = 96000.0)),
        content = "<p>Bonjour,</p><p>Vous trouverez ci-joint le certificat de scolarité de Léa Martin pour l'année en cours. Vous pouvez également le télécharger depuis vos documents administratifs.</p><p>Cordialement,<br>Le secrétariat</p>",
    ),
    DemoMessageSeed(
        id = 7008, folderType = MessageFolderType.SENT, idClasseur = -1, hoursAgo = 24,
        from = LEA, to = listOf(MessageParty(civilite = "Mme", prenom = "Sophie", nom = "Dubois")),
        subject = "Re : Sortie géologique — autorisation à retourner", read = true,
        content = "<p>Bonjour Mme Dubois,</p><p>Merci pour ces informations. L'autorisation signée sera remise à Léa demain matin. Nous avons bien noté le matériel à prévoir.</p><p>Bien cordialement,<br>Famille Martin</p>",
    ),
    DemoMessageSeed(
        id = 7009, folderType = MessageFolderType.SENT, idClasseur = -1, hoursAgo = 72,
        from = LEA, to = listOf(MessageParty(prenom = "Service", nom = "Vie scolaire")),
        subject = "Absence de Léa Martin du 12 décembre", read = true,
        content = "<p>Bonjour,</p><p>Veuillez trouver ci-joint le justificatif pour l'absence de Léa le vendredi 12 décembre (raison médicale).</p><p>Merci d'avance pour la prise en compte.</p><p>Cordialement,<br>Famille Martin</p>",
    ),
    DemoMessageSeed(
        id = 7010, folderType = MessageFolderType.ARCHIVED, idClasseur = -2, hoursAgo = 520,
        from = MessageParty(prenom = "Secrétariat", nom = "Général"),
        subject = "Fournitures scolaires — année en cours", read = true,
        content = "<p>Bonjour,</p><p>Veuillez trouver la liste des fournitures demandées pour l'année scolaire en cours. Certains professeurs préciseront leurs besoins à la rentrée.</p><p>Bonne rentrée à toutes et à tous !</p><p>Le secrétariat</p>",
    ),
)

data class DemoMailbox(
    val summaries: List<MessageSummary>,
    val details: Map<Long, MessageDetail>,
    val customFolders: List<MessageFolder>,
)

fun buildDemoMailbox(now: LocalDateTime = LocalDateTime.now(), readOverrides: Map<Long, Boolean> = emptyMap()): DemoMailbox {
    val summaries = mutableListOf<MessageSummary>()
    val details = mutableMapOf<Long, MessageDetail>()

    for (seed in MESSAGE_SEEDS) {
        val date = toLocalDateTimeString(now.minusHours(seed.hoursAgo))
        val read = readOverrides[seed.id] ?: seed.read
        val folderId = when (seed.folderType) {
            MessageFolderType.RECEIVED -> seed.idClasseur
            MessageFolderType.SENT -> -1L
            MessageFolderType.ARCHIVED -> -2L
            MessageFolderType.DRAFT -> -4L
        }
        summaries.add(
            MessageSummary(
                id = seed.id,
                folderId = folderId,
                folderType = seed.folderType,
                date = date,
                from = seed.from,
                subject = seed.subject,
                read = read,
                files = seed.files,
                idClasseur = if (seed.folderType == MessageFolderType.RECEIVED) seed.idClasseur else null,
                to = seed.to,
            ),
        )
        details[seed.id] = MessageDetail(
            id = seed.id,
            subject = seed.subject,
            content = seed.content,
            date = date,
            from = seed.from,
            to = seed.to,
            files = seed.files,
        )
    }

    summaries.sortByDescending { it.date }
    return DemoMailbox(
        summaries = summaries,
        details = details,
        customFolders = listOf(MessageFolder(id = 42, name = "Vie scolaire", type = MessageFolderType.RECEIVED, icon = "folder")),
    )
}

/* ------------------------------------------------------------------ */
/* Vie scolaire                                                        */
/* ------------------------------------------------------------------ */

fun buildDemoSchoolLife(today: LocalDate = LocalDate.now()): SchoolLifeData {
    val absenceDate = previousSchoolDay(today.minusDays(18))
    val retard1 = previousSchoolDay(today.minusDays(9))
    val retard2 = previousSchoolDay(today.minusDays(31))
    val sanctionDate = previousSchoolDay(today.minusDays(47))
    val encouragementDate = previousSchoolDay(today.minusDays(34))

    val absenceStart = absenceDate.atTime(8, 30)
    val absenceEnd = absenceDate.atTime(15, 30)

    val absences = listOf(
        SchoolLifeItem(
            id = 801,
            kind = "absence",
            typeElement = "Absence",
            date = toISODate(today.minusDays(18)),
            displayDate = formatDisplayDate(toLocalDateTimeString(absenceStart), toLocalDateTimeString(absenceEnd)),
            libelle = "2 demi-journées",
            motif = "Maladie",
            justifie = true,
            par = "Mme Martin",
            commentaire = "Absence pour raison médicale. Certificat transmis le jour même.",
            typeJustification = "Justifiée par les responsables légaux",
        ),
    )

    val retards = listOf(
        SchoolLifeItem(
            id = 802,
            kind = "retard",
            typeElement = "Retard",
            date = toISODate(retard1),
            displayDate = formatDisplayDate("${toISODate(retard1)} 08:00", "${toISODate(retard1)} 08:12"),
            libelle = "12 min",
            motif = "Transports",
            justifie = true,
            par = "Vie scolaire",
            typeJustification = "Justifié",
        ),
        SchoolLifeItem(
            id = 803,
            kind = "retard",
            typeElement = "Retard",
            date = toISODate(retard2),
            displayDate = formatDisplayDate("${toISODate(retard2)} 10:15", "${toISODate(retard2)} 10:23"),
            libelle = "8 min",
            motif = "Non renseigné",
            justifie = false,
            typeJustification = "En attente de justification",
            commentaire = "Merci de justifier ce retard auprès de la vie scolaire.",
        ),
    )

    val sanctions = listOf(
        SchoolLifeItem(
            id = 804,
            kind = "sanction",
            typeElement = "Punition",
            date = toISODate(sanctionDate),
            displayDate = formatDisplayDate(toISODate(sanctionDate)),
            libelle = "Retenue",
            motif = "Bavardages répétés en cours",
            justifie = false,
            aFaire = "1 heure",
            dateDeroulement = "S'est déroulée le mercredi suivant, de 13 h à 14 h.",
        ),
    )

    val encouragements = listOf(
        SchoolLifeItem(
            id = 805,
            kind = "encouragement",
            typeElement = "Encouragements",
            date = toISODate(encouragementDate),
            displayDate = formatDisplayDate(toISODate(encouragementDate)),
            libelle = "Encouragements du conseil de classe",
            motif = "Sérieux et progression remarquée en mathématiques et en NSI",
            justifie = true,
            par = "Conseil de classe du 1er trimestre",
            commentaire = "Un trimestre très encourageant, poursuivez vos efforts.",
        ),
    )

    return SchoolLifeData(
        absences = absences,
        retards = retards,
        sanctions = sanctions,
        encouragements = encouragements,
        autres = emptyList(),
        justificationEnLigne = true,
    )
}
