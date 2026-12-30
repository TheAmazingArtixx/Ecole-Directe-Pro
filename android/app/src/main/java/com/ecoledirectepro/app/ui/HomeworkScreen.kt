package com.ecoledirectepro.app.ui

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.DoneAll
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.FileDownload
import androidx.compose.material.icons.rounded.Inbox
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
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
import com.ecoledirectepro.app.data.DownloadableFile
import com.ecoledirectepro.app.data.HomeworkItem
import com.ecoledirectepro.app.data.formatDateLongNoYear
import com.ecoledirectepro.app.data.formatDateShort
import com.ecoledirectepro.app.data.formatDateShortYear
import com.ecoledirectepro.app.data.formatFileSize
import com.ecoledirectepro.app.data.formatMonthShort
import com.ecoledirectepro.app.data.parseLocalDate
import com.ecoledirectepro.app.data.relativeDayLabelWithWeekday
import com.ecoledirectepro.app.ui.theme.AppColors
import java.time.LocalDate
import java.time.temporal.ChronoUnit

@Composable
fun HomeworkScreen(viewModel: AppViewModel) {
    val state = viewModel.state
    var tab by remember { mutableStateOf(0) }
    val today = LocalDate.now()

    val homeworkDays = viewModel.homeworkDays()
    val allItems = homeworkDays.values.flatten().sortedWith(compareBy<HomeworkItem> { it.date }.thenBy { it.id })
    val taskItems = allItems.filter { it.hasTask }
    val todoItems = taskItems.filter { !it.effectue }
    val doneItems = taskItems.filter { it.effectue }
    val selectedItems = when (tab) {
        0 -> todoItems
        1 -> doneItems
        else -> allItems
    }
    val grouped = selectedItems.groupBy { it.date }
    val sortedDates = if (tab == 1) grouped.keys.sortedDescending() else grouped.keys.sorted()

    LaunchedEffect(state.refreshTick) {
        val dates = homeworkDays.keys.toList()
        if (dates.isNotEmpty()) viewModel.ensureHomeworkDetails(dates)
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            ScreenHeader(
                overline = "Travail à faire",
                title = "Cahier de textes",
                subtitle = "Tous tes devoirs, classés par jour. Coche-les au fur et à mesure.",
                trailing = if (taskItems.isNotEmpty()) {
                    {
                        AppCard(padding = PaddingValues(horizontal = 12.dp, vertical = 10.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Rounded.DoneAll, contentDescription = null, tint = AppColors.Emerald600, modifier = Modifier.size(20.dp))
                                Spacer(Modifier.width(8.dp))
                                Column {
                                    Text("${doneItems.size} / ${taskItems.size} faits", fontWeight = FontWeight.Bold, fontSize = 13.sp, color = AppColors.Slate900)
                                    Text("devoirs terminés", color = AppColors.Slate500, fontSize = 10.5.sp)
                                }
                            }
                        }
                    }
                } else null,
            )
        }

        item {
            SegmentedTabs(
                tabs = listOf(
                    "À faire" to todoItems.size,
                    "Terminés" to doneItems.size,
                    "Tous" to allItems.size,
                ),
                selectedIndex = tab,
                onSelect = { tab = it },
            )
        }

        if (state.homeworkError != null && allItems.isNotEmpty()) {
            item {
                Column {
                    Text("Certaines données n'ont pas pu être actualisées.", color = AppColors.Slate500, fontSize = 12.5.sp)
                    Spacer(Modifier.height(6.dp))
                    InlineError(message = state.homeworkError, onRetry = { viewModel.loadHomework(true) })
                }
            }
        }

        when {
            allItems.isEmpty() && state.homeworkLoading -> {
                item { LoadingCard(height = 150.dp) }
                item { LoadingCard(height = 150.dp) }
            }
            allItems.isEmpty() && state.homeworkError != null -> {
                item {
                    AppCard {
                        EmptyState(
                            icon = Icons.Rounded.Inbox,
                            title = "Impossible de charger tes devoirs",
                            text = state.homeworkError,
                            actionLabel = "Réessayer",
                            onAction = { viewModel.loadHomework(true) },
                            tint = AppColors.Rose600,
                            iconBackground = AppColors.Rose50,
                        )
                    }
                }
            }
            selectedItems.isEmpty() -> {
                item {
                    AppCard {
                        when (tab) {
                            0 -> EmptyState(
                                icon = Icons.Rounded.DoneAll,
                                title = "Tout est à jour !",
                                text = "Aucun devoir en attente pour le moment. Prends une longueur d'avance en relisant tes notes.",
                                tint = AppColors.Emerald600,
                                iconBackground = AppColors.Emerald50,
                            )
                            1 -> EmptyState(
                                icon = Icons.Rounded.Inbox,
                                title = "Aucun devoir terminé pour l'instant",
                                text = "Coche un devoir dans l'onglet « À faire » pour le retrouver ici.",
                                actionLabel = "Voir les devoirs à faire",
                                onAction = { tab = 0 },
                            )
                            else -> EmptyState(
                                icon = Icons.Rounded.Inbox,
                                title = "Aucun devoir pour le moment",
                                text = "Les devoirs donnés par tes professeurs apparaîtront ici automatiquement.",
                            )
                        }
                    }
                }
            }
            else -> {
                sortedDates.forEach { date ->
                    val dayItems = grouped[date] ?: emptyList()
                    item(key = "header-$date") {
                        HomeworkDayHeader(date = date, count = dayItems.size, today = today)
                    }
                    items(dayItems, key = { "${it.date}-${it.id}" }) { item ->
                        HomeworkCard(
                            item = item,
                            detailLoaded = item.detailLoaded || state.homeworkDetailLoaded.contains(item.date),
                            detailFailed = state.homeworkDetailFailed.contains(item.date),
                            onToggle = { viewModel.toggleHomework(item) },
                            onDownload = { file -> viewModel.downloadFile(file) },
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun HomeworkDayHeader(date: String, count: Int, today: LocalDate) {
    val parsed = parseLocalDate(date)
    val diff = ChronoUnit.DAYS.between(today, parsed)
    val label = relativeDayLabelWithWeekday(date, today)
    val subtitle = if (diff in -1..1) formatDateLongNoYear(parsed) else "$count devoir${if (count > 1) "s" else ""} · ${formatDateShortYear(parsed)}"
    val isToday = diff == 0L
    Row(
        modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .size(44.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(if (isToday) AppColors.Brand600 else AppColors.Brand50)
                .border(1.dp, if (isToday) AppColors.Brand600 else AppColors.Brand100, RoundedCornerShape(14.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    parsed.dayOfMonth.toString(),
                    color = if (isToday) Color.White else AppColors.Brand700,
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp,
                    lineHeight = 17.sp,
                )
                Text(
                    formatMonthShort(parsed),
                    color = if (isToday) Color.White.copy(alpha = 0.85f) else AppColors.Brand600,
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Bold,
                )
            }
        }
        Spacer(Modifier.width(10.dp))
        Column {
            Text(label, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = AppColors.Slate900)
            Text(subtitle, color = AppColors.Slate500, fontSize = 11.5.sp)
        }
    }
}

@Composable
private fun HomeworkCard(
    item: HomeworkItem,
    detailLoaded: Boolean,
    detailFailed: Boolean,
    onToggle: () -> Unit,
    onDownload: (DownloadableFile) -> Unit,
) {
    var showSession by remember(item.id) { mutableStateOf(false) }

    AppCard(padding = PaddingValues(15.dp)) {
        Row(verticalAlignment = Alignment.Top) {
            if (item.hasTask) {
                Box(
                    modifier = Modifier
                        .padding(top = 4.dp)
                        .size(28.dp)
                        .clip(CircleShape)
                        .background(if (item.effectue) AppColors.Emerald600 else Color.White)
                        .border(2.dp, if (item.effectue) AppColors.Emerald600 else AppColors.Slate300, CircleShape)
                        .clickable(onClick = onToggle),
                    contentAlignment = Alignment.Center,
                ) {
                    if (item.effectue) {
                        Icon(Icons.Rounded.Check, contentDescription = "Devoir fait", tint = Color.White, modifier = Modifier.size(16.dp))
                    }
                }
            } else {
                Box(
                    modifier = Modifier
                        .padding(top = 4.dp)
                        .size(28.dp)
                        .clip(CircleShape)
                        .background(AppColors.Slate100),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(Icons.Rounded.Description, contentDescription = null, tint = AppColors.Slate400, modifier = Modifier.size(15.dp))
                }
            }
            Spacer(Modifier.width(10.dp))
            SubjectBox(item.codeMatiere, item.matiere, size = 38.dp)
            Spacer(Modifier.width(10.dp))
            Column(modifier = Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = item.matiere,
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        color = if (item.effectue) AppColors.Slate400 else AppColors.Slate900,
                        textDecoration = if (item.effectue) TextDecoration.LineThrough else TextDecoration.None,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false),
                    )
                }
                val subParts = buildList {
                    if (!item.nomProf.isNullOrBlank()) add(item.nomProf)
                    if (!item.donneLe.isNullOrBlank()) add("donné le ${formatDateShort(parseLocalDate(item.donneLe))}")
                }
                if (subParts.isNotEmpty()) {
                    Spacer(Modifier.height(2.dp))
                    Text(subParts.joinToString(" · "), color = AppColors.Slate500, fontSize = 11.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    if (!item.hasTask) PillBadge("Séance", AppColors.Slate100, AppColors.Slate600)
                    if (item.interrogation) PillBadge("Interrogation", AppColors.Amber50, AppColors.Amber700, dot = true)
                    if (item.rendreEnLigne) PillBadge("À rendre en ligne", AppColors.Violet50, AppColors.Violet700)
                    if (item.effectue) PillBadge("Fait", AppColors.Emerald50, AppColors.Emerald700)
                }
            }
        }

        Spacer(Modifier.height(12.dp))
        when {
            !detailLoaded && !detailFailed -> {
                LoadingLine(modifier = Modifier.fillMaxWidth(0.9f), height = 12.dp)
                Spacer(Modifier.height(6.dp))
                LoadingLine(modifier = Modifier.fillMaxWidth(0.65f), height = 12.dp)
            }
            detailFailed && !detailLoaded -> {
                Text(
                    text = "Le détail de ce devoir n'a pas pu être chargé. Le devoir reste visible et peut être coché.",
                    color = AppColors.Slate500,
                    fontSize = 12.5.sp,
                    lineHeight = 18.sp,
                )
            }
            else -> {
                if (item.contenu != null) {
                    EdHtml(html = item.contenu, textColor = AppColors.Slate700, fontSize = 13.5.sp)
                } else {
                    Text(
                        text = if (item.hasTask) "Aucun contenu détaillé pour ce devoir." else "Aucun contenu de séance partagé.",
                        color = AppColors.Slate500,
                        fontSize = 12.5.sp,
                    )
                }
            }
        }

        if (item.contenuDeSeance != null) {
            Spacer(Modifier.height(10.dp))
            Row(
                modifier = Modifier
                    .clip(RoundedCornerShape(50))
                    .background(AppColors.Slate50)
                    .border(1.dp, AppColors.Slate200, RoundedCornerShape(50))
                    .clickable { showSession = !showSession }
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("Contenu de la séance", color = AppColors.Slate700, fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.width(4.dp))
                Icon(
                    if (showSession) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                    contentDescription = null,
                    tint = AppColors.Slate500,
                    modifier = Modifier.size(17.dp),
                )
            }
            if (showSession) {
                Spacer(Modifier.height(8.dp))
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(AppColors.Slate50)
                        .border(1.dp, AppColors.Slate100, RoundedCornerShape(16.dp))
                        .padding(12.dp),
                ) {
                    EdHtml(html = item.contenuDeSeance, textColor = AppColors.Slate600, fontSize = 13.sp)
                }
            }
        }

        if (item.documents.isNotEmpty()) {
            Spacer(Modifier.height(12.dp))
            Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                item.documents.forEach { doc ->
                    Surface(
                        onClick = { onDownload(DownloadableFile(doc.id, doc.libelle, doc.type, doc.idDevoir ?: item.id)) },
                        shape = RoundedCornerShape(14.dp),
                        color = Color.White,
                        border = BorderStroke(1.dp, AppColors.Slate200),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 9.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Box(
                                modifier = Modifier.size(30.dp).clip(RoundedCornerShape(9.dp)).background(AppColors.Brand50),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(Icons.Rounded.Description, contentDescription = null, tint = AppColors.Brand600, modifier = Modifier.size(16.dp))
                            }
                            Spacer(Modifier.width(9.dp))
                            Text(
                                text = doc.libelle,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = AppColors.Slate700,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f),
                            )
                            val size = formatFileSize(doc.taille)
                            if (size.isNotBlank()) {
                                Spacer(Modifier.width(6.dp))
                                Text(size, color = AppColors.Slate400, fontSize = 10.5.sp)
                            }
                            Spacer(Modifier.width(6.dp))
                            Icon(Icons.Rounded.Download, contentDescription = "Télécharger", tint = AppColors.Brand600, modifier = Modifier.size(18.dp))
                        }
                    }
                }
            }
        }

    }
}

