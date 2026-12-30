package com.ecoledirectepro.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Assignment
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.EventAvailable
import androidx.compose.material.icons.rounded.Mail
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.TrendingDown
import androidx.compose.material.icons.rounded.TrendingFlat
import androidx.compose.material.icons.rounded.TrendingUp
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ecoledirectepro.app.AppScreen
import com.ecoledirectepro.app.AppViewModel
import com.ecoledirectepro.app.data.Course
import com.ecoledirectepro.app.data.GradeNote
import com.ecoledirectepro.app.data.HomeworkItem
import com.ecoledirectepro.app.data.MessageFolderType
import com.ecoledirectepro.app.data.MessageSummary
import com.ecoledirectepro.app.data.buildSubjectStats
import com.ecoledirectepro.app.data.defaultPeriod
import com.ecoledirectepro.app.data.formatDateLong
import com.ecoledirectepro.app.data.formatDateShort
import com.ecoledirectepro.app.data.formatDateShortYear
import com.ecoledirectepro.app.data.formatGrade
import com.ecoledirectepro.app.data.formatIsoTime
import com.ecoledirectepro.app.data.formatRelativeTime
import com.ecoledirectepro.app.data.formatSigned
import com.ecoledirectepro.app.data.getSubjectStyle
import com.ecoledirectepro.app.data.htmlToPlainText
import com.ecoledirectepro.app.data.humanDuration
import com.ecoledirectepro.app.data.mentionForAverage
import com.ecoledirectepro.app.data.notesForPeriod
import com.ecoledirectepro.app.data.parseLocalDate
import com.ecoledirectepro.app.data.parseLocalDateTime
import com.ecoledirectepro.app.data.partyFullName
import com.ecoledirectepro.app.data.relativeDayLabel
import com.ecoledirectepro.app.data.selectablePeriods
import com.ecoledirectepro.app.data.toISODate
import com.ecoledirectepro.app.data.weightedGeneralAverage
import com.ecoledirectepro.app.ui.theme.AppColors
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.temporal.ChronoUnit

@Composable
fun DashboardScreen(
    viewModel: AppViewModel,
    onNavigate: (AppScreen) -> Unit,
    onOpenMessage: (Long) -> Unit,
) {
    val state = viewModel.state
    val account = viewModel.account
    val today = LocalDate.now()
    val now = LocalDateTime.now()
    val startISO = toISODate(today)
    val endISO = toISODate(today.plusDays(7))
    val ttKey = "${startISO}_$endISO"

    val courses = state.timetableCache[ttKey]
    val coursesLoading = state.timetableLoading.contains(ttKey)
    val coursesError = state.timetableErrors[ttKey]

    val grades = state.grades
    val period = grades?.let { defaultPeriod(it) }
    val periodNotes = if (grades != null) notesForPeriod(grades, period) else emptyList()
    val stats = if (period != null) buildSubjectStats(period, periodNotes) else emptyList()
    val average = period?.moyenneGenerale ?: weightedGeneralAverage(stats)
    val periods = grades?.let { selectablePeriods(it) } ?: emptyList()
    val periodIndex = periods.indexOfFirst { it.idPeriode == period?.idPeriode }
    val previous = if (periodIndex > 0) periods[periodIndex - 1] else null
    val previousAverage = previous?.let { prev ->
        prev.moyenneGenerale ?: (grades?.let { weightedGeneralAverage(buildSubjectStats(prev, notesForPeriod(it, prev))) })
    }
    val delta = if (average != null && previousAverage != null) average - previousAverage else null

    val homeworkDays = viewModel.homeworkDays()
    val allHomework = homeworkDays.values.flatten().sortedWith(compareBy<HomeworkItem> { it.date }.thenBy { it.id })
    val taskItems = allHomework.filter { it.hasTask }
    val pendingHomework = taskItems.filter { !it.effectue }
    val pendingDetailDates = pendingHomework.map { it.date }.distinct().take(4)

    val unreadCount = viewModel.unreadCount
    val inbox = state.messagesLists["received:0"] ?: emptyList()
    val latestMessages = inbox.sortedByDescending { it.date }.take(3)
    val latestGrades = (grades?.notes ?: emptyList())
        .filter { it.valeur != null }
        .sortedByDescending { if (it.dateSaisie.isNotBlank()) it.dateSaisie else it.date }
        .take(4)

    val schoolLife = state.schoolLife
    val lifePending = if (schoolLife != null) {
        (schoolLife.absences + schoolLife.retards).filter { item ->
            val waiting = item.typeJustification?.contains("attente", ignoreCase = true) ?: false
            waiting || !item.justifie
        }
    } else emptyList()

    LaunchedEffect(state.refreshTick) {
        viewModel.loadTimetable(startISO, endISO)
        viewModel.loadMessages(0, MessageFolderType.RECEIVED)
    }
    val pendingKey = pendingDetailDates.joinToString(",")
    LaunchedEffect(state.refreshTick, pendingKey) {
        if (pendingDetailDates.isNotEmpty()) viewModel.ensureHomeworkDetails(pendingDetailDates)
    }

    val nextCourse = courses?.filter { !it.isAnnule && parseLocalDateTime(it.end) > now }?.minByOrNull { it.start }
    val nextOngoing = nextCourse != null && !parseLocalDateTime(nextCourse.start).isAfter(now)
    val todayCourses = courses?.filter { it.start.take(10) == startISO }?.sortedBy { it.start } ?: emptyList()
    val agendaDate = if (todayCourses.isNotEmpty()) startISO else nextCourse?.start?.take(10) ?: startISO
    val agendaCourses = if (agendaDate == startISO) {
        todayCourses
    } else {
        courses?.filter { it.start.take(10) == agendaDate }?.sortedBy { it.start } ?: emptyList()
    }
    val agendaLabel = if (agendaDate == startISO) "Aujourd'hui" else relativeDayLabel(agendaDate, today)

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Column {
                Text(
                    text = formatDateLong(today).uppercase(),
                    color = AppColors.Brand600,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 1.4.sp,
                )
                Spacer(Modifier.height(6.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "Bonjour, ${account?.firstName?.ifBlank { "toi" } ?: "toi"}.",
                        style = MaterialTheme.typography.headlineMedium,
                    )
                    Spacer(Modifier.width(6.dp))
                    Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(AppColors.Brand600))
                }
                Spacer(Modifier.height(5.dp))
                Text(
                    text = "Voici l'essentiel de ta journée, sans perdre de temps.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = AppColors.Slate500,
                )
            }
        }

        // Carte héro : prochain cours
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(28.dp))
                    .background(Brush.linearGradient(listOf(Color(0xFFF1F6FF), Color(0xFFE9F2FF), Color(0xFFDCEAFF))))
                    .border(1.dp, AppColors.Brand100, RoundedCornerShape(28.dp))
                    .padding(18.dp),
            ) {
                when {
                    courses == null && coursesLoading -> {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            LoadingLine(modifier = Modifier.width(120.dp), height = 12.dp)
                            Spacer(Modifier.width(10.dp))
                            LoadingLine(modifier = Modifier.width(70.dp), height = 12.dp)
                        }
                        Spacer(Modifier.height(12.dp))
                        LoadingLine(modifier = Modifier.fillMaxWidth(0.7f), height = 22.dp)
                        Spacer(Modifier.height(8.dp))
                        LoadingLine(modifier = Modifier.fillMaxWidth(0.45f), height = 14.dp)
                    }
                    courses == null && coursesError != null -> {
                        InlineError(message = coursesError, onRetry = { viewModel.loadTimetable(startISO, endISO, true) })
                    }
                    nextCourse == null -> {
                        Column {
                            Text(
                                "JOURNÉE LIBRE",
                                color = AppColors.Brand600,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                letterSpacing = 1.4.sp,
                            )
                            Spacer(Modifier.height(6.dp))
                            Text("Aucun cours à venir.", style = MaterialTheme.typography.titleLarge)
                            Spacer(Modifier.height(4.dp))
                            Text(
                                "Profite de ce temps libre pour avancer sur tes devoirs.",
                                color = AppColors.Slate500,
                                fontSize = 13.sp,
                            )
                            Spacer(Modifier.height(10.dp))
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(50))
                                    .background(AppColors.Brand600)
                                    .clickable { onNavigate(AppScreen.DEVOIRS) }
                                    .padding(horizontal = 14.dp, vertical = 9.dp),
                            ) {
                                Text("Ouvrir le cahier de textes", color = Color.White, fontSize = 12.5.sp, fontWeight = FontWeight.Bold)
                                Spacer(Modifier.width(5.dp))
                                Icon(Icons.Rounded.ArrowForward, contentDescription = null, tint = Color.White, modifier = Modifier.size(14.dp))
                            }
                        }
                    }
                    else -> {
                        val subjectStyle = getSubjectStyle(nextCourse.codeMatiere, nextCourse.matiere, nextCourse.color.ifBlank { null })
                        Column {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                if (nextOngoing) {
                                    Box(modifier = Modifier.size(7.dp).clip(CircleShape).background(AppColors.Emerald600))
                                    Spacer(Modifier.width(6.dp))
                                }
                                Text(
                                    text = if (nextOngoing) "EN COURS" else if (nextCourse.start.take(10) == startISO) "PROCHAIN COURS" else relativeDayLabel(nextCourse.start.take(10), today).uppercase(),
                                    color = if (nextOngoing) AppColors.Emerald700 else AppColors.Brand600,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    letterSpacing = 1.4.sp,
                                )
                                Spacer(Modifier.width(8.dp))
                                Text(
                                    text = formatTimeRangeLabel(nextCourse.start, nextCourse.end),
                                    color = AppColors.Slate600,
                                    fontSize = 12.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                )
                            }
                            Spacer(Modifier.height(10.dp))
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                SubjectBox(nextCourse.codeMatiere, nextCourse.matiere, size = 46.dp, fallbackColor = nextCourse.color.ifBlank { null })
                                Spacer(Modifier.width(12.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = nextCourse.matiere,
                                        fontSize = 20.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = AppColors.Slate900,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    val details = listOfNotNull(
                                        nextCourse.salle?.takeIf { it.isNotBlank() && !nextCourse.isAnnule }?.let { "Salle $it" },
                                        nextCourse.prof?.takeIf { it.isNotBlank() },
                                    ).joinToString(" · ")
                                    if (details.isNotBlank()) {
                                        Spacer(Modifier.height(3.dp))
                                        Text(details, color = AppColors.Slate500, fontSize = 12.5.sp)
                                    }
                                }
                            }
                            Spacer(Modifier.height(12.dp))
                            Row(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(50))
                                    .background(Color.White.copy(alpha = 0.75f))
                                    .padding(horizontal = 12.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(
                                    if (nextOngoing) Icons.Rounded.CalendarMonth else Icons.Rounded.CheckCircle,
                                    contentDescription = null,
                                    tint = Color(subjectStyle.colorInt),
                                    modifier = Modifier.size(14.dp),
                                )
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    text = if (nextOngoing) {
                                        "Jusqu'à ${formatIsoTime(nextCourse.end)}"
                                    } else {
                                        humanDuration(now, parseLocalDateTime(nextCourse.start))
                                    },
                                    color = AppColors.Slate700,
                                    fontSize = 12.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                )
                            }
                        }
                    }
                }
            }
        }

        // Statistiques
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StatCard(
                        modifier = Modifier.weight(1f),
                        title = "Moyenne générale",
                        value = formatGrade(average, 2),
                        legend = if (period != null) "${period.periode} · ${mentionForAverage(average)}" else "Aucune période",
                        icon = Icons.Rounded.School,
                        iconTint = AppColors.Brand600,
                        iconBg = AppColors.Brand50,
                        trend = delta,
                        onClick = { onNavigate(AppScreen.NOTES) },
                    )
                    StatCard(
                        modifier = Modifier.weight(1f),
                        title = "Devoirs à faire",
                        value = pendingHomework.size.toString(),
                        legend = if (taskItems.isEmpty()) "Aucun devoir en attente" else "sur ${taskItems.size} devoir${if (taskItems.size > 1) "s" else ""} au total",
                        icon = Icons.Rounded.Assignment,
                        iconTint = AppColors.Amber600,
                        iconBg = AppColors.Amber50,
                        onClick = { onNavigate(AppScreen.DEVOIRS) },
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StatCard(
                        modifier = Modifier.weight(1f),
                        title = "Messages non lus",
                        value = unreadCount.toString(),
                        legend = if (unreadCount > 0) "dans ta boîte de réception" else "Ta messagerie est à jour",
                        icon = Icons.Rounded.Mail,
                        iconTint = AppColors.Violet600,
                        iconBg = AppColors.Violet50,
                        onClick = { onNavigate(AppScreen.MESSAGERIE) },
                    )
                    StatCard(
                        modifier = Modifier.weight(1f),
                        title = "Vie scolaire",
                        value = ((schoolLife?.absences?.size ?: 0) + (schoolLife?.retards?.size ?: 0)).toString(),
                        legend = if (schoolLife != null) {
                            "${plural((schoolLife.absences.size), "absence")} · ${plural(schoolLife.retards.size, "retard")}"
                        } else "Aucune donnée",
                        icon = Icons.Rounded.Shield,
                        iconTint = AppColors.Emerald600,
                        iconBg = AppColors.Emerald50,
                        onClick = { onNavigate(AppScreen.VIE_SCOLAIRE) },
                    )
                }
            }
        }

        // Bandeau vie scolaire à régulariser
        if (lifePending.isNotEmpty()) {
            item {
                val absPending = lifePending.count { it.kind == "absence" }
                val retPending = lifePending.count { it.kind == "retard" }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(20.dp))
                        .background(AppColors.Amber50)
                        .border(1.dp, AppColors.Amber100, RoundedCornerShape(20.dp))
                        .clickable { onNavigate(AppScreen.VIE_SCOLAIRE) }
                        .padding(13.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(Icons.Rounded.WarningAmber, contentDescription = null, tint = AppColors.Amber600, modifier = Modifier.size(22.dp))
                    Spacer(Modifier.width(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "${lifePending.size} élément${if (lifePending.size > 1) "s" else ""} à régulariser en vie scolaire",
                            color = AppColors.Amber700,
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp,
                        )
                        val detail = listOfNotNull(
                            if (absPending > 0) plural(absPending, "absence") else null,
                            if (retPending > 0) plural(retPending, "retard") else null,
                        ).joinToString(" · ")
                        Text("$detail en attente de justification.", color = AppColors.Amber700, fontSize = 12.sp)
                    }
                    Icon(Icons.Rounded.ArrowForward, contentDescription = null, tint = AppColors.Amber700, modifier = Modifier.size(16.dp))
                }
            }
        }

        // Agenda du jour
        item {
            AppCard(padding = PaddingValues(16.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Text(agendaLabel, style = MaterialTheme.typography.titleMedium)
                        Text(
                            text = if (agendaDate == startISO) formatDateLongNoYearShort(today) else formatDateShort(parseLocalDate(agendaDate)),
                            color = AppColors.Slate500,
                            fontSize = 12.sp,
                        )
                    }
                    Icon(Icons.Rounded.CalendarMonth, contentDescription = null, tint = AppColors.Brand600, modifier = Modifier.size(20.dp))
                }
                Spacer(Modifier.height(10.dp))
                when {
                    courses == null && coursesLoading -> {
                        LoadingLine(modifier = Modifier.fillMaxWidth(0.8f), height = 14.dp)
                        Spacer(Modifier.height(8.dp))
                        LoadingLine(modifier = Modifier.fillMaxWidth(0.6f), height = 14.dp)
                    }
                    agendaCourses.isEmpty() -> {
                        Text("Pas de cours sur cette journée.", color = AppColors.Slate500, fontSize = 13.sp)
                    }
                    else -> {
                        agendaCourses.take(4).forEach { course ->
                            AgendaRow(course)
                            if (course != agendaCourses.take(4).last()) Spacer(Modifier.height(8.dp))
                        }
                        if (agendaCourses.size > 4) {
                            Spacer(Modifier.height(10.dp))
                            Text(
                                text = "+ ${agendaCourses.size - 4} autre${if (agendaCourses.size - 4 > 1) "s" else ""} cours",
                                color = AppColors.Brand600,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(50))
                                    .clickable { onNavigate(AppScreen.EDT) }
                                    .padding(vertical = 4.dp, horizontal = 2.dp),
                            )
                        }
                    }
                }
            }
        }

        // Devoirs à faire
        item {
            AppCard(padding = PaddingValues(16.dp)) {
                SectionTitle(
                    text = "Devoirs à faire",
                    icon = Icons.Rounded.Assignment,
                    tint = AppColors.Amber600,
                    iconBackground = AppColors.Amber50,
                    trailing = {
                        if (pendingHomework.size > 4) {
                            Text(
                                text = "Tout voir",
                                color = AppColors.Brand600,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.clickable { onNavigate(AppScreen.DEVOIRS) },
                            )
                        }
                    },
                )
                Spacer(Modifier.height(10.dp))
                when {
                    state.homeworkLoading && allHomework.isEmpty() -> {
                        LoadingLine(modifier = Modifier.fillMaxWidth(0.85f), height = 14.dp)
                        Spacer(Modifier.height(8.dp))
                        LoadingLine(modifier = Modifier.fillMaxWidth(0.65f), height = 14.dp)
                    }
                    state.homeworkError != null && allHomework.isEmpty() -> {
                        InlineError(message = state.homeworkError, onRetry = { viewModel.loadHomework(true) })
                    }
                    pendingHomework.isEmpty() -> {
                        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp)) {
                            Icon(Icons.Rounded.CheckCircle, contentDescription = null, tint = AppColors.Emerald600, modifier = Modifier.size(28.dp))
                            Spacer(Modifier.height(6.dp))
                            Text("Tout est à jour", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = AppColors.Slate900)
                            Text(
                                "Aucun devoir en attente pour le moment. Prends une longueur d'avance en relisant tes notes.",
                                color = AppColors.Slate500,
                                fontSize = 12.5.sp,
                                textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                            )
                        }
                    }
                    else -> {
                        pendingHomework.take(4).forEachIndexed { index, item ->
                            DashboardHomeworkRow(
                                item = item,
                                detailFailed = state.homeworkDetailFailed.contains(item.date),
                                today = today,
                                onToggle = { viewModel.toggleHomework(item) },
                            )
                            if (index < pendingHomework.take(4).lastIndex) Spacer(Modifier.height(10.dp))
                        }
                        if (pendingHomework.size > 4) {
                            Spacer(Modifier.height(10.dp))
                            Text(
                                text = "Voir les ${pendingHomework.size} devoirs à faire",
                                color = AppColors.Brand600,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(50))
                                    .clickable { onNavigate(AppScreen.DEVOIRS) }
                                    .padding(vertical = 4.dp),
                            )
                        }
                        if (state.homeworkError != null) {
                            Spacer(Modifier.height(10.dp))
                            InlineError(message = "Certaines données n'ont pas pu être actualisées.", onRetry = { viewModel.loadHomework(true) })
                        }
                    }
                }
            }
        }

        // Dernières notes
        item {
            AppCard(padding = PaddingValues(16.dp), onClick = { onNavigate(AppScreen.NOTES) }) {
                SectionTitle(
                    text = "Dernières notes",
                    icon = Icons.Rounded.School,
                    tint = AppColors.Brand600,
                    iconBackground = AppColors.Brand50,
                )
                Spacer(Modifier.height(10.dp))
                when {
                    state.gradesLoading && grades == null -> {
                        LoadingLine(modifier = Modifier.fillMaxWidth(0.8f), height = 14.dp)
                        Spacer(Modifier.height(8.dp))
                        LoadingLine(modifier = Modifier.fillMaxWidth(0.55f), height = 14.dp)
                    }
                    state.gradesError != null && grades == null -> {
                        InlineError(message = state.gradesError, onRetry = { viewModel.loadGrades(true) })
                    }
                    latestGrades.isEmpty() -> {
                        Text("Aucune note publiée pour le moment.", color = AppColors.Slate500, fontSize = 13.sp)
                    }
                    else -> {
                        latestGrades.forEachIndexed { index, note ->
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                SubjectBox(note.codeMatiere, note.libelleMatiere, size = 38.dp)
                                Spacer(Modifier.width(10.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        note.libelleMatiere,
                                        fontWeight = FontWeight.SemiBold,
                                        fontSize = 13.sp,
                                        color = AppColors.Slate900,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        note.devoir,
                                        color = AppColors.Slate500,
                                        fontSize = 11.5.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                                ScoreBadgeView(note.valeur, note.noteSur)
                                Spacer(Modifier.width(8.dp))
                                Text(
                                    formatDateShort(parseLocalDate(note.date.ifBlank { note.dateSaisie })),
                                    color = AppColors.Slate400,
                                    fontSize = 11.sp,
                                )
                            }
                            if (index < latestGrades.lastIndex) Spacer(Modifier.height(10.dp))
                        }
                    }
                }
            }
        }

        // Derniers messages
        item {
            AppCard(padding = PaddingValues(16.dp), onClick = { onNavigate(AppScreen.MESSAGERIE) }) {
                SectionTitle(
                    text = "Derniers messages",
                    icon = Icons.Rounded.Mail,
                    tint = AppColors.Violet600,
                    iconBackground = AppColors.Violet50,
                )
                Spacer(Modifier.height(10.dp))
                when {
                    inbox.isEmpty() && state.messagesLoading.contains("received:0") -> {
                        LoadingLine(modifier = Modifier.fillMaxWidth(0.85f), height = 14.dp)
                        Spacer(Modifier.height(8.dp))
                        LoadingLine(modifier = Modifier.fillMaxWidth(0.6f), height = 14.dp)
                    }
                    state.messagesErrors["received:0"] != null && inbox.isEmpty() -> {
                        InlineError(
                            message = state.messagesErrors["received:0"] ?: "",
                            onRetry = { viewModel.loadMessages(0, MessageFolderType.RECEIVED, true) },
                        )
                    }
                    latestMessages.isEmpty() -> {
                        Text("Aucun message pour le moment.", color = AppColors.Slate500, fontSize = 13.sp)
                    }
                    else -> {
                        latestMessages.forEachIndexed { index, message ->
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(14.dp))
                                    .clickable { onOpenMessage(message.id) }
                                    .padding(vertical = 3.dp),
                            ) {
                                val colorHex = com.ecoledirectepro.app.data.partyColor(message.from)
                                AvatarCircle(
                                    firstName = message.from.prenom ?: message.from.nom,
                                    lastName = message.from.nom,
                                    size = 36.dp,
                                    background = Color(com.ecoledirectepro.app.data.hexToColorInt(colorHex)).copy(alpha = 0.14f),
                                    foreground = Color(com.ecoledirectepro.app.data.hexToColorInt(colorHex)),
                                )
                                Spacer(Modifier.width(10.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        if (!message.read) {
                                            Box(modifier = Modifier.size(6.dp).clip(CircleShape).background(AppColors.Brand600))
                                            Spacer(Modifier.width(5.dp))
                                        }
                                        Text(
                                            partyFullName(message.from),
                                            fontWeight = if (message.read) FontWeight.Medium else FontWeight.Bold,
                                            fontSize = 12.5.sp,
                                            color = AppColors.Slate900,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                    Text(
                                        message.subject,
                                        fontWeight = if (message.read) FontWeight.Normal else FontWeight.SemiBold,
                                        fontSize = 12.5.sp,
                                        color = if (message.read) AppColors.Slate500 else AppColors.Slate800,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                                Spacer(Modifier.width(6.dp))
                                Text(formatRelativeTime(message.date), color = AppColors.Slate400, fontSize = 11.sp)
                            }
                            if (index < latestMessages.lastIndex) Spacer(Modifier.height(8.dp))
                        }
                    }
                }
            }
        }

        if (state.schoolLifeError != null) {
            item {
                InlineError(message = state.schoolLifeError, onRetry = { viewModel.loadSchoolLife(true) })
            }
        }
    }
}

private fun plural(count: Int, word: String): String = "$count ${word}${if (count > 1) "s" else ""}"

private fun formatTimeRangeLabel(start: String, end: String): String = "${formatIsoTime(start)} – ${formatIsoTime(end)}"

private fun formatDateLongNoYearShort(date: LocalDate): String {
    return com.ecoledirectepro.app.data.formatDateLongNoYear(date)
}

@Composable
private fun StatCard(
    title: String,
    value: String,
    legend: String,
    icon: ImageVector,
    iconTint: Color,
    iconBg: Color,
    modifier: Modifier = Modifier,
    trend: Double? = null,
    onClick: () -> Unit,
) {
    AppCard(modifier = modifier, padding = PaddingValues(13.dp), onClick = onClick) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(title.uppercase(), color = AppColors.Slate400, fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.8.sp, maxLines = 1)
            Box(
                modifier = Modifier.size(28.dp).clip(RoundedCornerShape(9.dp)).background(iconBg),
                contentAlignment = Alignment.Center,
            ) {
                Icon(icon, contentDescription = null, tint = iconTint, modifier = Modifier.size(15.dp))
            }
        }
        Spacer(Modifier.height(6.dp))
        Row(verticalAlignment = Alignment.Bottom) {
            Text(value, fontSize = 25.sp, fontWeight = FontWeight.Bold, color = AppColors.Slate900)
            if (trend != null) {
                Spacer(Modifier.width(6.dp))
                val positive = trend > 0.004
                val negative = trend < -0.004
                val trendColor = when {
                    positive -> AppColors.Emerald600
                    negative -> AppColors.Rose600
                    else -> AppColors.Slate400
                }
                val trendIcon = when {
                    positive -> Icons.Rounded.TrendingUp
                    negative -> Icons.Rounded.TrendingDown
                    else -> Icons.Rounded.TrendingFlat
                }
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(bottom = 4.dp)) {
                    Icon(trendIcon, contentDescription = null, tint = trendColor, modifier = Modifier.size(14.dp))
                    Text(formatSigned(trend, 1), color = trendColor, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
        Spacer(Modifier.height(2.dp))
        Text(legend, color = AppColors.Slate500, fontSize = 11.sp, lineHeight = 15.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun AgendaRow(course: Course) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Column(modifier = Modifier.width(42.dp)) {
            Text(formatIsoTime(course.start), color = AppColors.Slate900, fontSize = 12.5.sp, fontWeight = FontWeight.Bold)
            Text(formatIsoTime(course.end), color = AppColors.Slate400, fontSize = 11.sp)
        }
        val style = getSubjectStyle(course.codeMatiere, course.matiere, course.color.ifBlank { null })
        Box(
            modifier = Modifier
                .width(4.dp)
                .height(38.dp)
                .clip(RoundedCornerShape(50))
                .background(if (course.isAnnule) AppColors.Rose500 else Color(style.colorInt)),
        )
        Spacer(Modifier.width(10.dp))
        Column(modifier = Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = course.matiere,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.sp,
                    color = if (course.isAnnule) AppColors.Rose600 else AppColors.Slate900,
                    textDecoration = if (course.isAnnule) TextDecoration.LineThrough else TextDecoration.None,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f, fill = false),
                )
                if (course.isModifie && !course.isAnnule) {
                    Spacer(Modifier.width(6.dp))
                    PillBadge("Modifié", AppColors.Amber100, AppColors.Amber700)
                }
            }
            val subtitle = if (course.isAnnule) {
                "Cours annulé"
            } else {
                val room = course.salle?.takeIf { it.isNotBlank() }?.let { "Salle $it" } ?: "Salle non précisée"
                if (!course.prof.isNullOrBlank()) "$room · ${course.prof}" else room
            }
            Text(
                text = subtitle,
                color = if (course.isAnnule) AppColors.Rose500 else AppColors.Slate500,
                fontSize = 11.5.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun DashboardHomeworkRow(
    item: HomeworkItem,
    detailFailed: Boolean,
    today: LocalDate,
    onToggle: () -> Unit,
) {
    Row(verticalAlignment = Alignment.Top) {
        Box(
            modifier = Modifier
                .padding(top = 3.dp)
                .size(26.dp)
                .clip(CircleShape)
                .background(if (item.effectue) AppColors.Emerald600 else Color.White)
                .border(2.dp, if (item.effectue) AppColors.Emerald600 else AppColors.Slate300, CircleShape)
                .clickable(onClick = onToggle),
            contentAlignment = Alignment.Center,
        ) {
            if (item.effectue) {
                Icon(Icons.Rounded.Check, contentDescription = null, tint = Color.White, modifier = Modifier.size(15.dp))
            }
        }
        Spacer(Modifier.width(10.dp))
        SubjectBox(item.codeMatiere, item.matiere, size = 36.dp)
        Spacer(Modifier.width(10.dp))
        Column(modifier = Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    item.matiere,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.sp,
                    color = AppColors.Slate900,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f, fill = false),
                )
                if (item.interrogation) {
                    Spacer(Modifier.width(6.dp))
                    PillBadge("Interro", AppColors.Amber50, AppColors.Amber700, dot = true)
                }
            }
            Spacer(Modifier.height(2.dp))
            val preview = when {
                item.contenu != null -> {
                    val text = htmlToPlainText(item.contenu)
                    if (text.length > 90) text.take(90) + "…" else text
                }
                detailFailed -> "Détail du devoir indisponible."
                !item.detailLoaded -> "Chargement du contenu…"
                else -> "Aucun contenu détaillé."
            }
            Text(
                text = preview.ifBlank { "Aucun contenu détaillé." },
                color = AppColors.Slate500,
                fontSize = 11.5.sp,
                lineHeight = 16.sp,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            Spacer(Modifier.height(5.dp))
            val days = ChronoUnit.DAYS.between(today, parseLocalDate(item.date))
            when {
                days < 0 -> PillBadge("En retard", AppColors.Rose100, AppColors.Rose700)
                days == 0L -> PillBadge("Aujourd'hui", AppColors.Amber100, AppColors.Amber700)
                days == 1L -> PillBadge("Demain", AppColors.Brand100, AppColors.Brand700)
                else -> PillBadge(formatDateShort(parseLocalDate(item.date)), AppColors.Slate100, AppColors.Slate600)
            }
        }
    }
}

