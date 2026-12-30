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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccessTime
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.DateRange
import androidx.compose.material.icons.rounded.EmojiEvents
import androidx.compose.material.icons.rounded.EventBusy
import androidx.compose.material.icons.rounded.Gavel
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ecoledirectepro.app.AppViewModel
import com.ecoledirectepro.app.data.SchoolLifeItem
import com.ecoledirectepro.app.data.formatDateShortYear
import com.ecoledirectepro.app.data.parseLocalDate
import com.ecoledirectepro.app.ui.theme.AppColors

@Composable
fun SchoolLifeScreen(viewModel: AppViewModel) {
    val state = viewModel.state
    var tab by remember { mutableStateOf(0) }
    val data = state.schoolLife

    val absences = data?.absences ?: emptyList()
    val retards = data?.retards ?: emptyList()
    val sanctions = data?.sanctions ?: emptyList()
    val encouragements = data?.encouragements ?: emptyList()
    val autres = data?.autres ?: emptyList()

    val presenceItems = (absences + retards).sortedByDescending { it.date }
    val behaviourItems = (sanctions + encouragements + autres).sortedByDescending { it.date }
    val selectedItems = if (tab == 0) presenceItems else behaviourItems

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            ScreenHeader(
                overline = "Suivi éducatif",
                title = "Vie scolaire",
                subtitle = "Absences, retards, sanctions et encouragements : tout le suivi de ta scolarité.",
            )
        }

        if (data?.justificationEnLigne == true) {
            item {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    PillBadge(
                        text = "Justification en ligne disponible",
                        background = AppColors.Emerald50,
                        foreground = AppColors.Emerald700,
                        icon = Icons.Rounded.CheckCircle,
                    )
                }
            }
        }

        when {
            data == null && state.schoolLifeLoading -> {
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        LoadingCard(modifier = Modifier.weight(1f), height = 118.dp)
                        LoadingCard(modifier = Modifier.weight(1f), height = 118.dp)
                    }
                }
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        LoadingCard(modifier = Modifier.weight(1f), height = 118.dp)
                        LoadingCard(modifier = Modifier.weight(1f), height = 118.dp)
                    }
                }
                item { LoadingCard(height = 46.dp) }
                item { LoadingCard(height = 130.dp) }
                item { LoadingCard(height = 130.dp) }
            }
            data == null && state.schoolLifeError != null -> {
                item {
                    AppCard {
                        EmptyState(
                            icon = Icons.Rounded.ErrorOutline,
                            title = "Impossible de charger la vie scolaire",
                            text = state.schoolLifeError,
                            actionLabel = "Réessayer",
                            onAction = { viewModel.loadSchoolLife(true) },
                            tint = AppColors.Amber600,
                            iconBackground = AppColors.Amber50,
                        )
                    }
                }
            }
            data != null && data.isEmpty() -> {
                item {
                    AppCard {
                        EmptyState(
                            icon = Icons.Rounded.CheckCircle,
                            title = "Aucune donnée de vie scolaire",
                            text = "Les absences, retards et sanctions apparaîtront ici dès qu'ils seront enregistrés.",
                            actionLabel = "Actualiser",
                            onAction = { viewModel.loadSchoolLife(true) },
                            tint = AppColors.Emerald600,
                            iconBackground = AppColors.Emerald50,
                        )
                    }
                }
            }
            data != null -> {
                if (state.schoolLifeError != null) {
                    item {
                        InlineError(message = state.schoolLifeError, onRetry = { viewModel.loadSchoolLife(true) })
                    }
                }

                item {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            LifeTile(
                                modifier = Modifier.weight(1f),
                                label = "Absences",
                                value = absences.size,
                                legend = "journées ou demi-journées",
                                icon = Icons.Rounded.EventBusy,
                                tint = AppColors.Rose600,
                                bg = AppColors.Rose50,
                                active = tab == 0,
                                onClick = { tab = 0 },
                            )
                            LifeTile(
                                modifier = Modifier.weight(1f),
                                label = "Retards",
                                value = retards.size,
                                legend = "arrivées après l'heure",
                                icon = Icons.Rounded.Schedule,
                                tint = AppColors.Amber600,
                                bg = AppColors.Amber50,
                                active = tab == 0,
                                onClick = { tab = 0 },
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            LifeTile(
                                modifier = Modifier.weight(1f),
                                label = "Sanctions",
                                value = sanctions.size,
                                legend = "punitions et mesures",
                                icon = Icons.Rounded.Gavel,
                                tint = AppColors.Violet600,
                                bg = AppColors.Violet50,
                                active = tab == 1,
                                onClick = { tab = 1 },
                            )
                            LifeTile(
                                modifier = Modifier.weight(1f),
                                label = "Encouragements",
                                value = encouragements.size,
                                legend = "encouragements et félicitations",
                                icon = Icons.Rounded.EmojiEvents,
                                tint = AppColors.Emerald600,
                                bg = AppColors.Emerald50,
                                active = tab == 1,
                                onClick = { tab = 1 },
                            )
                        }
                    }
                }

                item {
                    SegmentedTabs(
                        tabs = listOf(
                            "Absences & retards" to presenceItems.size,
                            "Sanctions & encouragements" to behaviourItems.size,
                        ),
                        selectedIndex = tab,
                        onSelect = { tab = it },
                    )
                }

                if (selectedItems.isEmpty()) {
                    item {
                        AppCard {
                            if (tab == 0) {
                                EmptyState(
                                    icon = Icons.Rounded.CheckCircle,
                                    title = "Rien à signaler",
                                    text = "Aucune absence ni retard n'a été enregistré pour le moment.",
                                    tint = AppColors.Emerald600,
                                    iconBackground = AppColors.Emerald50,
                                )
                            } else {
                                EmptyState(
                                    icon = Icons.Rounded.EmojiEvents,
                                    title = "Aucun élément disciplinaire",
                                    text = "Aucune sanction ni encouragement n'a été enregistré pour le moment.",
                                    tint = AppColors.Emerald600,
                                    iconBackground = AppColors.Emerald50,
                                )
                            }
                        }
                    }
                } else {
                    items(selectedItems, key = { "${it.kind}-${it.id}" }) { item ->
                        if (tab == 0) PresenceCard(item) else BehaviourCard(item)
                    }
                }
            }
        }
    }
}

@Composable
private fun LifeTile(
    label: String,
    value: Int,
    legend: String,
    icon: ImageVector,
    tint: Color,
    bg: Color,
    active: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    AppCard(
        modifier = modifier,
        padding = PaddingValues(13.dp),
        onClick = onClick,
        borderColor = if (active) AppColors.Brand400 else AppColors.Slate200,
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.Top,
        ) {
            Box(
                modifier = Modifier.size(34.dp).clip(RoundedCornerShape(11.dp)).background(bg),
                contentAlignment = Alignment.Center,
            ) {
                Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(18.dp))
            }
            if (active) {
                Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(AppColors.Brand600))
            }
        }
        Spacer(Modifier.height(9.dp))
        Text(value.toString(), fontSize = 26.sp, fontWeight = FontWeight.Bold, color = AppColors.Slate900)
        Spacer(Modifier.height(1.dp))
        Text(label, fontSize = 12.5.sp, fontWeight = FontWeight.Bold, color = AppColors.Slate800)
        Text(legend, fontSize = 10.5.sp, color = AppColors.Slate500, lineHeight = 14.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
    }
}

private fun kindLabel(kind: String): String = when (kind) {
    "absence" -> "Absence"
    "retard" -> "Retard"
    "sanction" -> "Sanction"
    "encouragement" -> "Encouragement"
    "incident" -> "Incident"
    else -> "Vie scolaire"
}

@Composable
private fun PresenceCard(item: SchoolLifeItem) {
    val isAbsence = item.kind == "absence"
    val icon = if (isAbsence) Icons.Rounded.EventBusy else Icons.Rounded.Schedule
    val iconTint = if (isAbsence) AppColors.Rose600 else AppColors.Amber600
    val iconBg = if (isAbsence) AppColors.Rose50 else AppColors.Amber50

    val waiting = item.typeJustification?.contains("attente", ignoreCase = true) ?: false
    val badgeText: String
    val badgeBg: Color
    val badgeFg: Color
    when {
        waiting -> {
            badgeText = "En attente"
            badgeBg = AppColors.Amber50
            badgeFg = AppColors.Amber700
        }
        item.justifie -> {
            badgeText = if (isAbsence) "Justifiée" else "Justifié"
            badgeBg = AppColors.Emerald50
            badgeFg = AppColors.Emerald700
        }
        else -> {
            badgeText = if (isAbsence) "Non justifiée" else "Non justifié"
            badgeBg = AppColors.Rose50
            badgeFg = AppColors.Rose700
        }
    }

    AppCard(padding = PaddingValues(15.dp)) {
        Row(verticalAlignment = Alignment.Top) {
            Box(
                modifier = Modifier.size(40.dp).clip(RoundedCornerShape(13.dp)).background(iconBg),
                contentAlignment = Alignment.Center,
            ) {
                Icon(icon, contentDescription = null, tint = iconTint, modifier = Modifier.size(20.dp))
            }
            Spacer(Modifier.width(11.dp))
            Column(modifier = Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = item.libelle.ifBlank { kindLabel(item.kind) },
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        color = AppColors.Slate900,
                        modifier = Modifier.weight(1f, fill = false),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Spacer(Modifier.width(6.dp))
                    PillBadge(badgeText, badgeBg, badgeFg, dot = true)
                }
                Spacer(Modifier.height(2.dp))
                val sub = kindLabel(item.kind) + (item.par?.takeIf { it.isNotBlank() }?.let { " · par $it" } ?: "")
                Text(sub, color = AppColors.Slate500, fontSize = 11.5.sp)
                Spacer(Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Rounded.DateRange, contentDescription = null, tint = AppColors.Slate400, modifier = Modifier.size(13.dp))
                    Spacer(Modifier.width(5.dp))
                    Text(
                        text = item.displayDate.ifBlank { if (item.date.isNotBlank()) formatDateShortYear(parseLocalDate(item.date)) else "" },
                        color = AppColors.Slate500,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                    )
                }
                if (item.motif.isNotBlank()) {
                    Spacer(Modifier.height(5.dp))
                    Text("Motif : ${item.motif}", color = AppColors.Slate600, fontSize = 12.5.sp)
                }
                val justification = item.typeJustification
                if (!justification.isNullOrBlank() && !justification.equals(badgeText, ignoreCase = true)) {
                    Spacer(Modifier.height(5.dp))
                    Text("Justification : $justification", color = AppColors.Slate600, fontSize = 12.5.sp)
                }
                if (!item.commentaire.isNullOrBlank()) {
                    Spacer(Modifier.height(8.dp))
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(AppColors.Slate50)
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                    ) {
                        Text(item.commentaire, color = AppColors.Slate600, fontSize = 12.sp, lineHeight = 17.sp)
                    }
                }
                CardExtras(item)
            }
        }
    }
}

@Composable
private fun BehaviourCard(item: SchoolLifeItem) {
    val (icon, tint, bg) = when (item.kind) {
        "encouragement" -> Triple(Icons.Rounded.EmojiEvents, AppColors.Emerald600, AppColors.Emerald50)
        "sanction" -> Triple(Icons.Rounded.Gavel, AppColors.Violet600, AppColors.Violet50)
        "incident" -> Triple(Icons.Rounded.ErrorOutline, AppColors.Amber600, AppColors.Amber50)
        else -> Triple(Icons.Rounded.DateRange, AppColors.Slate500, AppColors.Slate100)
    }
    val fallback = kindLabel(item.kind)
    val typeLabel = item.typeElement.ifBlank { fallback }
    val badgeBg: Color
    val badgeFg: Color
    when (item.kind) {
        "encouragement" -> { badgeBg = AppColors.Emerald50; badgeFg = AppColors.Emerald700 }
        "sanction" -> { badgeBg = AppColors.Rose50; badgeFg = AppColors.Rose700 }
        "incident" -> { badgeBg = AppColors.Amber50; badgeFg = AppColors.Amber700 }
        else -> { badgeBg = AppColors.Slate100; badgeFg = AppColors.Slate600 }
    }

    AppCard(padding = PaddingValues(15.dp)) {
        Row(verticalAlignment = Alignment.Top) {
            Box(
                modifier = Modifier.size(40.dp).clip(RoundedCornerShape(13.dp)).background(bg),
                contentAlignment = Alignment.Center,
            ) {
                Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(20.dp))
            }
            Spacer(Modifier.width(11.dp))
            Column(modifier = Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = item.libelle.ifBlank { item.typeElement.ifBlank { fallback } },
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        color = AppColors.Slate900,
                        modifier = Modifier.weight(1f, fill = false),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Spacer(Modifier.width(6.dp))
                    PillBadge(typeLabel, badgeBg, badgeFg)
                }
                Spacer(Modifier.height(2.dp))
                Text(item.par?.takeIf { it.isNotBlank() } ?: fallback, color = AppColors.Slate500, fontSize = 11.5.sp)
                Spacer(Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Rounded.DateRange, contentDescription = null, tint = AppColors.Slate400, modifier = Modifier.size(13.dp))
                    Spacer(Modifier.width(5.dp))
                    Text(
                        text = item.displayDate.ifBlank { if (item.date.isNotBlank()) formatDateShortYear(parseLocalDate(item.date)) else "" },
                        color = AppColors.Slate500,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                    )
                }
                if (item.motif.isNotBlank() && !item.motif.equals("Non renseigné", ignoreCase = true)) {
                    Spacer(Modifier.height(5.dp))
                    Text("Motif : ${item.motif}", color = AppColors.Slate600, fontSize = 12.5.sp)
                }
                if (!item.commentaire.isNullOrBlank()) {
                    Spacer(Modifier.height(8.dp))
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(AppColors.Slate50)
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                    ) {
                        Text(item.commentaire, color = AppColors.Slate600, fontSize = 12.sp, lineHeight = 17.sp)
                    }
                }
                CardExtras(item)
            }
        }
    }
}

@Composable
private fun CardExtras(item: SchoolLifeItem) {
    if (!item.aFaire.isNullOrBlank()) {
        Spacer(Modifier.height(8.dp))
        Row(
            modifier = Modifier.clip(RoundedCornerShape(50)).background(AppColors.Amber50).padding(horizontal = 10.dp, vertical = 5.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(
                if (item.kind == "sanction") Icons.Rounded.Schedule else Icons.Rounded.ErrorOutline,
                contentDescription = null,
                tint = AppColors.Amber700,
                modifier = Modifier.size(13.dp),
            )
            Spacer(Modifier.width(5.dp))
            Text(item.aFaire, color = AppColors.Amber700, fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold)
        }
    }
    if (!item.dateDeroulement.isNullOrBlank()) {
        Spacer(Modifier.height(6.dp))
        Row(
            modifier = Modifier.clip(RoundedCornerShape(50)).background(AppColors.Slate100).padding(horizontal = 10.dp, vertical = 5.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(
                if (item.kind == "sanction") Icons.Rounded.DateRange else Icons.Rounded.AccessTime,
                contentDescription = null,
                tint = AppColors.Slate500,
                modifier = Modifier.size(13.dp),
            )
            Spacer(Modifier.width(5.dp))
            Text(item.dateDeroulement, color = AppColors.Slate600, fontSize = 11.5.sp, fontWeight = FontWeight.Medium)
        }
    }
}

