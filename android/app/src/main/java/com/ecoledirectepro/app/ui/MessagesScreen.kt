package com.ecoledirectepro.app.ui

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.material.icons.rounded.Archive
import androidx.compose.material.icons.rounded.AttachFile
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.Inbox
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ecoledirectepro.app.AppViewModel
import com.ecoledirectepro.app.data.DownloadableFile
import com.ecoledirectepro.app.data.MessageDetail
import com.ecoledirectepro.app.data.MessageFolder
import com.ecoledirectepro.app.data.MessageFolderType
import com.ecoledirectepro.app.data.MessageSummary
import com.ecoledirectepro.app.data.formatFileSize
import com.ecoledirectepro.app.data.formatMessageDate
import com.ecoledirectepro.app.data.formatMessageDateLong
import com.ecoledirectepro.app.data.hexToColorInt
import com.ecoledirectepro.app.messageListKey
import com.ecoledirectepro.app.data.partyColor
import com.ecoledirectepro.app.data.partyFullName
import com.ecoledirectepro.app.ui.theme.AppColors
import kotlinx.coroutines.launch

@Composable
fun MessagesScreen(
    viewModel: AppViewModel,
    initialMessageId: Long?,
    onInitialMessageConsumed: () -> Unit,
) {
    val state = viewModel.state
    val scope = rememberCoroutineScope()
    var folderId by remember { mutableStateOf(0L) }
    var folderType by remember { mutableStateOf(MessageFolderType.RECEIVED) }
    var search by remember { mutableStateOf("") }
    var selectedId by remember { mutableStateOf<Long?>(null) }
    var openingId by remember { mutableStateOf<Long?>(null) }

    val key = messageListKey(folderType, folderId)
    val list = state.messagesLists[key] ?: emptyList()
    val loading = state.messagesLoading.contains(key)
    val error = state.messagesErrors[key]
    val folders = state.messageFolders
    val activeFolder = folders.firstOrNull { it.id == folderId && it.type == folderType } ?: folders.first()
    val unreadCount = viewModel.unreadCount

    LaunchedEffect(state.refreshTick, key) {
        viewModel.loadMessages(folderId, folderType)
    }

    val inbox = state.messagesLists[messageListKey(MessageFolderType.RECEIVED, 0)]
    LaunchedEffect(initialMessageId, inbox) {
        if (initialMessageId != null && inbox != null) {
            val target = inbox.firstOrNull { it.id == initialMessageId }
            if (target != null) {
                folderId = 0L
                folderType = MessageFolderType.RECEIVED
                selectedId = target.id
                openingId = target.id
                viewModel.openMessage(target)
                onInitialMessageConsumed()
            }
        }
    }

    val filtered = if (search.isBlank()) {
        list
    } else {
        val needle = search.trim().lowercase()
        list.filter { message ->
            val names = (listOf(partyFullName(message.from)) + (message.to ?: emptyList()).map { partyFullName(it) })
                .joinToString(" ")
                .lowercase()
            message.subject.lowercase().contains(needle) || names.contains(needle)
        }
    }.sortedWith(compareByDescending<MessageSummary> { it.date }.thenByDescending { it.id })

    val openMessage: (MessageSummary) -> Unit = { message ->
        selectedId = message.id
        openingId = message.id
        viewModel.openMessage(message)
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            ScreenHeader(
                overline = "Communication",
                title = "Messagerie",
                subtitle = "Tes échanges avec l'établissement, au même endroit.",
                trailing = if (unreadCount > 0) {
                    {
                        PillBadge(
                            text = "$unreadCount message${if (unreadCount > 1) "s" else ""} non lu${if (unreadCount > 1) "s" else ""}",
                            background = AppColors.Brand50,
                            foreground = AppColors.Brand700,
                            dot = true,
                        )
                    }
                } else null,
            )
        }

        // Dossiers (défilement horizontal)
        item {
            Row(
                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                folders.forEach { folder ->
                    val active = folder.id == folderId && folder.type == folderType
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(50))
                            .background(if (active) AppColors.Brand50 else Color.White)
                            .border(1.dp, if (active) AppColors.Brand300 else AppColors.Slate200, RoundedCornerShape(50))
                            .clickable {
                                folderId = folder.id
                                folderType = folder.type
                                search = ""
                                selectedId = null
                            }
                            .padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(
                            folderIcon(folder),
                            contentDescription = null,
                            tint = if (active) AppColors.Brand600 else AppColors.Slate400,
                            modifier = Modifier.size(15.dp),
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = folder.name,
                            color = if (active) AppColors.Brand700 else AppColors.Slate600,
                            fontSize = 12.5.sp,
                            fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                        )
                        if (folder.type == MessageFolderType.RECEIVED && folder.id == 0L && unreadCount > 0) {
                            Spacer(Modifier.width(6.dp))
                            Box(
                                modifier = Modifier.clip(RoundedCornerShape(50)).background(AppColors.Brand600).padding(horizontal = 5.dp, vertical = 1.dp),
                            ) {
                                Text(unreadCount.toString(), color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }
        }

        // Carte liste
        item {
            AppCard(padding = PaddingValues(0.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(start = 15.dp, end = 8.dp, top = 13.dp, bottom = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(
                        modifier = Modifier.size(36.dp).clip(RoundedCornerShape(12.dp)).background(AppColors.Brand50),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(folderIcon(activeFolder), contentDescription = null, tint = AppColors.Brand600, modifier = Modifier.size(18.dp))
                    }
                    Spacer(Modifier.width(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(activeFolder.name, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = AppColors.Slate900, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        val unreadInList = list.count { !it.read }
                        Text(
                            text = "${list.size} message${if (list.size > 1) "s" else ""}" + if (unreadInList > 0) " · $unreadInList non lu${if (unreadInList > 1) "s" else ""}" else "",
                            color = AppColors.Slate500,
                            fontSize = 11.5.sp,
                        )
                    }
                    IconButton(onClick = { viewModel.loadMessages(folderId, folderType, true) }) {
                        Icon(Icons.Rounded.Refresh, contentDescription = "Actualiser les messages", tint = AppColors.Slate500, modifier = Modifier.size(19.dp))
                    }
                }

                // Recherche
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(AppColors.Slate50)
                        .border(1.dp, AppColors.Slate200, RoundedCornerShape(14.dp))
                        .padding(horizontal = 10.dp, vertical = 1.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(Icons.Rounded.Search, contentDescription = null, tint = AppColors.Slate400, modifier = Modifier.size(17.dp))
                    Spacer(Modifier.width(7.dp))
                    androidx.compose.foundation.text.BasicTextField(
                        value = search,
                        onValueChange = { search = it },
                        singleLine = true,
                        textStyle = androidx.compose.ui.text.TextStyle(color = AppColors.Slate800, fontSize = 13.5.sp),
                        modifier = Modifier.weight(1f).padding(vertical = 10.dp),
                        decorationBox = { inner ->
                            if (search.isBlank()) Text("Rechercher un message…", color = AppColors.Slate400, fontSize = 13.5.sp)
                            inner()
                        },
                    )
                    if (search.isNotBlank()) {
                        IconButton(onClick = { search = "" }, modifier = Modifier.size(30.dp)) {
                            Icon(Icons.Rounded.Close, contentDescription = "Effacer la recherche", tint = AppColors.Slate400, modifier = Modifier.size(16.dp))
                        }
                    }
                }

                Spacer(Modifier.height(10.dp))

                when {
                    list.isEmpty() && loading -> {
                        Column(modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            repeat(4) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Box(modifier = Modifier.size(38.dp).clip(CircleShape).background(AppColors.Slate100))
                                    Spacer(Modifier.width(10.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        LoadingLine(modifier = Modifier.fillMaxWidth(0.55f), height = 11.dp)
                                        Spacer(Modifier.height(6.dp))
                                        LoadingLine(modifier = Modifier.fillMaxWidth(0.85f), height = 11.dp)
                                    }
                                }
                            }
                        }
                    }
                    list.isEmpty() && error != null -> {
                        Box(modifier = Modifier.padding(14.dp)) {
                            InlineError(message = error, onRetry = { viewModel.loadMessages(folderId, folderType, true) })
                        }
                    }
                    filtered.isEmpty() -> {
                        if (search.isNotBlank()) {
                            EmptyState(
                                icon = Icons.Rounded.Search,
                                title = "Aucun résultat",
                                text = "Aucun message ne correspond à ta recherche dans ce dossier.",
                                actionLabel = "Effacer la recherche",
                                onAction = { search = "" },
                            )
                        } else {
                            EmptyState(
                                icon = Icons.Rounded.Email,
                                title = "Aucun message",
                                text = if (folderType == MessageFolderType.SENT) "Les messages que tu envoies apparaîtront ici." else "Ce dossier est vide pour le moment.",
                                tint = AppColors.Violet600,
                                iconBackground = AppColors.Violet50,
                            )
                        }
                    }
                    else -> {
                        if (error != null) {
                            Box(modifier = Modifier.padding(horizontal = 14.dp, vertical = 4.dp)) {
                                InlineError(message = error, onRetry = { viewModel.loadMessages(folderId, folderType, true) })
                            }
                        }
                        Column(modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)) {
                            filtered.forEachIndexed { index, message ->
                                MessageRow(
                                    message = message,
                                    selected = selectedId == message.id,
                                    onClick = { openMessage(message) },
                                )
                                if (index != filtered.lastIndex) {
                                    Box(modifier = Modifier.fillMaxWidth().height(1.dp).background(AppColors.Slate100).padding(horizontal = 6.dp))
                                }
                            }
                        }
                        Spacer(Modifier.height(4.dp))
                    }
                }
            }
        }
    }

    // Lecteur plein écran
    val currentSelectedId = selectedId
    if (currentSelectedId != null) {
        val summary = (state.messagesLists.values.flatten() + list).firstOrNull { it.id == currentSelectedId }
        val detail = state.messageDetails[currentSelectedId]
        val detailLoading = state.messageDetailLoading.contains(currentSelectedId)
        val detailError = state.messageDetailErrors[currentSelectedId]
        val isOpening = openingId == currentSelectedId && detail == null && detailError == null

        AppModal(
            onDismissRequest = { selectedId = null },
            fullScreen = true,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 18.dp, vertical = 16.dp),
            ) {
                Row(verticalAlignment = Alignment.Top) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = detail?.subject ?: summary?.subject ?: "(Sans objet)",
                            style = MaterialTheme.typography.headlineSmall,
                            fontSize = 20.sp,
                        )
                        val dateText = (detail?.date ?: summary?.date)?.let { formatMessageDateLong(it) }
                        if (!dateText.isNullOrBlank()) {
                            Spacer(Modifier.height(3.dp))
                            Text(dateText, color = AppColors.Slate500, fontSize = 12.sp)
                        }
                    }
                    IconButton(onClick = { selectedId = null }) {
                        Icon(Icons.Rounded.Close, contentDescription = "Fermer le message", tint = AppColors.Slate500)
                    }
                }

                Spacer(Modifier.height(12.dp))

                when {
                    detail != null -> {
                        val from = detail.from ?: summary?.from
                        val colorHex = partyColor(from)
                        val avatarColor = Color(hexToColorInt(colorHex))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            AvatarCircle(
                                firstName = from?.prenom ?: from?.nom,
                                lastName = from?.nom,
                                size = 42.dp,
                                background = avatarColor.copy(alpha = 0.14f),
                                foreground = avatarColor,
                            )
                            Spacer(Modifier.width(10.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(partyFullName(from), fontWeight = FontWeight.Bold, fontSize = 14.sp, color = AppColors.Slate900)
                                val toLabel = (detail.to ?: summary?.to)?.takeIf { it.isNotEmpty() }?.joinToString(", ") { partyFullName(it) } ?: "moi"
                                Text("À : $toLabel", color = AppColors.Slate500, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                        }

                        Spacer(Modifier.height(10.dp))
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(50))
                                .background(AppColors.Slate50)
                                .border(1.dp, AppColors.Slate200, RoundedCornerShape(50))
                                .clickable {
                                    scope.launch {
                                        val ok = viewModel.markMessageUnread(listOf(detail.id))
                                        if (ok) {
                                            selectedId = null
                                            openingId = null
                                        }
                                    }
                                }
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(Icons.Rounded.Email, contentDescription = null, tint = AppColors.Slate600, modifier = Modifier.size(15.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Marquer comme non lu", color = AppColors.Slate700, fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold)
                        }

                        Spacer(Modifier.height(14.dp))
                        if (detail.content.isNotBlank()) {
                            EdHtml(detail.content, textColor = AppColors.Slate700, fontSize = 14.5.sp)
                        } else {
                            Text("Ce message est vide.", color = AppColors.Slate500, fontSize = 13.sp)
                        }

                        if (detail.files.isNotEmpty()) {
                            Spacer(Modifier.height(16.dp))
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Rounded.AttachFile, contentDescription = null, tint = AppColors.Slate400, modifier = Modifier.size(15.dp))
                                Spacer(Modifier.width(5.dp))
                                Text(
                                    "PIÈCE${if (detail.files.size > 1) "S" else ""} JOINTE${if (detail.files.size > 1) "S" else ""} (${detail.files.size})",
                                    color = AppColors.Slate400,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    letterSpacing = 1.sp,
                                )
                            }
                            Spacer(Modifier.height(8.dp))
                            Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                                detail.files.forEach { file ->
                                    Surface(
                                        onClick = { viewModel.downloadFile(DownloadableFile(file.id, file.libelle, file.type)) },
                                        shape = RoundedCornerShape(14.dp),
                                        color = Color.White,
                                        border = BorderStroke(1.dp, AppColors.Slate200),
                                    ) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 9.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            Box(
                                                modifier = Modifier.size(32.dp).clip(RoundedCornerShape(10.dp)).background(AppColors.Brand50),
                                                contentAlignment = Alignment.Center,
                                            ) {
                                                Icon(Icons.Rounded.Description, contentDescription = null, tint = AppColors.Brand600, modifier = Modifier.size(17.dp))
                                            }
                                            Spacer(Modifier.width(9.dp))
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(file.libelle, fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, color = AppColors.Slate800, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                                val size = formatFileSize(file.taille)
                                                if (size.isNotBlank()) Text(size, color = AppColors.Slate400, fontSize = 10.5.sp)
                                            }
                                            Icon(Icons.Rounded.Download, contentDescription = "Télécharger", tint = AppColors.Brand600, modifier = Modifier.size(18.dp))
                                        }
                                    }
                                }
                            }
                        }

                        Spacer(Modifier.height(18.dp))
                        SecondaryButton(text = "Fermer", onClick = { selectedId = null }, modifier = Modifier.fillMaxWidth())
                    }
                    isOpening || detailLoading -> {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(modifier = Modifier.size(42.dp).clip(CircleShape).background(AppColors.Slate100))
                            Spacer(Modifier.width(10.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                LoadingLine(modifier = Modifier.fillMaxWidth(0.5f), height = 11.dp)
                                Spacer(Modifier.height(6.dp))
                                LoadingLine(modifier = Modifier.fillMaxWidth(0.8f), height = 11.dp)
                            }
                        }
                        Spacer(Modifier.height(16.dp))
                        LoadingLine(modifier = Modifier.fillMaxWidth(0.95f), height = 12.dp)
                        Spacer(Modifier.height(8.dp))
                        LoadingLine(modifier = Modifier.fillMaxWidth(0.9f), height = 12.dp)
                        Spacer(Modifier.height(8.dp))
                        LoadingLine(modifier = Modifier.fillMaxWidth(0.7f), height = 12.dp)
                    }
                    detailError != null -> {
                        InlineError(
                            message = detailError,
                            onRetry = { if (summary != null) viewModel.openMessage(summary) },
                        )
                        Spacer(Modifier.height(12.dp))
                        if (summary != null) {
                            Text(
                                text = "Objet : ${summary.subject}",
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 13.5.sp,
                                color = AppColors.Slate800,
                            )
                            Spacer(Modifier.height(3.dp))
                            Text(
                                text = "${partyFullName(summary.from)} · ${formatMessageDateLong(summary.date)}",
                                color = AppColors.Slate500,
                                fontSize = 12.sp,
                            )
                        }
                    }
                    else -> {
                        EmptyState(
                            icon = Icons.Rounded.Description,
                            title = "Message introuvable",
                            text = "Ce message n'existe pas ou a été déplacé dans un autre dossier.",
                            actionLabel = "Fermer",
                            onAction = { selectedId = null },
                        )
                    }
                }
            }
        }
    }
}

private fun folderIcon(folder: MessageFolder): ImageVector = when {
    folder.icon == "send" -> Icons.Rounded.Send
    folder.icon == "archive" -> Icons.Rounded.Archive
    folder.icon == "draft" -> Icons.Rounded.Edit
    folder.icon == "folder" -> Icons.Rounded.Folder
    folder.type == MessageFolderType.RECEIVED && folder.id == 0L -> Icons.Rounded.Inbox
    folder.type == MessageFolderType.SENT -> Icons.Rounded.Send
    folder.type == MessageFolderType.ARCHIVED -> Icons.Rounded.Archive
    folder.type == MessageFolderType.DRAFT -> Icons.Rounded.Edit
    else -> Icons.Rounded.Folder
}

@Composable
private fun MessageRow(
    message: MessageSummary,
    selected: Boolean,
    onClick: () -> Unit,
) {
    val colorHex = partyColor(message.from)
    val base = Color(hexToColorInt(colorHex))
    val outbound = message.folderType == MessageFolderType.SENT || message.folderType == MessageFolderType.DRAFT
    val displayParty = if (outbound) (message.to?.firstOrNull() ?: message.from) else message.from
    val senderLabel = if (outbound) {
        "À ${partyFullName(displayParty)}"
    } else {
        partyFullName(message.from)
    }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(
                when {
                    selected -> AppColors.Brand50
                    !message.read -> Color(0xFFF8FBFF)
                    else -> Color.White
                },
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 8.dp, vertical = 10.dp),
        verticalAlignment = Alignment.Top,
    ) {
        AvatarCircle(
            firstName = displayParty.prenom ?: displayParty.nom,
            lastName = displayParty.nom,
            size = 38.dp,
            background = base.copy(alpha = 0.14f),
            foreground = base,
        )
        Spacer(Modifier.width(10.dp))
        Column(modifier = Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (!message.read) {
                    Box(modifier = Modifier.size(6.dp).clip(CircleShape).background(AppColors.Brand600))
                    Spacer(Modifier.width(5.dp))
                }
                Text(
                    text = senderLabel,
                    fontWeight = if (message.read) FontWeight.Medium else FontWeight.Bold,
                    fontSize = 12.5.sp,
                    color = if (message.read) AppColors.Slate600 else AppColors.Slate900,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
                Spacer(Modifier.width(6.dp))
                Text(formatMessageDate(message.date), color = AppColors.Slate400, fontSize = 11.sp, fontWeight = FontWeight.Medium)
            }
            Spacer(Modifier.height(2.dp))
            Text(
                text = message.subject.ifBlank { "(Sans objet)" },
                fontWeight = if (message.read) FontWeight.Normal else FontWeight.SemiBold,
                fontSize = 13.sp,
                color = if (message.read) AppColors.Slate600 else AppColors.Slate900,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            if (message.files.isNotEmpty()) {
                Spacer(Modifier.height(4.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Rounded.AttachFile, contentDescription = null, tint = AppColors.Slate400, modifier = Modifier.size(13.dp))
                    Spacer(Modifier.width(3.dp))
                    Text(
                        "${message.files.size} pièce${if (message.files.size > 1) "s" else ""} jointe${if (message.files.size > 1) "s" else ""}",
                        color = AppColors.Slate400,
                        fontSize = 10.5.sp,
                    )
                }
            }
        }
    }
}

