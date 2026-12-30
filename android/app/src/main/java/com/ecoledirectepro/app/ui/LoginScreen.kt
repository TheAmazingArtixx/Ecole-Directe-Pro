package com.ecoledirectepro.app.ui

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
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ecoledirectepro.app.AppViewModel
import com.ecoledirectepro.app.data.friendlyMessage
import com.ecoledirectepro.app.ui.theme.AppColors
import kotlinx.coroutines.launch

@Composable
fun LoginScreen(viewModel: AppViewModel) {
    val state = viewModel.state
    val scope = rememberCoroutineScope()
    val uriHandler = LocalUriHandler.current

    val remembered = remember { viewModel.rememberedIdentifier() }
    var identifiant by remember { mutableStateOf(remembered) }
    var motdepasse by remember { mutableStateOf("") }
    var remember by remember { mutableStateOf(remembered.isNotBlank()) }
    var showPassword by remember { mutableStateOf(false) }
    var submitting by remember { mutableStateOf(false) }
    var demoLoading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var identifiantError by remember { mutableStateOf<String?>(null) }
    var passwordError by remember { mutableStateOf<String?>(null) }

    var qcmChoice by remember { mutableStateOf<String?>(null) }
    var qcmError by remember { mutableStateOf<String?>(null) }
    var qcmSubmitting by remember { mutableStateOf(false) }

    val displayError = error ?: state.notice

    LaunchedEffect(state.twoFactor) {
        qcmChoice = null
        qcmError = null
    }

    val submit = {
        if (!submitting) {
            var valid = true
            if (identifiant.trim().isEmpty()) {
                identifiantError = "Renseigne ton identifiant ÉcoleDirecte."
                valid = false
            }
            if (motdepasse.isEmpty()) {
                passwordError = "Renseigne ton mot de passe."
                valid = false
            }
            if (valid) {
                error = null
                viewModel.clearNotice()
                submitting = true
                scope.launch {
                    try {
                        viewModel.login(identifiant, motdepasse, remember)
                    } catch (loginError: Throwable) {
                        error = friendlyMessage(loginError)
                    } finally {
                        submitting = false
                    }
                }
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.White)
            .statusBarsPadding()
            .imePadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp)
            .padding(top = 14.dp, bottom = 24.dp),
    ) {
        // En-tête
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier.size(36.dp).clip(RoundedCornerShape(12.dp)).background(AppColors.Brand600),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(Icons.Rounded.School, contentDescription = null, tint = Color.White, modifier = Modifier.size(21.dp))
                }
                Spacer(Modifier.width(8.dp))
                Text(
                    text = "École Directe Pro",
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    color = AppColors.Slate900,
                )
            }
            Text(
                text = "Site officiel ↗",
                fontSize = 11.5.sp,
                fontWeight = FontWeight.SemiBold,
                color = AppColors.Slate400,
                modifier = Modifier.clickable { uriHandler.openUri("https://www.ecoledirecte.com") },
            )
        }

        Spacer(Modifier.height(18.dp))

        // Visuel d'accueil
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(28.dp))
                .background(Brush.linearGradient(listOf(AppColors.Brand50, Color(0xFFF7FAFF), Color(0xFFDFECFF))))
                .border(1.dp, AppColors.Brand100, RoundedCornerShape(28.dp))
                .padding(horizontal = 18.dp, vertical = 18.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "ESPACE ÉLÈVE & FAMILLE",
                        color = AppColors.Brand600,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.4.sp,
                    )
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = "Ta scolarité,",
                        fontSize = 27.sp,
                        lineHeight = 30.sp,
                        fontWeight = FontWeight.Bold,
                        color = AppColors.Slate900,
                    )
                    Text(
                        text = "en plus clair.",
                        fontSize = 27.sp,
                        lineHeight = 30.sp,
                        fontWeight = FontWeight.Bold,
                        color = AppColors.Brand600,
                    )
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = "Notes, devoirs, cours et messages, réunis au même endroit.",
                        fontSize = 12.5.sp,
                        lineHeight = 18.sp,
                        color = AppColors.Slate500,
                    )
                }
                Spacer(Modifier.width(8.dp))
                Box(
                    modifier = Modifier.size(92.dp).clip(RoundedCornerShape(24.dp)).background(Color.White.copy(alpha = 0.7f)),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        Icons.Rounded.School,
                        contentDescription = null,
                        tint = AppColors.Brand600,
                        modifier = Modifier.size(46.dp),
                    )
                }
            }
        }

        Spacer(Modifier.height(22.dp))

        // Identifiant
        Text("Identifiant", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = AppColors.Slate700)
        Spacer(Modifier.height(6.dp))
        AppTextField(
            value = identifiant,
            onValueChange = {
                identifiant = it
                identifiantError = null
                error = null
                if (state.notice != null) viewModel.clearNotice()
            },
            placeholder = "Ton identifiant ÉcoleDirecte",
            leadingIcon = Icons.Rounded.Person,
            isError = identifiantError != null,
            keyboardOptions = KeyboardOptions(
                capitalization = KeyboardCapitalization.None,
                autoCorrect = false,
                keyboardType = KeyboardType.Text,
                imeAction = ImeAction.Next,
            ),
        )
        if (identifiantError != null) {
            Text(identifiantError!!, color = AppColors.Rose600, fontSize = 12.sp, fontWeight = FontWeight.Medium, modifier = Modifier.padding(start = 6.dp, top = 4.dp))
        }

        Spacer(Modifier.height(14.dp))

        // Mot de passe
        Text("Mot de passe", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = AppColors.Slate700)
        Spacer(Modifier.height(6.dp))
        AppTextField(
            value = motdepasse,
            onValueChange = {
                motdepasse = it
                passwordError = null
                error = null
                if (state.notice != null) viewModel.clearNotice()
            },
            placeholder = "Ton mot de passe",
            leadingIcon = Icons.Rounded.Lock,
            isError = passwordError != null,
            visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
            keyboardActions = KeyboardActions(onDone = { submit() }),
            trailing = {
                IconButton(onClick = { showPassword = !showPassword }) {
                    Icon(
                        if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                        contentDescription = if (showPassword) "Masquer le mot de passe" else "Afficher le mot de passe",
                        tint = AppColors.Slate400,
                    )
                }
            },
        )
        if (passwordError != null) {
            Text(passwordError!!, color = AppColors.Rose600, fontSize = 12.sp, fontWeight = FontWeight.Medium, modifier = Modifier.padding(start = 6.dp, top = 4.dp))
        }

        Spacer(Modifier.height(12.dp))

        // Rester connecté + mot de passe oublié
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.clickable { remember = !remember }.padding(vertical = 4.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(20.dp)
                        .clip(RoundedCornerShape(6.dp))
                        .background(if (remember) AppColors.Brand600 else Color.White)
                        .border(2.dp, if (remember) AppColors.Brand600 else AppColors.Slate300, RoundedCornerShape(6.dp)),
                    contentAlignment = Alignment.Center,
                ) {
                    if (remember) {
                        Icon(Icons.Rounded.Check, contentDescription = null, tint = Color.White, modifier = Modifier.size(14.dp))
                    }
                }
                Spacer(Modifier.width(8.dp))
                Text("Rester connecté", color = AppColors.Slate600, fontSize = 13.sp, fontWeight = FontWeight.Medium)
            }
            Text(
                text = "Mot de passe oublié ?",
                color = AppColors.Brand600,
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier
                    .clickable { uriHandler.openUri("https://api.ecoledirecte.com/mot-de-passe-oublie.awp") }
                    .padding(vertical = 4.dp),
            )
        }

        if (displayError != null) {
            Spacer(Modifier.height(12.dp))
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(AppColors.Rose50)
                    .border(1.dp, AppColors.Rose100, RoundedCornerShape(16.dp))
                    .padding(horizontal = 13.dp, vertical = 11.dp),
                verticalAlignment = Alignment.Top,
            ) {
                Icon(Icons.Rounded.ErrorOutline, contentDescription = null, tint = AppColors.Rose600, modifier = Modifier.padding(top = 1.dp).size(17.dp))
                Spacer(Modifier.width(8.dp))
                Text(displayError, color = AppColors.Rose700, fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.Medium)
            }
        }

        Spacer(Modifier.height(14.dp))
        PrimaryButton(
            text = if (submitting) "Connexion en cours…" else "Se connecter",
            onClick = { submit() },
            modifier = Modifier.fillMaxWidth(),
            loading = submitting,
            icon = Icons.Rounded.ArrowForward,
        )

        Spacer(Modifier.height(10.dp))
        Row(modifier = Modifier.padding(horizontal = 4.dp), verticalAlignment = Alignment.Top) {
            Icon(Icons.Rounded.Lock, contentDescription = null, tint = AppColors.Slate400, modifier = Modifier.padding(top = 2.dp).size(13.dp))
            Spacer(Modifier.width(7.dp))
            Text(
                text = if (remember) {
                    "Ta session sera chiffrée sur cet appareil. Ton mot de passe n'est jamais enregistré."
                } else {
                    "Ta session reste active uniquement cet appareil."
                },
                color = AppColors.Slate400,
                fontSize = 12.sp,
                lineHeight = 17.sp,
            )
        }

        Spacer(Modifier.height(18.dp))

        // Séparateur « ou »
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(modifier = Modifier.weight(1f).height(1.dp).background(AppColors.Slate200))
            Text(
                "OU",
                color = AppColors.Slate400,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 1.4.sp,
                modifier = Modifier.padding(horizontal = 12.dp),
            )
            Box(modifier = Modifier.weight(1f).height(1.dp).background(AppColors.Slate200))
        }

        Spacer(Modifier.height(16.dp))
        SecondaryButton(
            text = if (demoLoading) "Préparation de la démo…" else "Explorer la démo",
            onClick = {
                if (!demoLoading) {
                    error = null
                    viewModel.clearNotice()
                    demoLoading = true
                    try {
                        viewModel.loginDemo()
                    } catch (demoError: Throwable) {
                        error = friendlyMessage(demoError)
                        demoLoading = false
                    }
                }
            },
            modifier = Modifier.fillMaxWidth(),
            loading = demoLoading,
            icon = Icons.Rounded.AutoAwesome,
        )
        Spacer(Modifier.height(7.dp))
        Text(
            text = "Sans compte · données fictives pour découvrir l'interface",
            color = AppColors.Slate400,
            fontSize = 12.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth(),
        )

        Spacer(Modifier.height(20.dp))
        Box(modifier = Modifier.fillMaxWidth().height(1.dp).background(AppColors.Slate100))
        Spacer(Modifier.height(12.dp))
        Text(
            text = "Projet indépendant, non affilié à ÉcoleDirecte.",
            color = AppColors.Slate400,
            fontSize = 11.5.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth(),
        )
    }

    // QCM de sécurité ÉcoleDirecte (nouvelle adresse IP / nouvel appareil)
    val twoFactor = state.twoFactor
    if (twoFactor != null) {
        AppModal(
            onDismissRequest = {
                if (!qcmSubmitting) {
                    viewModel.cancelTwoFactor()
                    qcmChoice = null
                    qcmError = null
                }
            },
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp, vertical = 22.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier.size(46.dp).clip(RoundedCornerShape(16.dp)).background(AppColors.Brand50),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(Icons.Rounded.Shield, contentDescription = null, tint = AppColors.Brand600, modifier = Modifier.size(25.dp))
                    }
                    Spacer(Modifier.width(12.dp))
                    Column {
                        Text("VÉRIFICATION DE SÉCURITÉ", color = AppColors.Brand600, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.4.sp)
                        Spacer(Modifier.height(2.dp))
                        Text("Confirme que c'est bien toi", style = MaterialTheme.typography.headlineSmall, fontSize = 21.sp)
                    }
                }

                Spacer(Modifier.height(14.dp))
                Text(
                    "ÉcoleDirecte demande une vérification, car tu te connectes depuis un nouvel appareil. Choisis la bonne réponse pour continuer.",
                    color = AppColors.Slate500,
                    fontSize = 13.5.sp,
                    lineHeight = 20.sp,
                )

                Spacer(Modifier.height(14.dp))
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(AppColors.Brand50)
                        .border(1.dp, AppColors.Brand100, RoundedCornerShape(16.dp))
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                ) {
                    Text(twoFactor.question, color = AppColors.Slate900, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, lineHeight = 21.sp)
                }

                Spacer(Modifier.height(12.dp))
                twoFactor.choices.forEachIndexed { index, choice ->
                    val selected = qcmChoice == choice.value
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 4.dp)
                            .clip(RoundedCornerShape(16.dp))
                            .background(if (selected) AppColors.Brand50 else Color.White)
                            .border(
                                width = if (selected) 1.5.dp else 1.dp,
                                color = if (selected) AppColors.Brand400 else AppColors.Slate200,
                                shape = RoundedCornerShape(16.dp),
                            )
                            .clickable {
                                qcmChoice = choice.value
                                qcmError = null
                            }
                            .padding(horizontal = 13.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(
                            modifier = Modifier
                                .size(20.dp)
                                .clip(CircleShape)
                                .background(if (selected) AppColors.Brand600 else Color.White)
                                .border(2.dp, if (selected) AppColors.Brand600 else AppColors.Slate300, CircleShape),
                            contentAlignment = Alignment.Center,
                        ) {
                            if (selected) {
                                Box(modifier = Modifier.size(7.dp).clip(CircleShape).background(Color.White))
                            }
                        }
                        Spacer(Modifier.width(10.dp))
                        Text(
                            text = choice.label,
                            color = if (selected) AppColors.Brand900 else AppColors.Slate700,
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.Medium,
                            lineHeight = 19.sp,
                        )
                    }
                }

                if (qcmError != null) {
                    Spacer(Modifier.height(10.dp))
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(AppColors.Rose50)
                            .border(1.dp, AppColors.Rose100, RoundedCornerShape(16.dp))
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.Top,
                    ) {
                        Icon(Icons.Rounded.ErrorOutline, contentDescription = null, tint = AppColors.Rose600, modifier = Modifier.padding(top = 1.dp).size(16.dp))
                        Spacer(Modifier.width(7.dp))
                        Text(qcmError ?: "", color = AppColors.Rose700, fontSize = 12.5.sp, lineHeight = 17.sp, fontWeight = FontWeight.Medium)
                    }
                }

                Spacer(Modifier.height(18.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = "Annuler",
                        color = AppColors.Slate500,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier
                            .clip(RoundedCornerShape(50))
                            .clickable(enabled = !qcmSubmitting) {
                                viewModel.cancelTwoFactor()
                                qcmChoice = null
                                qcmError = null
                            }
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                    )
                    PrimaryButton(
                        text = if (qcmSubmitting) "Validation…" else "Valider la réponse",
                        onClick = {
                            val choice = qcmChoice
                            if (choice != null && !qcmSubmitting) {
                                qcmSubmitting = true
                                qcmError = null
                                scope.launch {
                                    try {
                                        viewModel.submitSecurityAnswer(choice)
                                    } catch (answerError: Throwable) {
                                        qcmError = friendlyMessage(answerError)
                                    } finally {
                                        qcmSubmitting = false
                                    }
                                }
                            }
                        },
                        enabled = qcmChoice != null,
                        loading = qcmSubmitting,
                        icon = Icons.Rounded.ArrowForward,
                    )
                }
            }
        }
    }
}
