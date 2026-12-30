package com.ecoledirectepro.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Book
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Logout
import androidx.compose.material.icons.rounded.Mail
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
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
import androidx.lifecycle.viewmodel.compose.viewModel
import com.ecoledirectepro.app.data.AuthStatus
import com.ecoledirectepro.app.data.getFullName
import com.ecoledirectepro.app.ui.AppCard
import com.ecoledirectepro.app.ui.AppModal
import com.ecoledirectepro.app.ui.AvatarCircle
import com.ecoledirectepro.app.ui.DashboardScreen
import com.ecoledirectepro.app.ui.GradesScreen
import com.ecoledirectepro.app.ui.HomeworkScreen
import com.ecoledirectepro.app.ui.LoginScreen
import com.ecoledirectepro.app.ui.MessagesScreen
import com.ecoledirectepro.app.ui.PillBadge
import com.ecoledirectepro.app.ui.SchoolLifeScreen
import com.ecoledirectepro.app.ui.TimetableScreen
import com.ecoledirectepro.app.ui.theme.AppColors
import com.ecoledirectepro.app.ui.theme.AppTheme
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

enum class AppScreen(val title: String) {
    ACCUEIL("Accueil"),
    NOTES("Notes & bulletins"),
    DEVOIRS("Cahier de textes"),
    EDT("Emploi du temps"),
    MESSAGERIE("Messagerie"),
    VIE_SCOLAIRE("Vie scolaire"),
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            AppTheme {
                AppRoot()
            }
        }
    }
}

@Composable
private fun AppRoot(viewModel: AppViewModel = viewModel()) {
    val state = viewModel.state
    when (state.authStatus) {
        AuthStatus.LOADING -> BootScreen("Vérification de ta session…")
        AuthStatus.UNAUTHENTICATED -> LoginScreen(viewModel)
        AuthStatus.AUTHENTICATED -> AuthenticatedApp(viewModel)
    }
}

@Composable
private fun BootScreen(label: String) {
    Box(
        modifier = Modifier.fillMaxSize().background(Color.White),
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Box(
                modifier = Modifier.size(56.dp).clip(RoundedCornerShape(18.dp)).background(AppColors.Brand600),
                contentAlignment = Alignment.Center,
            ) {
                Icon(Icons.Rounded.School, contentDescription = null, tint = Color.White, modifier = Modifier.size(30.dp))
            }
            Spacer(Modifier.height(16.dp))
            CircularProgressIndicator(color = AppColors.Brand600, strokeWidth = 3.dp, modifier = Modifier.size(26.dp))
            Spacer(Modifier.height(12.dp))
            Text(text = label, color = AppColors.Slate500, fontSize = 13.sp, fontWeight = FontWeight.Medium)
        }
    }
}

@Composable
private fun AuthenticatedApp(viewModel: AppViewModel) {
    val state = viewModel.state
    val snackbarHostState = remember { SnackbarHostState() }
    var screenName by rememberSaveable { mutableStateOf(AppScreen.ACCUEIL.name) }
    val screen = AppScreen.valueOf(screenName)
    var moreOpen by remember { mutableStateOf(false) }
    var refreshing by remember { mutableStateOf(false) }
    var openMessageId by remember { mutableStateOf<Long?>(null) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(Unit) {
        viewModel.toast.collect { message ->
            snackbarHostState.currentSnackbarData?.dismiss()
            snackbarHostState.showSnackbar(message)
        }
    }

    BackHandler(enabled = moreOpen) { moreOpen = false }
    BackHandler(enabled = !moreOpen && screen != AppScreen.ACCUEIL) {
        screenName = AppScreen.ACCUEIL.name
    }

    val onRefresh = {
        if (!refreshing) {
            refreshing = true
            viewModel.refreshAll()
            scope.launch {
                delay(900)
                refreshing = false
            }
        }
    }

    Scaffold(
        containerColor = Color.White,
        snackbarHost = { SnackbarHost(snackbarHostState) },
        topBar = {
            AppTopBar(
                title = screen.title,
                isDemo = viewModel.isDemo,
                unreadCount = viewModel.unreadCount,
                refreshing = refreshing,
                onRefresh = onRefresh,
                onMailClick = { screenName = AppScreen.MESSAGERIE.name },
            )
        },
        bottomBar = {
            AppBottomBar(
                current = screen,
                unreadCount = viewModel.unreadCount,
                moreActive = moreOpen,
                onSelect = { target -> screenName = target.name },
                onMore = { moreOpen = true },
            )
        },
    ) { padding ->
        Box(modifier = Modifier.padding(padding).fillMaxSize()) {
            when (screen) {
                AppScreen.ACCUEIL -> DashboardScreen(
                    viewModel = viewModel,
                    onNavigate = { target -> screenName = target.name },
                    onOpenMessage = { id ->
                        openMessageId = id
                        screenName = AppScreen.MESSAGERIE.name
                    },
                )
                AppScreen.NOTES -> GradesScreen(viewModel)
                AppScreen.DEVOIRS -> HomeworkScreen(viewModel)
                AppScreen.EDT -> TimetableScreen(
                    viewModel = viewModel,
                    onOpenHomework = { screenName = AppScreen.DEVOIRS.name },
                )
                AppScreen.MESSAGERIE -> MessagesScreen(
                    viewModel = viewModel,
                    initialMessageId = openMessageId,
                    onInitialMessageConsumed = { openMessageId = null },
                )
                AppScreen.VIE_SCOLAIRE -> SchoolLifeScreen(viewModel)
            }
        }
    }

    if (moreOpen) {
        MoreSheet(
            viewModel = viewModel,
            onDismiss = { moreOpen = false },
            onNavigate = { target ->
                moreOpen = false
                screenName = target.name
            },
        )
    }
}

@Composable
private fun AppTopBar(
    title: String,
    isDemo: Boolean,
    unreadCount: Int,
    refreshing: Boolean,
    onRefresh: () -> Unit,
    onMailClick: () -> Unit,
) {
    Surface(color = Color.White, shadowElevation = 0.dp) {
        Column {
            Row(
                modifier = Modifier.fillMaxWidth().height(60.dp).padding(horizontal = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                    Box(
                        modifier = Modifier.size(32.dp).clip(RoundedCornerShape(10.dp)).background(AppColors.Brand600),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(Icons.Rounded.School, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp))
                    }
                    Spacer(Modifier.width(9.dp))
                    Text(
                        text = title,
                        fontSize = 19.sp,
                        fontWeight = FontWeight.Bold,
                        color = AppColors.Slate900,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    if (isDemo) {
                        Spacer(Modifier.width(7.dp))
                        PillBadge(
                            text = "Démo",
                            background = AppColors.Brand50,
                            foreground = AppColors.Brand700,
                            icon = Icons.Rounded.AutoAwesome,
                        )
                    }
                }
                IconButton(onClick = onMailClick) {
                    Box {
                        Icon(Icons.Rounded.Mail, contentDescription = "Messagerie", tint = AppColors.Slate500, modifier = Modifier.size(21.dp))
                        if (unreadCount > 0) {
                            Box(
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .size(8.dp)
                                    .clip(CircleShape)
                                    .background(AppColors.Brand600),
                            )
                        }
                    }
                }
                IconButton(onClick = onRefresh) {
                    Icon(
                        Icons.Rounded.Refresh,
                        contentDescription = "Actualiser les données",
                        tint = if (refreshing) AppColors.Brand600 else AppColors.Slate500,
                        modifier = Modifier.size(21.dp),
                    )
                }
            }
            Box(modifier = Modifier.fillMaxWidth().height(1.dp).background(AppColors.Slate100))
        }
    }
}

private data class BottomItem(
    val key: String,
    val label: String,
    val icon: ImageVector,
    val screen: AppScreen? = null,
    val more: Boolean = false,
    val twoLines: Boolean = false,
)

@Composable
private fun AppBottomBar(
    current: AppScreen,
    unreadCount: Int,
    moreActive: Boolean,
    onSelect: (AppScreen) -> Unit,
    onMore: () -> Unit,
) {
    val items = listOf(
        BottomItem("home", "Accueil", Icons.Rounded.Home, screen = AppScreen.ACCUEIL),
        BottomItem("notes", "Notes", Icons.Rounded.School, screen = AppScreen.NOTES),
        BottomItem("devoirs", "Devoirs", Icons.Rounded.Book, screen = AppScreen.DEVOIRS),
        BottomItem("edt", "Emploi du temps", Icons.Rounded.CalendarMonth, screen = AppScreen.EDT, twoLines = true),
        BottomItem("more", "Plus", Icons.Rounded.Menu, more = true),
    )
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .background(Color.White)
            .padding(horizontal = 12.dp, vertical = 6.dp),
    ) {
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = Color.White,
            border = BorderStroke(1.dp, AppColors.Slate200),
            shadowElevation = 8.dp,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(5.dp),
                horizontalArrangement = Arrangement.spacedBy(2.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                items.forEach { item ->
                    val selected = when {
                        item.more -> moreActive || current == AppScreen.MESSAGERIE || current == AppScreen.VIE_SCOLAIRE
                        else -> current == item.screen
                    }
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(18.dp))
                            .background(if (selected) AppColors.Brand50 else Color.Transparent)
                            .clickable {
                                if (item.more) onMore() else item.screen?.let(onSelect)
                            }
                            .padding(vertical = 7.dp, horizontal = 2.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center,
                    ) {
                        Box {
                            Icon(
                                item.icon,
                                contentDescription = item.label,
                                tint = if (selected) AppColors.Brand700 else AppColors.Slate400,
                                modifier = Modifier.size(21.dp),
                            )
                            if (item.more && unreadCount > 0) {
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.TopEnd)
                                        .size(7.dp)
                                        .clip(CircleShape)
                                        .background(AppColors.Brand600),
                                )
                            }
                        }
                        Spacer(Modifier.height(3.dp))
                        if (item.twoLines) {
                            Text(
                                text = "Emploi\ndu temps",
                                fontSize = 8.5.sp,
                                lineHeight = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (selected) AppColors.Brand700 else AppColors.Slate400,
                                textAlign = TextAlign.Center,
                                maxLines = 2,
                            )
                        } else {
                            Text(
                                text = item.label,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (selected) AppColors.Brand700 else AppColors.Slate400,
                                maxLines = 1,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MoreSheet(
    viewModel: AppViewModel,
    onDismiss: () -> Unit,
    onNavigate: (AppScreen) -> Unit,
) {
    val state = viewModel.state
    val account = viewModel.account ?: return
    val session = state.session ?: return
    val fullName = getFullName(account.firstName, account.lastName)

    AppModal(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 22.dp),
        ) {
            Box(
                modifier = Modifier
                    .align(Alignment.CenterHorizontally)
                    .width(42.dp)
                    .height(5.dp)
                    .clip(RoundedCornerShape(50))
                    .background(AppColors.Slate200),
            )
            Spacer(Modifier.height(16.dp))
            Text("PLUS", color = AppColors.Slate400, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.4.sp)
            Spacer(Modifier.height(3.dp))
            Text("Mon espace", style = androidx.compose.material3.MaterialTheme.typography.headlineMedium)

            Spacer(Modifier.height(18.dp))
            MoreEntry(
                icon = Icons.Rounded.Mail,
                title = "Messagerie",
                subtitle = "Lire les messages reçus et envoyés",
                badgeCount = viewModel.unreadCount,
                onClick = { onNavigate(AppScreen.MESSAGERIE) },
            )
            Spacer(Modifier.height(10.dp))
            MoreEntry(
                icon = Icons.Rounded.Shield,
                title = "Vie scolaire",
                subtitle = "Absences, retards et sanctions",
                badgeCount = 0,
                onClick = { onNavigate(AppScreen.VIE_SCOLAIRE) },
            )

            Spacer(Modifier.height(18.dp))
            AppCard(padding = androidx.compose.foundation.layout.PaddingValues(14.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    AvatarCircle(
                        firstName = account.firstName,
                        lastName = account.lastName,
                        size = 42.dp,
                        background = AppColors.Brand50,
                        foreground = AppColors.Brand700,
                    )
                    Spacer(Modifier.width(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(fullName, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = AppColors.Slate900, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(
                            text = listOf(account.className, account.schoolName).filter { it.isNotBlank() }.joinToString(" · ").ifBlank { "Espace élève" },
                            fontSize = 11.5.sp,
                            color = AppColors.Slate500,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    if (viewModel.isDemo) {
                        PillBadge("Démo", AppColors.Brand50, AppColors.Brand700, icon = Icons.Rounded.AutoAwesome)
                    }
                }

                if (session.accounts.size > 1) {
                    Spacer(Modifier.height(12.dp))
                    Text("CHANGER DE COMPTE", color = AppColors.Slate400, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
                    Spacer(Modifier.height(6.dp))
                    session.accounts.forEach { item ->
                        val selected = item.id == account.id
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 3.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(if (selected) AppColors.Brand50 else AppColors.Slate50)
                                .border(1.dp, if (selected) AppColors.Brand200 else AppColors.Slate100, RoundedCornerShape(14.dp))
                                .clickable {
                                    if (!selected) {
                                        viewModel.switchAccount(item.id)
                                        onDismiss()
                                    }
                                }
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = getFullName(item.firstName, item.lastName) + if (item.className.isNotBlank()) " · ${item.className}" else "",
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (selected) AppColors.Brand700 else AppColors.Slate600,
                                modifier = Modifier.weight(1f),
                            )
                            if (selected) {
                                Box(modifier = Modifier.size(7.dp).clip(CircleShape).background(AppColors.Brand600))
                            }
                        }
                    }
                }

                Spacer(Modifier.height(12.dp))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(50))
                        .background(AppColors.Rose50)
                        .clickable {
                            onDismiss()
                            viewModel.logout()
                        }
                        .padding(vertical = 12.dp),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(Icons.Rounded.Logout, contentDescription = null, tint = AppColors.Rose600, modifier = Modifier.size(17.dp))
                    Spacer(Modifier.width(7.dp))
                    Text("Se déconnecter", color = AppColors.Rose600, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                }
            }
            Spacer(Modifier.height(6.dp))
            Text(
                text = "Projet indépendant, non affilié à ÉcoleDirecte.",
                color = AppColors.Slate400,
                fontSize = 11.sp,
                modifier = Modifier.align(Alignment.CenterHorizontally),
            )
        }
    }
}

@Composable
private fun MoreEntry(
    icon: ImageVector,
    title: String,
    subtitle: String,
    badgeCount: Int,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .border(1.dp, AppColors.Slate200, RoundedCornerShape(20.dp))
            .clickable(onClick = onClick)
            .padding(13.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier.size(42.dp).clip(RoundedCornerShape(14.dp)).background(AppColors.Brand50),
            contentAlignment = Alignment.Center,
        ) {
            Icon(icon, contentDescription = null, tint = AppColors.Brand600, modifier = Modifier.size(20.dp))
        }
        Spacer(Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(title, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = AppColors.Slate900)
            Text(subtitle, fontSize = 12.sp, color = AppColors.Slate500)
        }
        if (badgeCount > 0) {
            Box(
                modifier = Modifier.clip(RoundedCornerShape(50)).background(AppColors.Brand600).padding(horizontal = 7.dp, vertical = 3.dp),
            ) {
                Text(badgeCount.toString(), color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}
