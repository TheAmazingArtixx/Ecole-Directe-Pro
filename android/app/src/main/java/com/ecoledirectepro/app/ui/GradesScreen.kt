package com.ecoledirectepro.app.ui

import android.content.Intent
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Calculate
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.Print
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.TrendingDown
import androidx.compose.material.icons.rounded.TrendingFlat
import androidx.compose.material.icons.rounded.TrendingUp
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ecoledirectepro.app.AppViewModel
import com.ecoledirectepro.app.data.GradeNote
import com.ecoledirectepro.app.data.GradePeriod
import com.ecoledirectepro.app.data.SimulatedGrade
import com.ecoledirectepro.app.data.SubjectStats
import com.ecoledirectepro.app.data.buildSubjectStats
import com.ecoledirectepro.app.data.defaultPeriod
import com.ecoledirectepro.app.data.formatDateShort
import com.ecoledirectepro.app.data.formatDateShortYear
import com.ecoledirectepro.app.data.formatGrade
import com.ecoledirectepro.app.data.formatNumber
import com.ecoledirectepro.app.data.formatSigned
import com.ecoledirectepro.app.data.getSchoolYear
import com.ecoledirectepro.app.data.getSubjectStyle
import com.ecoledirectepro.app.data.isUsableNote
import com.ecoledirectepro.app.data.mentionForAverage
import com.ecoledirectepro.app.data.noteOn20
import com.ecoledirectepro.app.data.notesForPeriod
import com.ecoledirectepro.app.data.parseLocalDate
import com.ecoledirectepro.app.data.parseNumber
import com.ecoledirectepro.app.data.selectablePeriods
import com.ecoledirectepro.app.data.simulateAverage
import com.ecoledirectepro.app.data.typeDevoirLabel
import com.ecoledirectepro.app.data.weightedGeneralAverage
import com.ecoledirectepro.app.ui.theme.AppColors
import java.time.LocalDate
import java.util.UUID

@Composable
fun GradesScreen(viewModel: AppViewModel) {
    val state = viewModel.state
    val context = LocalContext.current
    val grades = state.grades
    var selectedCode by remember { mutableStateOf<String?>(null) }
    var analysisTab by remember { mutableStateOf(0) }
    var chartSubject by remember { mutableStateOf("all") }
    var expandedSubjects by remember { mutableStateOf(setOf<String>()) }
    var simSubjectCode by remember { mutableStateOf<String?>(null) }
    var simNoteText by remember { mutableStateOf("") }
    var simCoefText by remember { mutableStateOf("1") }
    var simError by remember { mutableStateOf<String?>(null) }
    var simulated by remember { mutableStateOf(listOf<SimulatedGrade>()) }
    var bulletinOpen by remember { mutableStateOf(false) }
    var subjectMenuOpen by remember { mutableStateOf(false) }
    var simMenuOpen by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) { viewModel.loadGrades() }

    val periods = grades?.let { selectablePeriods(it) } ?: emptyList()
    val activePeriod = periods.firstOrNull { it.codePeriode == selectedCode } ?: grades?.let { defaultPeriod(it) }
    val periodNotes = if (grades != null && activePeriod != null) notesForPeriod(grades, activePeriod) else emptyList()
    val stats = if (activePeriod != null) buildSubjectStats(activePeriod, periodNotes) else emptyList()
    val baseAverage = activePeriod?.moyenneGenerale ?: weightedGeneralAverage(stats)
    val simulation = if (activePeriod != null) simulateAverage(activePeriod, periodNotes, simulated) else null
    val displayAverage = if (simulated.isNotEmpty()) simulation?.average else baseAverage
    val isSimulating = simulated.isNotEmpty()
    val periodIndex = periods.indexOfFirst { it.codePeriode == activePeriod?.codePeriode }
    val previous = if (periodIndex > 0) periods[periodIndex - 1] else null
    val previousAverage = previous?.let { prev ->
        prev.moyenneGenerale ?: (grades?.let { weightedGeneralAverage(buildSubjectStats(prev, notesForPeriod(it, prev))) })
    }
    val periodDelta = if (baseAverage != null && previousAverage != null) baseAverage - previousAverage else null
    val usableCount = periodNotes.count { isUsableNote(it) }
    val subjectCount = stats.count { it.average != null }
    val sortedStats = stats.sortedWith(compareByDescending<SubjectStats> { it.discipline.coef }.thenBy { it.discipline.discipline })
    val selectableSubjects = stats.filter { it.average != null }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            ScreenHeader(
                overline = "Résultats scolaires",
                title = "Notes & bulletins",
                subtitle = "Tes moyennes, tes évaluations et un simulateur pour tester l'effet d'une future note.",
                trailing = if (activePeriod != null) {
                    {
                        SecondaryButton(
                            text = "Bulletin",
                            onClick = { bulletinOpen = true },
                            icon = Icons.Rounded.Print,
                        )
                    }
                } else null,
            )
        }

        when {
            grades == null && state.gradesLoading -> {
                item { LoadingCard(height = 180.dp) }
                item { LoadingCard(height = 120.dp) }
                item { LoadingCard(height = 160.dp) }
            }
            grades == null && state.gradesError != null -> {
                item {
                    AppCard {
                        EmptyState(
                            icon = Icons.Rounded.School,
                            title = "Impossible de charger tes notes",
                            text = state.gradesError,
                            actionLabel = "Réessayer",
                            onAction = { viewModel.loadGrades(true) },
                            tint = AppColors.Rose600,
                            iconBackground = AppColors.Rose50,
                        )
                    }
                }
            }
            grades != null && periods.isEmpty() -> {
                item {
                    AppCard {
                        EmptyState(
                            icon = Icons.Rounded.School,
                            title = "Aucune note publiée",
                            text = "Tes professeurs n'ont pas encore publié de notes. Elles apparaîtront ici dès leur publication.",
                            actionLabel = "Actualiser",
                            onAction = { viewModel.loadGrades(true) },
                        )
                    }
                }
            }
            activePeriod != null -> {
                if (state.gradesError != null) {
                    item { InlineError(message = state.gradesError, onRetry = { viewModel.loadGrades(true) }) }
                }

                if (periods.size > 1) {
                    item {
                        Row(
                            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            periods.forEach { period ->
                                val active = period.codePeriode == activePeriod.codePeriode
                                TabPill(
                                    text = period.periode,
                                    selected = active,
                                    badge = if (period.annuel) "Année" else null,
                                    onClick = {
                                        selectedCode = period.codePeriode
                                        chartSubject = "all"
                                        simulated = emptyList()
                                        simError = null
                                    },
                                )
                            }
                        }
                    }
                }

                // Carte héro : moyenne générale
                item {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(28.dp))
                            .background(Brush.linearGradient(listOf(Color(0xFFF1F6FF), Color(0xFFE9F2FF), Color(0xFFDCEAFF))))
                            .border(1.dp, AppColors.Brand100, RoundedCornerShape(28.dp))
                            .padding(18.dp),
                    ) {
                        Column {
                            val dateRange = if (activePeriod.dateDebut.isNotBlank() && activePeriod.dateFin.isNotBlank()) {
                                " · ${formatDateShort(parseLocalDate(activePeriod.dateDebut))} – ${formatDateShort(parseLocalDate(activePeriod.dateFin))}"
                            } else ""
                            Text(
                                "${activePeriod.periode}$dateRange".uppercase(),
                                color = AppColors.Brand600,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                letterSpacing = 1.2.sp,
                            )
                            Spacer(Modifier.height(8.dp))
                            Row(verticalAlignment = Alignment.Bottom) {
                                Text(
                                    formatGrade(displayAverage, 2),
                                    fontSize = 46.sp,
                                    lineHeight = 48.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = AppColors.Slate900,
                                )
                                Spacer(Modifier.width(4.dp))
                                Text("/20", color = AppColors.Slate500, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(bottom = 7.dp))
                                if (isSimulating && simulation?.delta != null) {
                                    Spacer(Modifier.width(10.dp))
                                    val simDelta = simulation?.delta ?: 0.0
                                    val tone = when {
                                        simDelta > 0.004 -> AppColors.Emerald600
                                        simDelta < -0.004 -> AppColors.Rose600
                                        else -> AppColors.Slate500
                                    }
                                    PillBadge(
                                        text = "${formatSigned(simDelta, 2)} simulé",
                                        background = Color.White.copy(alpha = 0.8f),
                                        foreground = tone,
                                    )
                                }
                            }
                            Spacer(Modifier.height(10.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                PillBadge(mentionForAverage(displayAverage), AppColors.Brand50, AppColors.Brand700)
                                PillBadge(
                                    if (isSimulating) "Moyenne simulée" else "Moyenne générale",
                                    AppColors.Slate100,
                                    AppColors.Slate600,
                                )
                                if (periodDelta != null) {
                                    val tone = when {
                                        periodDelta > 0.004 -> AppColors.Emerald700
                                        periodDelta < -0.004 -> AppColors.Rose700
                                        else -> AppColors.Slate600
                                    }
                                    PillBadge("${formatSigned(periodDelta, 2)} vs ${previous?.periode ?: "période préc."}", AppColors.Emerald50.takeIf { periodDelta > 0.004 } ?: (AppColors.Rose50.takeIf { periodDelta < -0.004 } ?: AppColors.Slate100), tone)
                                }
                            }
                            Spacer(Modifier.height(10.dp))
                            val summary = if (usableCount > 0) {
                                "Calculée à partir de $usableCount note${if (usableCount > 1) "s" else ""} dans $subjectCount matière${if (subjectCount > 1) "s" else ""}."
                            } else {
                                "Aucune note détaillée pour cette période."
                            }
                            Text(summary, color = AppColors.Slate600, fontSize = 12.5.sp, lineHeight = 18.sp)
                            if (activePeriod.moyenneClasse != null) {
                                Text("Moyenne de la classe : ${formatGrade(activePeriod.moyenneClasse, 2)}.", color = AppColors.Slate500, fontSize = 12.5.sp)
                            }
                            if (isSimulating) {
                                Text("La moyenne affichée tient compte de tes notes simulées.", color = AppColors.Violet700, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                            }
                        }
                    }
                }

                if (usableCount > 0) {
                    // Analyse : évolution + comparaison classe
                    item {
                        AppCard(padding = PaddingValues(16.dp)) {
                            SectionTitle(
                                text = "Analyse de tes résultats",
                                icon = Icons.Rounded.School,
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                "Visualise ta progression et compare tes moyennes à celles de la classe.",
                                color = AppColors.Slate500,
                                fontSize = 12.5.sp,
                            )
                            Spacer(Modifier.height(12.dp))
                            SegmentedTabs(
                                tabs = listOf("Évolution" to 0, "Face à la classe" to 0),
                                selectedIndex = analysisTab,
                                onSelect = { analysisTab = it },
                            )
                            Spacer(Modifier.height(12.dp))
                            if (analysisTab == 0) {
                                EvolutionTab(
                                    periodNotes = periodNotes,
                                    stats = stats,
                                    chartSubject = chartSubject,
                                    onSelectSubject = { chartSubject = it },
                                    subjectMenuOpen = subjectMenuOpen,
                                    onMenuOpenChange = { subjectMenuOpen = it },
                                )
                            } else {
                                ClassComparisonTab(sortedStats)
                            }
                        }
                    }

                    // Matières & coefficients
                    item {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text("Matières & coefficients", style = MaterialTheme.typography.titleMedium)
                            PillBadge("${stats.size} matière${if (stats.size > 1) "s" else ""}", AppColors.Brand50, AppColors.Brand700)
                        }
                    }
                    if (sortedStats.isEmpty()) {
                        item {
                            AppCard {
                                Text("Aucune moyenne par matière n'est disponible pour cette période.", color = AppColors.Slate500, fontSize = 13.sp)
                            }
                        }
                    } else {
                        sortedStats.forEach { stat ->
                            item(key = "subject-${stat.discipline.codeMatiere}-${stat.discipline.id}") {
                                SubjectCard(
                                    stat = stat,
                                    expanded = expandedSubjects.contains(stat.discipline.codeMatiere),
                                    onToggle = {
                                        val code = stat.discipline.codeMatiere
                                        expandedSubjects = if (expandedSubjects.contains(code)) expandedSubjects - code else expandedSubjects + code
                                    },
                                )
                            }
                        }
                    }
                } else {
                    item {
                        AppCard {
                            Text("Pas encore de moyenne", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = AppColors.Slate900)
                            Spacer(Modifier.height(4.dp))
                            Text(
                                "Aucune note n'est disponible pour cette période. Essaie une autre période ou ajoute une note simulée.",
                                color = AppColors.Slate500,
                                fontSize = 13.sp,
                            )
                        }
                    }
                }

                // Simulateur de moyenne
                item {
                    AppCard(padding = PaddingValues(16.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier.size(34.dp).clip(RoundedCornerShape(11.dp)).background(AppColors.Violet50),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(Icons.Rounded.Calculate, contentDescription = null, tint = AppColors.Violet600, modifier = Modifier.size(18.dp))
                            }
                            Spacer(Modifier.width(9.dp))
                            Text("Simulateur de moyenne", style = MaterialTheme.typography.titleMedium)
                        }
                        Spacer(Modifier.height(5.dp))
                        Text(
                            "Ajoute une note fictive pour mesurer son effet sur ta moyenne générale.",
                            color = AppColors.Slate500,
                            fontSize = 12.5.sp,
                        )
                        Spacer(Modifier.height(12.dp))

                        // Matière
                        Text("Matière", color = AppColors.Slate700, fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.height(5.dp))
                        Box {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(14.dp))
                                    .border(1.dp, AppColors.Slate200, RoundedCornerShape(14.dp))
                                    .clickable { simMenuOpen = true }
                                    .padding(horizontal = 12.dp, vertical = 12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    text = selectableSubjects.firstOrNull { it.discipline.codeMatiere == simSubjectCode }?.discipline?.discipline ?: "Choisir une matière",
                                    color = if (simSubjectCode == null) AppColors.Slate400 else AppColors.Slate800,
                                    fontSize = 13.5.sp,
                                    fontWeight = if (simSubjectCode == null) FontWeight.Normal else FontWeight.Medium,
                                    modifier = Modifier.weight(1f),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Icon(Icons.Rounded.ExpandMore, contentDescription = null, tint = AppColors.Slate400, modifier = Modifier.size(18.dp))
                            }
                            DropdownMenu(expanded = simMenuOpen, onDismissRequest = { simMenuOpen = false }) {
                                selectableSubjects.forEach { stat ->
                                    DropdownMenuItem(
                                        text = { Text(stat.discipline.discipline, fontSize = 13.5.sp) },
                                        onClick = {
                                            simSubjectCode = stat.discipline.codeMatiere
                                            simMenuOpen = false
                                            simError = null
                                        },
                                    )
                                }
                            }
                        }

                        Spacer(Modifier.height(10.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text("Note / 20", color = AppColors.Slate700, fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold)
                                Spacer(Modifier.height(5.dp))
                                AppTextField(
                                    value = simNoteText,
                                    onValueChange = {
                                        simNoteText = it
                                        simError = null
                                    },
                                    placeholder = "15,5",
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                )
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text("Coefficient", color = AppColors.Slate700, fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold)
                                Spacer(Modifier.height(5.dp))
                                AppTextField(
                                    value = simCoefText,
                                    onValueChange = {
                                        simCoefText = it
                                        simError = null
                                    },
                                    placeholder = "2",
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                )
                            }
                        }

                        if (simError != null) {
                            Spacer(Modifier.height(8.dp))
                            Text(simError ?: "", color = AppColors.Rose600, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                        }

                        Spacer(Modifier.height(12.dp))
                        PrimaryButton(
                            text = "Ajouter la note simulée",
                            onClick = {
                                val code = simSubjectCode
                                if (code == null) {
                                    simError = "Choisis une matière."
                                } else {
                                    val note = parseNumber(simNoteText.replace(" ", ""))
                                    val coef = parseNumber(simCoefText.replace(" ", ""))
                                    when {
                                        note == null || note < 0 || note > 20 -> simError = "Entre une note comprise entre 0 et 20."
                                        coef == null || coef < 0.5 || coef > 10 -> simError = "Entre un coefficient compris entre 0,5 et 10."
                                        else -> {
                                            val subject = selectableSubjects.firstOrNull { it.discipline.codeMatiere == code }
                                            simulated = simulated + SimulatedGrade(
                                                id = UUID.randomUUID().toString(),
                                                codeMatiere = code,
                                                libelleMatiere = subject?.discipline?.discipline ?: "Matière",
                                                valeur = note,
                                                coef = coef,
                                            )
                                            simNoteText = ""
                                            simError = null
                                        }
                                    }
                                }
                            },
                            modifier = Modifier.fillMaxWidth(),
                            enabled = simSubjectCode != null,
                            icon = Icons.Rounded.Add,
                        )

                        if (isSimulating && simulation != null) {
                            Spacer(Modifier.height(14.dp))
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(18.dp))
                                    .background(AppColors.Violet50)
                                    .border(1.dp, AppColors.Violet100, RoundedCornerShape(18.dp))
                                    .padding(14.dp),
                            ) {
                                Column {
                                    Text("MOYENNE SIMULÉE", color = AppColors.Violet700, fontSize = 9.5.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.2.sp)
                                    Spacer(Modifier.height(4.dp))
                                    Row(verticalAlignment = Alignment.Bottom) {
                                        Text(
                                            formatGrade(simulation.average, 2),
                                            fontSize = 32.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = AppColors.Slate900,
                                        )
                                        Spacer(Modifier.width(4.dp))
                                        Text("/20", color = AppColors.Slate500, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(bottom = 5.dp))
                                        if (simulation.delta != null) {
                                            Spacer(Modifier.width(8.dp))
                                            val d = simulation.delta
                                            val tone = when {
                                                d > 0.004 -> AppColors.Emerald700
                                                d < -0.004 -> AppColors.Rose700
                                                else -> AppColors.Slate600
                                            }
                                            PillBadge(formatSigned(d, 2), Color.White.copy(alpha = 0.8f), tone)
                                        }
                                    }
                                    Spacer(Modifier.height(4.dp))
                                    Text("Moyenne actuelle : ${formatGrade(simulation.baseline, 2)}", color = AppColors.Slate600, fontSize = 12.5.sp, fontWeight = FontWeight.Medium)
                                    val changed = simulation.subjects.filter { it.fakeCount > 0 && it.before != it.after }
                                    changed.forEach { subject ->
                                        Spacer(Modifier.height(4.dp))
                                        Text(
                                            "${subject.discipline} : ${formatGrade(subject.before, 2)} → ${formatGrade(subject.after, 2)}",
                                            color = AppColors.Slate700,
                                            fontSize = 12.5.sp,
                                            fontWeight = FontWeight.Medium,
                                        )
                                    }
                                }
                            }

                            Spacer(Modifier.height(12.dp))
                            Text(
                                "Notes fictives (${simulated.size})",
                                color = AppColors.Slate700,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold,
                            )
                            Spacer(Modifier.height(6.dp))
                            simulated.forEach { grade ->
                                Row(
                                    modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    SubjectBox(grade.codeMatiere, grade.libelleMatiere, size = 32.dp)
                                    Spacer(Modifier.width(8.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(grade.libelleMatiere, fontWeight = FontWeight.SemiBold, fontSize = 12.5.sp, color = AppColors.Slate900, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                        Text("Coef. ${formatNumber(grade.coef)} · simulée", color = AppColors.Slate500, fontSize = 11.sp)
                                    }
                                    Text("${formatNumber(grade.valeur)}/20", color = AppColors.Slate700, fontSize = 12.5.sp, fontWeight = FontWeight.Bold)
                                    Spacer(Modifier.width(4.dp))
                                    Icon(
                                        Icons.Rounded.Delete,
                                        contentDescription = "Supprimer la note simulée",
                                        tint = AppColors.Slate400,
                                        modifier = Modifier
                                            .size(30.dp)
                                            .clip(CircleShape)
                                            .clickable { simulated = simulated.filter { it.id != grade.id } }
                                            .padding(5.dp),
                                    )
                                }
                            }
                            Spacer(Modifier.height(6.dp))
                            Text(
                                "Réinitialiser",
                                color = AppColors.Brand600,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(50))
                                    .clickable { simulated = emptyList() }
                                    .padding(vertical = 4.dp),
                            )
                        }

                        Spacer(Modifier.height(8.dp))
                        Text(
                            "Simulation locale et temporaire : tes notes réelles ne sont jamais modifiées.",
                            color = AppColors.Slate400,
                            fontSize = 11.5.sp,
                            lineHeight = 16.sp,
                        )
                    }
                }
            }
        }
    }

    // Bulletin
    if (bulletinOpen && activePeriod != null && grades != null) {
        val student = viewModel.account
        val bulletinStudentName = listOfNotNull(student?.firstName, student?.lastName).joinToString(" ").ifBlank { "Élève" }
        val bulletinStudentClass = listOfNotNull(student?.className, student?.schoolName).filter { it.isNotBlank() }.joinToString(" · ")
        BulletinModal(
            period = activePeriod,
            stats = sortedStats,
            studentName = bulletinStudentName,
            studentClass = bulletinStudentClass,
            average = baseAverage,
            onDismiss = { bulletinOpen = false },
            onShare = {
                val text = buildString {
                    appendLine("Bulletin scolaire — ${activePeriod.periode}")
                    appendLine("$bulletinStudentName — $bulletinStudentClass")
                    appendLine("Moyenne générale : ${formatGrade(baseAverage, 2)}/20 (${mentionForAverage(baseAverage)})")
                    appendLine("")
                    sortedStats.forEach { stat ->
                        appendLine("${stat.discipline.discipline} (coef. ${formatNumber(stat.discipline.coef)}) : ${formatGrade(stat.average, 2)} / classe ${formatGrade(stat.classAverage, 2)}")
                    }
                }
                val intent = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(Intent.EXTRA_SUBJECT, "Bulletin ${activePeriod.periode}")
                    putExtra(Intent.EXTRA_TEXT, text)
                }
                context.startActivity(Intent.createChooser(intent, "Imprimer ou partager le bulletin"))
            },
        )
    }
}

@Composable
private fun EvolutionTab(
    periodNotes: List<GradeNote>,
    stats: List<SubjectStats>,
    chartSubject: String,
    onSelectSubject: (String) -> Unit,
    subjectMenuOpen: Boolean,
    onMenuOpenChange: (Boolean) -> Unit,
) {
    val usable = periodNotes
        .filter { isUsableNote(it) && noteOn20(it) != null }
        .filter { chartSubject == "all" || it.codeMatiere == chartSubject }
        .sortedBy { if (it.date.isNotBlank()) it.date else it.dateSaisie }
    val values = usable.map { noteOn20(it) ?: 0.0 }
    var selectedPoint by remember(usable) { mutableStateOf(usable.lastIndex.coerceAtLeast(0)) }

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box {
            val activeName = if (chartSubject == "all") "Toutes les matières" else stats.firstOrNull { it.discipline.codeMatiere == chartSubject }?.discipline?.discipline ?: "Toutes les matières"
            Row(
                modifier = Modifier
                    .clip(RoundedCornerShape(50))
                    .background(AppColors.Slate50)
                    .border(1.dp, AppColors.Slate200, RoundedCornerShape(50))
                    .clickable { onMenuOpenChange(true) }
                    .padding(horizontal = 11.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(activeName, color = AppColors.Slate700, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                Spacer(Modifier.width(4.dp))
                Icon(Icons.Rounded.ExpandMore, contentDescription = null, tint = AppColors.Slate500, modifier = Modifier.size(16.dp))
            }
            DropdownMenu(expanded = subjectMenuOpen, onDismissRequest = { onMenuOpenChange(false) }) {
                DropdownMenuItem(
                    text = { Text("Toutes les matières", fontSize = 13.sp) },
                    onClick = {
                        onSelectSubject("all")
                        onMenuOpenChange(false)
                    },
                )
                stats.forEach { stat ->
                    DropdownMenuItem(
                        text = { Text(stat.discipline.discipline, fontSize = 13.sp) },
                        onClick = {
                            onSelectSubject(stat.discipline.codeMatiere)
                            onMenuOpenChange(false)
                        },
                    )
                }
            }
        }
        if (usable.isNotEmpty()) {
            PillBadge("${usable.size} évaluation${if (usable.size > 1) "s" else ""}", AppColors.Brand50, AppColors.Brand700)
        }
    }

    Spacer(Modifier.height(10.dp))

    if (usable.isEmpty()) {
        Text("Aucune évaluation sur cette période.", color = AppColors.Slate500, fontSize = 13.sp, modifier = Modifier.padding(vertical = 12.dp))
        return
    }

    val safeIndex = selectedPoint.coerceIn(0, usable.lastIndex)
    val selectedNote = usable[safeIndex]
    val activeColor = if (chartSubject == "all") AppColors.Brand600 else Color(getSubjectStyle(selectedNote.codeMatiere, selectedNote.libelleMatiere).colorInt)
    val selectedValue = values[safeIndex]
    val roundedValue = Math.round(selectedValue * 10.0) / 10.0

    Row(verticalAlignment = Alignment.Bottom) {
        Text(formatGrade(roundedValue, if (roundedValue % 1.0 == 0.0) 0 else 1), fontSize = 26.sp, fontWeight = FontWeight.Bold, color = activeColor)
        Spacer(Modifier.width(3.dp))
        Text("/20", color = AppColors.Slate500, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(bottom = 4.dp))
        if (selectedNote.moyenneClasse != null) {
            Spacer(Modifier.width(8.dp))
            Text("classe ${formatGrade(selectedNote.moyenneClasse, 1)}", color = AppColors.Slate500, fontSize = 12.sp, modifier = Modifier.padding(bottom = 4.dp))
        }
    }
    Spacer(Modifier.height(2.dp))
    Text(
        selectedNote.devoir,
        fontWeight = FontWeight.SemiBold,
        fontSize = 13.sp,
        color = AppColors.Slate900,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
    )
    val subParts = buildList {
        add(selectedNote.libelleMatiere)
        val date = selectedNote.date.ifBlank { selectedNote.dateSaisie }
        if (date.isNotBlank()) add(formatDateShortYear(parseLocalDate(date)))
        add("coef. ${formatNumber(selectedNote.coef)}")
    }
    Text(subParts.joinToString(" · "), color = AppColors.Slate500, fontSize = 11.5.sp)

    Spacer(Modifier.height(10.dp))

    BoxWithConstraints(modifier = Modifier.fillMaxWidth().height(170.dp)) {
        val widthPx = constraints.maxWidth.toFloat()
        val heightPx = constraints.maxHeight.toFloat()
        val leftPad = 12f
        val rightPad = 12f
        val topPad = 12f
        val bottomPad = 12f
        val chartWidth = (widthPx - leftPad - rightPad).coerceAtLeast(1f)
        val chartHeight = (heightPx - topPad - bottomPad).coerceAtLeast(1f)
        val pointOffsets = values.mapIndexed { index, value ->
            val x = if (values.size == 1) leftPad + chartWidth / 2f else leftPad + chartWidth * index / (values.size - 1).toFloat()
            val y = topPad + chartHeight * (1f - (value / 20.0).toFloat().coerceIn(0f, 1f))
            Offset(x, y)
        }

        Canvas(
            modifier = Modifier
                .fillMaxSize()
                .pointerInput(pointOffsets) {
                    detectTapGestures { tap ->
                        if (pointOffsets.isNotEmpty()) {
                            val nearest = pointOffsets.indices.minByOrNull { i ->
                                kotlin.math.abs(pointOffsets[i].x - tap.x)
                            }
                            if (nearest != null) selectedPoint = nearest
                        }
                    }
                },
        ) {
            val gridColor = Color(0xFFE2E8F0)
            for (i in 0..4) {
                val y = topPad + chartHeight * i / 4f
                drawLine(
                    color = gridColor,
                    start = Offset(leftPad, y),
                    end = Offset(leftPad + chartWidth, y),
                    strokeWidth = 1f,
                    pathEffect = PathEffect.dashPathEffect(floatArrayOf(6f, 6f), 0f),
                )
            }
            if (pointOffsets.size > 1) {
                val fillPath = Path().apply {
                    moveTo(pointOffsets.first().x, topPad + chartHeight)
                    pointOffsets.forEach { lineTo(it.x, it.y) }
                    lineTo(pointOffsets.last().x, topPad + chartHeight)
                    close()
                }
                drawPath(
                    path = fillPath,
                    brush = Brush.verticalGradient(
                        colors = listOf(activeColor.copy(alpha = 0.22f), activeColor.copy(alpha = 0.02f)),
                        startY = topPad,
                        endY = topPad + chartHeight,
                    ),
                )
                val linePath = Path().apply {
                    moveTo(pointOffsets.first().x, pointOffsets.first().y)
                    for (i in 1 until pointOffsets.size) lineTo(pointOffsets[i].x, pointOffsets[i].y)
                }
                drawPath(
                    path = linePath,
                    color = activeColor,
                    style = Stroke(width = 3.5f, cap = StrokeCap.Round),
                )
            }
            pointOffsets.forEachIndexed { index, offset ->
                val isSelected = index == safeIndex
                drawCircle(color = Color.White, radius = if (isSelected) 7f else 5f, center = offset)
                drawCircle(
                    color = activeColor,
                    radius = if (isSelected) 7f else 5f,
                    center = offset,
                    style = Stroke(width = 3f),
                )
                if (isSelected) drawCircle(color = activeColor, radius = 3f, center = offset)
            }
        }
    }

    // Dates clés (max 5 étiquettes)
    val labelIndices = if (usable.size <= 5) usable.indices.toList() else {
        val step = (usable.size - 1) / 4f
        (0..4).map { Math.round(it * step).toInt() }.distinct()
    }
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        labelIndices.forEach { index ->
            val date = usable[index].date.ifBlank { usable[index].dateSaisie }
            Text(
                text = if (date.isNotBlank()) formatDateShort(parseLocalDate(date)) else "—",
                color = AppColors.Slate400,
                fontSize = 10.sp,
                textAlign = TextAlign.Center,
            )
        }
    }
}

@Composable
private fun ClassComparisonTab(stats: List<SubjectStats>) {
    val comparable = stats.filter { it.average != null }.sortedWith(
        compareByDescending<SubjectStats> { it.discipline.coef }.thenByDescending { it.average ?: 0.0 },
    )
    if (comparable.isEmpty()) {
        Text("Aucune moyenne à comparer pour cette période.", color = AppColors.Slate500, fontSize = 13.sp, modifier = Modifier.padding(vertical = 12.dp))
        return
    }
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(AppColors.Brand600))
            Spacer(Modifier.width(4.dp))
            Text("Toi", color = AppColors.Slate600, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(AppColors.Slate300))
            Spacer(Modifier.width(4.dp))
            Text("Classe", color = AppColors.Slate600, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
        }
    }
    Spacer(Modifier.height(10.dp))
    comparable.forEach { stat ->
        val style = getSubjectStyle(stat.discipline.codeMatiere, stat.discipline.discipline)
        val you = stat.average ?: 0.0
        val classAvg = stat.classAverage
        Column(modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    stat.discipline.discipline,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 12.5.sp,
                    color = AppColors.Slate800,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
                Spacer(Modifier.width(6.dp))
                Text(
                    formatGrade(you, 1) + if (classAvg != null) " / classe ${formatGrade(classAvg, 1)}" else "",
                    color = AppColors.Slate600,
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.SemiBold,
                )
            }
            Spacer(Modifier.height(5.dp))
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(6.dp)
                    .clip(RoundedCornerShape(50))
                    .background(AppColors.Slate100),
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth((you / 20.0).toFloat().coerceIn(0.03f, 1f))
                        .height(6.dp)
                        .clip(RoundedCornerShape(50))
                        .background(Color(style.colorInt)),
                )
            }
            if (classAvg != null) {
                Spacer(Modifier.height(4.dp))
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(6.dp)
                        .clip(RoundedCornerShape(50))
                        .background(AppColors.Slate100),
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth((classAvg / 20.0).toFloat().coerceIn(0.03f, 1f))
                            .height(6.dp)
                            .clip(RoundedCornerShape(50))
                            .background(AppColors.Slate300),
                    )
                }
            }
        }
    }
}

@Composable
private fun SubjectCard(
    stat: SubjectStats,
    expanded: Boolean,
    onToggle: () -> Unit,
) {
    val discipline = stat.discipline
    val style = getSubjectStyle(discipline.codeMatiere, discipline.discipline)
    val canExpand = stat.notes.isNotEmpty()
    val teachers = discipline.professeurs.joinToString(", ") { it.nom }

    AppCard(padding = PaddingValues(14.dp), onClick = { if (canExpand) onToggle() }) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            SubjectBox(discipline.codeMatiere, discipline.discipline, size = 42.dp)
            Spacer(Modifier.width(10.dp))
            Column(modifier = Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        discipline.discipline,
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        color = AppColors.Slate900,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false),
                    )
                    Spacer(Modifier.width(6.dp))
                    PillBadge("Coef. ${formatNumber(discipline.coef)}", Color(style.softColorInt), Color(style.colorInt))
                }
                Spacer(Modifier.height(2.dp))
                val sub = buildList {
                    add(
                        when {
                            stat.noteCount > 0 -> "${stat.noteCount} note${if (stat.noteCount > 1) "s" else ""}"
                            stat.averageSource == "ed" -> "Moyenne établissement"
                            else -> "Aucune note"
                        },
                    )
                    if (teachers.isNotBlank()) add(teachers)
                    if (stat.classAverage != null) add("Classe ${formatGrade(stat.classAverage, 1)}")
                }.joinToString(" · ")
                Text(sub, color = AppColors.Slate500, fontSize = 11.5.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
            Spacer(Modifier.width(8.dp))
            Column(horizontalAlignment = Alignment.End) {
                ScoreBadgeView(stat.average)
                if (canExpand) {
                    Spacer(Modifier.height(3.dp))
                    Icon(
                        if (expanded) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                        contentDescription = if (expanded) "Replier" else "Déplier",
                        tint = AppColors.Slate400,
                        modifier = Modifier.size(18.dp),
                    )
                }
            }
        }

        if (expanded) {
            Spacer(Modifier.height(12.dp))
            if (stat.averageSource == "ed" && stat.notes.isEmpty()) {
                Text(
                    "Moyenne communiquée par l'établissement (aucune note détaillée disponible).",
                    color = AppColors.Slate500,
                    fontSize = 12.5.sp,
                )
            }
            val sortedNotes = stat.notes.sortedByDescending { if (it.date.isNotBlank()) it.date else it.dateSaisie }
            sortedNotes.forEach { note ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 8.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(AppColors.Slate50)
                        .padding(11.dp),
                ) {
                    Row(verticalAlignment = Alignment.Top) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(note.devoir.ifBlank { typeDevoirLabel(note.typeDevoir) }, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, color = AppColors.Slate900)
                            Spacer(Modifier.height(2.dp))
                            val parts = buildList {
                                if (note.typeDevoir.isNotBlank()) add(typeDevoirLabel(note.typeDevoir))
                                val date = note.date.ifBlank { note.dateSaisie }
                                if (date.isNotBlank()) add(formatDateShortYear(parseLocalDate(date)))
                                add("Coef. ${formatNumber(note.coef)}")
                                if (note.moyenneClasse != null) add("Classe ${formatGrade(note.moyenneClasse, 1)}")
                            }
                            Text(parts.joinToString(" · "), color = AppColors.Slate500, fontSize = 11.sp, lineHeight = 15.sp)
                            if (note.noteSur != 20.0 && note.valeur != null) {
                                Text("soit ${formatGrade(noteOn20(note), 2)}/20", color = AppColors.Slate500, fontSize = 11.sp)
                            }
                        }
                        Spacer(Modifier.width(8.dp))
                        when {
                            note.nonSignificatif -> Text("Non significatif", color = AppColors.Slate500, fontSize = 11.sp, fontWeight = FontWeight.Medium)
                            note.valeur == null -> Text("Non noté", color = AppColors.Slate500, fontSize = 11.sp, fontWeight = FontWeight.Medium)
                            else -> ScoreBadgeView(note.valeur, note.noteSur)
                        }
                    }
                    if (note.commentaire.isNotBlank()) {
                        Spacer(Modifier.height(6.dp))
                        Text(note.commentaire, color = AppColors.Slate600, fontSize = 12.sp, fontStyle = FontStyle.Italic, lineHeight = 17.sp)
                    }
                }
            }
            if (!discipline.appreciation.isNullOrBlank()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color(style.softColorInt))
                        .padding(horizontal = 11.dp, vertical = 9.dp),
                ) {
                    Text(
                        discipline.appreciation,
                        color = AppColors.Slate700,
                        fontSize = 12.5.sp,
                        fontStyle = FontStyle.Italic,
                        lineHeight = 18.sp,
                    )
                }
            }
        }
    }
}

@Composable
private fun BulletinModal(
    period: GradePeriod,
    stats: List<SubjectStats>,
    studentName: String,
    studentClass: String,
    average: Double?,
    onDismiss: () -> Unit,
    onShare: () -> Unit,
) {
    AppModal(onDismissRequest = onDismiss, fullScreen = true) {
        Column(modifier = Modifier.fillMaxWidth().verticalScroll(rememberScrollState())) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text("Aperçu du bulletin", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = AppColors.Slate900)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    SecondaryButton(text = "Partager", onClick = onShare, icon = Icons.Rounded.Print)
                    Spacer(Modifier.width(6.dp))
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Rounded.ArrowForward, contentDescription = "Fermer", tint = AppColors.Slate500)
                    }
                }
            }
            Box(modifier = Modifier.fillMaxWidth().height(1.dp).background(AppColors.Slate100))
            Column(modifier = Modifier.padding(18.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.Top,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("École Directe Pro", fontWeight = FontWeight.Bold, fontSize = 16.sp, color = AppColors.Brand600)
                        Text("Bulletin scolaire", fontSize = 13.sp, color = AppColors.Slate600, fontWeight = FontWeight.SemiBold)
                        Text(period.periode, fontSize = 12.5.sp, color = AppColors.Slate500)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        val school = studentClass.substringAfter(" · ", "")
                        if (school.isNotBlank()) Text(school, fontSize = 12.sp, color = AppColors.Slate600, fontWeight = FontWeight.SemiBold)
                        Text("Année scolaire ${getSchoolYear()}", fontSize = 11.5.sp, color = AppColors.Slate500)
                        Text("Édité le ${formatDateShortYear(LocalDate.now())}", fontSize = 11.5.sp, color = AppColors.Slate500)
                    }
                }

                Spacer(Modifier.height(14.dp))
                Text(studentName, fontWeight = FontWeight.Bold, fontSize = 17.sp, color = AppColors.Slate900)
                Text(studentClass, fontSize = 12.5.sp, color = AppColors.Slate500)
                if (period.dateDebut.isNotBlank() && period.dateFin.isNotBlank()) {
                    Text(
                        "Période du ${formatDateShortYear(parseLocalDate(period.dateDebut))} au ${formatDateShortYear(parseLocalDate(period.dateFin))}",
                        fontSize = 12.sp,
                        color = AppColors.Slate500,
                    )
                }

                Spacer(Modifier.height(14.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    BulletinStat("Moyenne générale", formatGrade(average, 2) + "/20", Modifier.weight(1f))
                    BulletinStat("Mention", mentionForAverage(average), Modifier.weight(1f))
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    BulletinStat("Moyenne de la classe", formatGrade(period.moyenneClasse, 2) + "/20", Modifier.weight(1f))
                    BulletinStat("Matières évaluées", stats.count { it.average != null }.toString(), Modifier.weight(1f))
                }

                Spacer(Modifier.height(16.dp))
                Row(modifier = Modifier.fillMaxWidth().padding(bottom = 6.dp)) {
                    Text("Matière", color = AppColors.Slate400, fontSize = 10.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(2f))
                    Text("Coef.", color = AppColors.Slate400, fontSize = 10.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(0.7f))
                    Text("Élève", color = AppColors.Slate400, fontSize = 10.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(0.8f))
                    Text("Classe", color = AppColors.Slate400, fontSize = 10.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(0.8f))
                }
                Box(modifier = Modifier.fillMaxWidth().height(1.dp).background(AppColors.Slate200))
                stats.filter { it.average != null }.forEach { stat ->
                    val d = stat.discipline
                    Column(modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp)) {
                        Row(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.weight(2f)) {
                                Text(d.discipline, fontWeight = FontWeight.SemiBold, fontSize = 12.5.sp, color = AppColors.Slate900)
                                val profs = d.professeurs.joinToString(", ") { it.nom }.ifBlank { "—" }
                                Text(profs, color = AppColors.Slate500, fontSize = 10.5.sp)
                                val info = if (stat.noteCount > 0) "${stat.noteCount} note${if (stat.noteCount > 1) "s" else ""}" else "moyenne établissement"
                                Text(info, color = AppColors.Slate400, fontSize = 10.5.sp)
                            }
                            Text(formatNumber(d.coef), color = AppColors.Slate700, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(0.7f))
                            Text(formatGrade(stat.average, 2), color = AppColors.Brand700, fontSize = 12.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(0.8f))
                            Text(formatGrade(stat.classAverage, 2), color = AppColors.Slate600, fontSize = 12.sp, fontWeight = FontWeight.Medium, modifier = Modifier.weight(0.8f))
                        }
                        if (!d.appreciation.isNullOrBlank()) {
                            Spacer(Modifier.height(3.dp))
                            Text(d.appreciation, color = AppColors.Slate500, fontSize = 11.sp, fontStyle = FontStyle.Italic, lineHeight = 15.sp)
                        }
                    }
                    Box(modifier = Modifier.fillMaxWidth().height(1.dp).background(AppColors.Slate100))
                }

                if (!period.appreciation.isNullOrBlank()) {
                    Spacer(Modifier.height(12.dp))
                    Text("Appréciation du conseil de classe", fontWeight = FontWeight.Bold, fontSize = 12.5.sp, color = AppColors.Slate900)
                    Spacer(Modifier.height(4.dp))
                    Text(period.appreciation, color = AppColors.Slate600, fontSize = 12.5.sp, lineHeight = 18.sp)
                }
                if (!period.decisionDuConseil.isNullOrBlank()) {
                    Spacer(Modifier.height(10.dp))
                    Text("Décision du conseil", fontWeight = FontWeight.Bold, fontSize = 12.5.sp, color = AppColors.Slate900)
                    Spacer(Modifier.height(4.dp))
                    Text(period.decisionDuConseil, color = AppColors.Slate600, fontSize = 12.5.sp)
                }

                Spacer(Modifier.height(16.dp))
                if (period.nomPP.isNotBlank()) {
                    Text("Professeur principal : ${period.nomPP}", color = AppColors.Slate600, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                }
                Spacer(Modifier.height(4.dp))
                Text("Document généré à titre indicatif depuis École Directe Pro.", color = AppColors.Slate400, fontSize = 11.sp)
                Spacer(Modifier.height(12.dp))
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(70.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .border(1.dp, AppColors.Slate200, RoundedCornerShape(14.dp))
                        .padding(10.dp),
                ) {
                    Text("Signature du responsable", color = AppColors.Slate400, fontSize = 11.sp)
                }
                Spacer(Modifier.height(14.dp))
                PrimaryButton(text = "Fermer l'aperçu", onClick = onDismiss, modifier = Modifier.fillMaxWidth(), icon = Icons.Rounded.Check)
            }
        }
    }
}

@Composable
private fun BulletinStat(label: String, value: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .background(AppColors.Slate50)
            .border(1.dp, AppColors.Slate100, RoundedCornerShape(14.dp))
            .padding(horizontal = 10.dp, vertical = 9.dp),
    ) {
        Text(label.uppercase(), color = AppColors.Slate400, fontSize = 8.5.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.7.sp, maxLines = 1)
        Spacer(Modifier.height(3.dp))
        Text(value, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = AppColors.Slate900, maxLines = 1)
    }
}

