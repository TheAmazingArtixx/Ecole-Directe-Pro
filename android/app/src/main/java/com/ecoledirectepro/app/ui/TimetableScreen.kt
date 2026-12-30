package com.ecoledirectepro.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowForward
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.ChevronLeft
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Place
import androidx.compose.material.icons.rounded.Schedule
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ecoledirectepro.app.AppViewModel
import com.ecoledirectepro.app.data.Course
import com.ecoledirectepro.app.data.HomeworkItem
import com.ecoledirectepro.app.data.formatClock
import com.ecoledirectepro.app.data.formatDayLong
import com.ecoledirectepro.app.data.formatIsoTime
import com.ecoledirectepro.app.data.formatMonthShort
import com.ecoledirectepro.app.data.formatTimeRange
import com.ecoledirectepro.app.data.formatWeekRange
import com.ecoledirectepro.app.data.getSubjectStyle
import com.ecoledirectepro.app.data.getWeekRange
import com.ecoledirectepro.app.data.parseLocalDate
import com.ecoledirectepro.app.data.parseLocalDateTime
import com.ecoledirectepro.app.data.relativeDayLabelWithWeekday
import com.ecoledirectepro.app.data.toISODate
import com.ecoledirectepro.app.ui.theme.AppColors
import java.time.LocalDate
import java.time.LocalDateTime

@Composable
fun TimetableScreen(
    viewModel: AppViewModel,
    onOpenHomework: () -> Unit,
) {
    val state = viewModel.state
    var dayView by remember { mutableStateOf(false) }
    var anchor by remember { mutableStateOf(LocalDate.now()) }
    var selectedCourse by remember { mutableStateOf<Course?>(null) }
    val today = LocalDate.now()
    val homeworkDays = viewModel.homeworkDays()

    val weekRange = getWeekRange(anchor)
    val start = if (dayView) toISODate(anchor) else weekRange.start
    val end = if (dayView) toISODate(anchor) else weekRange.end
    val key = "${start}_$end"
    val courses = state.timetableCache[key]
    val loading = state.timetableLoading.contains(key)
    val error = state.timetableErrors[key]
    val containsToday = if (dayView) {
        anchor == today
    } else {
        !today.isBefore(parseLocalDate(start)) && !today.isAfter(parseLocalDate(end))
    }

    LaunchedEffect(state.refreshTick, key) {
        viewModel.loadTimetable(start, end)
    }

    LaunchedEffect(selectedCourse?.start?.take(10)) {
        val date = selectedCourse?.start?.take(10)
        if (date != null) viewModel.ensureHomeworkDetails(listOf(date))
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            ScreenHeader(
                overline = "Planning",
                title = "Emploi du temps",
                subtitle = "Ta semaine en un coup d'œil, jour par jour.",
            )
        }

        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TabPill(text = "Semaine", selected = !dayView, onClick = { dayView = false })
                TabPill(text = "Jour", selected = dayView, onClick = { dayView = true })
            }
        }

        item {
            AppCard(padding = PaddingValues(12.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    IconButton(onClick = {
                        anchor = if (dayView) anchor.minusDays(1) else anchor.minusDays(7)
                    }) {
                        Icon(Icons.Rounded.ChevronLeft, contentDescription = if (dayView) "Jour précédent" else "Semaine précédente", tint = AppColors.Slate600)
                    }
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (dayView) "${formatDayLong(anchor)} ${anchor.year}" else formatWeekRange(start, end),
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp,
                            color = AppColors.Slate900,
                        )
                        Text(
                            text = if (dayView) "Vue du jour" else "Vue de la semaine",
                            color = AppColors.Slate400,
                            fontSize = 11.sp,
                        )
                    }
                    IconButton(onClick = {
                        anchor = if (dayView) anchor.plusDays(1) else anchor.plusDays(7)
                    }) {
                        Icon(Icons.Rounded.ChevronRight, contentDescription = if (dayView) "Jour suivant" else "Semaine suivante", tint = AppColors.Slate600)
                    }
                }

                Spacer(Modifier.height(4.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    TabPill(
                        text = "Aujourd'hui",
                        selected = containsToday,
                        onClick = { anchor = LocalDate.now() },
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(9.dp), verticalAlignment = Alignment.CenterVertically) {
                        LegendDot("Annulé", AppColors.Rose500)
                        LegendDot("Modifié", AppColors.Amber600)
                        LegendDot("Devoir à faire", AppColors.Brand600)
                    }
                }
            }
        }

        when {
            courses == null && loading -> {
                item { LoadingCard(height = 180.dp) }
                item { LoadingCard(height = 180.dp) }
            }
            courses == null && error != null -> {
                item {
                    AppCard {
                        EmptyState(
                            icon = Icons.Rounded.CalendarMonth,
                            title = "Impossible de charger l'emploi du temps",
                            text = error,
                            actionLabel = "Réessayer",
                            onAction = { viewModel.loadTimetable(start, end, true) },
                            tint = AppColors.Rose600,
                            iconBackground = AppColors.Rose50,
                        )
                    }
                }
            }
            courses != null && courses.isEmpty() -> {
                item {
                    AppCard {
                        EmptyState(
                            icon = Icons.Rounded.CalendarMonth,
                            title = if (dayView) "Pas de cours ce jour" else "Aucun cours cette semaine",
                            text = if (dayView) {
                                "Profite de ce temps libre ou prends de l'avance sur tes devoirs."
                            } else {
                                "Rien n'est programmé pour cette semaine. Tes prochains cours apparaîtront ici dès qu'ils seront publiés."
                            },
                            actionLabel = if (!containsToday) "Revenir à aujourd'hui" else null,
                            onAction = if (!containsToday) ({ anchor = LocalDate.now() }) else null,
                        )
                    }
                }
            }
            courses != null -> {
                if (error != null) {
                    item { InlineError(message = error, onRetry = { viewModel.loadTimetable(start, end, true) }) }
                }

                if (dayView) {
                    val dayIso = toISODate(anchor)
                    val dayCourses = courses.filter { it.start.take(10) == dayIso }.sortedBy { it.start }
                    if (dayCourses.isEmpty()) {
                        item {
                            AppCard {
                                Text("Pas de cours ce jour.", color = AppColors.Slate500, fontSize = 13.sp, modifier = Modifier.padding(vertical = 10.dp))
                            }
                        }
                    } else {
                        items(dayCourses.size, key = { dayCourses[it].id }) { index ->
                            val course = dayCourses[index]
                            TimetableCourseCard(
                                course = course,
                                hasUndoneHomework = hasUndoneHomework(course, homeworkDays),
                                onClick = { selectedCourse = course },
                            )
                        }
                    }
                } else {
                    val visibleDays = weekRange.days.filter { day ->
                        day.dayOfWeek.value <= 5 || courses.any { it.start.take(10) == toISODate(day) }
                    }
                    visibleDays.forEach { day ->
                        val iso = toISODate(day)
                        val dayCourses = courses.filter { it.start.take(10) == iso }.sortedBy { it.start }
                        item(key = "day-$iso") {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(42.dp)
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(if (day == today) AppColors.Brand600 else AppColors.Brand50)
                                        .border(1.dp, if (day == today) AppColors.Brand600 else AppColors.Brand100, RoundedCornerShape(14.dp)),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                        Text(
                                            day.dayOfMonth.toString(),
                                            color = if (day == today) Color.White else AppColors.Brand700,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 15.sp,
                                            lineHeight = 16.sp,
                                        )
                                        Text(
                                            formatMonthShort(day),
                                            color = if (day == today) Color.White.copy(alpha = 0.85f) else AppColors.Brand600,
                                            fontSize = 8.5.sp,
                                            fontWeight = FontWeight.Bold,
                                        )
                                    }
                                }
                                Spacer(Modifier.width(10.dp))
                                Column {
                                    Text(
                                        text = if (day == today) "Aujourd'hui" else formatDayLong(day),
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 14.5.sp,
                                        color = AppColors.Slate900,
                                    )
                                    Text(
                                        text = "${formatDayLong(day)} ${day.dayOfMonth} ${formatMonthShort(day)}",
                                        color = AppColors.Slate500,
                                        fontSize = 11.5.sp,
                                    )
                                }
                            }
                        }
                        if (dayCourses.isEmpty()) {
                            item(key = "empty-$iso") {
                                AppCard(padding = PaddingValues(13.dp)) {
                                    Text("Pas de cours ce jour.", color = AppColors.Slate500, fontSize = 12.5.sp)
                                }
                            }
                        } else {
                            for (course in dayCourses) {
                                item(key = "course-${course.id}-${course.start}") {
                                    TimetableCourseCard(
                                        course = course,
                                        hasUndoneHomework = hasUndoneHomework(course, homeworkDays),
                                        onClick = { selectedCourse = course },
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    val course = selectedCourse
    if (course != null) {
        CourseDetailModal(
            course = course,
            viewModel = viewModel,
            onDismiss = { selectedCourse = null },
            onOpenHomework = {
                selectedCourse = null
                onOpenHomework()
            },
        )
    }
}

private fun hasUndoneHomework(course: Course, homeworkDays: Map<String, List<HomeworkItem>>): Boolean {
    if (course.isAnnule) return false
    val date = course.start.take(10)
    val items = homeworkDays[date] ?: return false
    return items.any { it.codeMatiere == course.codeMatiere && it.hasTask && !it.effectue }
}

@Composable
private fun LegendDot(label: String, color: Color) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(modifier = Modifier.size(6.dp).clip(CircleShape).background(color))
        Spacer(Modifier.width(4.dp))
        Text(label, color = AppColors.Slate500, fontSize = 10.sp, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun TimetableCourseCard(
    course: Course,
    hasUndoneHomework: Boolean,
    onClick: () -> Unit,
) {
    val style = getSubjectStyle(course.codeMatiere, course.matiere, course.color.ifBlank { null })
    val isCancelled = course.isAnnule
    val accent = if (isCancelled) AppColors.Rose600 else Color(style.colorInt)

    AppCard(
        padding = PaddingValues(13.dp),
        onClick = onClick,
        background = if (isCancelled) AppColors.Rose50 else Color.White,
        borderColor = if (isCancelled) AppColors.Rose300 else AppColors.Slate200,
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(modifier = Modifier.width(46.dp), horizontalAlignment = Alignment.Start) {
                Text(formatIsoTime(course.start), color = AppColors.Slate900, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                Text("→ ${formatIsoTime(course.end)}", color = AppColors.Slate400, fontSize = 11.sp, fontWeight = FontWeight.Medium)
            }
            Spacer(Modifier.width(8.dp))
            Box(
                modifier = Modifier
                    .width(4.dp)
                    .height(56.dp)
                    .clip(RoundedCornerShape(50))
                    .background(if (isCancelled) AppColors.Rose500 else Color(style.colorInt)),
            )
            Spacer(Modifier.width(11.dp))
            Column(modifier = Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = course.matiere,
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        color = if (isCancelled) AppColors.Rose600 else AppColors.Slate900,
                        textDecoration = if (isCancelled) TextDecoration.LineThrough else TextDecoration.None,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false),
                    )
                    if (isCancelled) {
                        Spacer(Modifier.width(6.dp))
                        PillBadge("Annulé", AppColors.Rose100, AppColors.Rose700)
                    } else if (course.isModifie) {
                        Spacer(Modifier.width(6.dp))
                        PillBadge("Modifié", AppColors.Amber50, AppColors.Amber700)
                    }
                    if (hasUndoneHomework) {
                        Spacer(Modifier.width(6.dp))
                        PillBadge("Devoir à faire", AppColors.Brand50, AppColors.Brand700, dot = true)
                    }
                }
                Spacer(Modifier.height(5.dp))
                val room = course.salle?.takeIf { it.isNotBlank() }?.let { "Salle $it" }
                if (room != null) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Rounded.Place, contentDescription = null, tint = accent, modifier = Modifier.size(13.dp))
                        Spacer(Modifier.width(4.dp))
                        Text(room, color = if (isCancelled) AppColors.Rose500 else AppColors.Slate600, fontSize = 11.5.sp, fontWeight = FontWeight.Medium)
                    }
                }
                if (!course.prof.isNullOrBlank()) {
                    Spacer(Modifier.height(2.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Rounded.Groups, contentDescription = null, tint = AppColors.Slate400, modifier = Modifier.size(13.dp))
                        Spacer(Modifier.width(4.dp))
                        Text(course.prof, color = AppColors.Slate500, fontSize = 11.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
                if (!course.groupe.isNullOrBlank()) {
                    Spacer(Modifier.height(4.dp))
                    PillBadge(course.groupe, Color(style.softColorInt), Color(style.colorInt))
                }
            }
        }
    }
}

@Composable
private fun CourseDetailModal(
    course: Course,
    viewModel: AppViewModel,
    onDismiss: () -> Unit,
    onOpenHomework: () -> Unit,
) {
    val state = viewModel.state
    val style = getSubjectStyle(course.codeMatiere, course.matiere, course.color.ifBlank { null })
    val date = course.start.take(10)
    val isCancelled = course.isAnnule
    val homeworkDays = viewModel.homeworkDays()
    val linkedHomework = (homeworkDays[date] ?: emptyList()).filter { it.codeMatiere == course.codeMatiere }
    val detailLoaded = state.homeworkDetailLoaded.contains(date)
    val detailFailed = state.homeworkDetailFailed.contains(date)

    AppModal(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(18.dp),
        ) {
            // En-tête teinté matière
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(22.dp))
                    .background(Color(style.softColorInt))
                    .border(1.dp, Color(style.borderColorInt), RoundedCornerShape(22.dp))
                    .padding(15.dp),
            ) {
                Column {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        SubjectBox(course.codeMatiere, course.matiere, size = 42.dp, fallbackColor = course.color.ifBlank { null })
                        Spacer(Modifier.width(11.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "${relativeDayLabelWithWeekday(date)} · ${formatTimeRange(course.start, course.end)}",
                                color = Color(style.colorInt),
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.Bold,
                            )
                            Spacer(Modifier.height(2.dp))
                            Text(
                                text = course.matiere,
                                fontSize = 19.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (isCancelled) AppColors.Rose600 else AppColors.Slate900,
                                textDecoration = if (isCancelled) TextDecoration.LineThrough else TextDecoration.None,
                            )
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    val room = course.salle?.takeIf { it.isNotBlank() }?.let { "Salle $it" }
                    val info = listOfNotNull(room, course.prof?.takeIf { it.isNotBlank() }, course.groupe?.takeIf { it.isNotBlank() }).joinToString(" · ")
                    if (info.isNotBlank()) {
                        Text(info, color = AppColors.Slate600, fontSize = 12.5.sp, fontWeight = FontWeight.Medium)
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        if (isCancelled) PillBadge("Annulé", AppColors.Rose100, AppColors.Rose700)
                        if (course.isModifie && !isCancelled) PillBadge("Modifié", AppColors.Amber100, AppColors.Amber700)
                        if (course.typeCours.isNotBlank() && !course.typeCours.equals("COURS", ignoreCase = true)) {
                            PillBadge(course.typeCours, Color(style.softColorInt), Color(style.colorInt))
                        }
                    }
                }
            }

            if (isCancelled) {
                Spacer(Modifier.height(12.dp))
                Text(
                    "Ce cours est annulé. Aucun travail n'est attendu pour cette séance.",
                    color = AppColors.Rose700,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Medium,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(AppColors.Rose50)
                        .padding(12.dp),
                )
            } else if (course.isModifie) {
                Spacer(Modifier.height(12.dp))
                Text(
                    "Ce cours a été modifié : vérifie la salle et l'horaire avant de t'y rendre.",
                    color = AppColors.Amber700,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Medium,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(AppColors.Amber50)
                        .padding(12.dp),
                )
            }

            Spacer(Modifier.height(16.dp))
            Text("CONTENU DE LA SÉANCE", color = AppColors.Slate400, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.2.sp)
            Spacer(Modifier.height(6.dp))
            when {
                !detailLoaded && !detailFailed -> {
                    LoadingLine(modifier = Modifier.fillMaxWidth(0.9f), height = 12.dp)
                    Spacer(Modifier.height(6.dp))
                    LoadingLine(modifier = Modifier.fillMaxWidth(0.6f), height = 12.dp)
                }
                detailFailed && !detailLoaded -> {
                    Text("Le contenu de la séance n'a pas pu être chargé.", color = AppColors.Slate500, fontSize = 12.5.sp)
                }
                else -> {
                    val sessionItems = linkedHomework.filter { it.contenuDeSeance != null }
                    val sessionHtml = sessionItems.firstOrNull()?.contenuDeSeance
                    if (sessionHtml != null) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(16.dp))
                                .background(AppColors.Slate50)
                                .border(1.dp, AppColors.Slate100, RoundedCornerShape(16.dp))
                                .padding(12.dp),
                        ) {
                            EdHtml(sessionHtml, textColor = AppColors.Slate600, fontSize = 13.sp)
                        }
                    } else {
                        Text("Aucun contenu de séance partagé pour ce cours.", color = AppColors.Slate500, fontSize = 12.5.sp)
                    }
                }
            }

            Spacer(Modifier.height(16.dp))
            Text("TRAVAIL À FAIRE", color = AppColors.Slate400, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.2.sp)
            Spacer(Modifier.height(6.dp))
            when {
                !detailLoaded && !detailFailed -> {
                    LoadingLine(modifier = Modifier.fillMaxWidth(0.8f), height = 12.dp)
                }
                detailFailed && !detailLoaded -> {
                    Text("Le travail à faire n'a pas pu être chargé.", color = AppColors.Slate500, fontSize = 12.5.sp)
                }
                linkedHomework.isEmpty() -> {
                    Text("Aucun travail à faire n'a été donné pour ce cours.", color = AppColors.Slate500, fontSize = 12.5.sp)
                }
                else -> {
                    linkedHomework.forEach { item ->
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = 8.dp)
                                .clip(RoundedCornerShape(16.dp))
                                .background(AppColors.Slate50)
                                .border(1.dp, AppColors.Slate100, RoundedCornerShape(16.dp))
                                .padding(12.dp),
                        ) {
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                if (item.hasTask) {
                                    PillBadge(
                                        if (item.effectue) "Fait" else "À faire",
                                        if (item.effectue) AppColors.Emerald50 else AppColors.Amber50,
                                        if (item.effectue) AppColors.Emerald700 else AppColors.Amber700,
                                    )
                                } else {
                                    PillBadge("Séance", AppColors.Slate100, AppColors.Slate600)
                                }
                                if (item.interrogation) PillBadge("Interrogation", AppColors.Amber50, AppColors.Amber700, dot = true)
                                if (item.rendreEnLigne) PillBadge("À rendre en ligne", AppColors.Violet50, AppColors.Violet700)
                            }
                            Spacer(Modifier.height(7.dp))
                            if (item.contenu != null) {
                                EdHtml(item.contenu, textColor = AppColors.Slate700, fontSize = 13.sp)
                            } else {
                                Text("Ce devoir n'a pas de contenu détaillé.", color = AppColors.Slate500, fontSize = 12.5.sp)
                            }
                        }
                    }
                }
            }

            Spacer(Modifier.height(16.dp))
            PrimaryButton(
                text = "Ouvrir le cahier de textes",
                onClick = onOpenHomework,
                modifier = Modifier.fillMaxWidth(),
                icon = Icons.Rounded.ArrowForward,
            )
            Spacer(Modifier.height(8.dp))
            SecondaryButton(
                text = "Fermer",
                onClick = onDismiss,
                modifier = Modifier.fillMaxWidth(),
                icon = Icons.Rounded.Description,
            )
        }
    }
}

