package com.ecoledirectepro.app.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import android.text.Html
import android.text.method.LinkMovementMethod
import android.widget.TextView
import com.ecoledirectepro.app.data.ScoreTone
import com.ecoledirectepro.app.data.getInitials
import com.ecoledirectepro.app.data.getSubjectStyle
import com.ecoledirectepro.app.data.scoreTone
import com.ecoledirectepro.app.ui.theme.AppColors

/* ------------------------------------------------------------------ */
/* Cartes & badges                                                     */
/* ------------------------------------------------------------------ */

@Composable
fun AppCard(
    modifier: Modifier = Modifier,
    padding: PaddingValues = PaddingValues(16.dp),
    onClick: (() -> Unit)? = null,
    background: Color = Color.White,
    borderColor: Color = AppColors.Slate200,
    shape: RoundedCornerShape = RoundedCornerShape(24.dp),
    content: @Composable ColumnScope.() -> Unit,
) {
    if (onClick != null) {
        Surface(
            onClick = onClick,
            modifier = modifier,
            shape = shape,
            color = background,
            border = BorderStroke(1.dp, borderColor),
            shadowElevation = 1.dp,
        ) {
            Column(modifier = Modifier.padding(padding), content = content)
        }
    } else {
        Surface(
            modifier = modifier,
            shape = shape,
            color = background,
            border = BorderStroke(1.dp, borderColor),
            shadowElevation = 1.dp,
        ) {
            Column(modifier = Modifier.padding(padding), content = content)
        }
    }
}

@Composable
fun PillBadge(
    text: String,
    background: Color,
    foreground: Color,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    dot: Boolean = false,
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(50))
            .background(background)
            .padding(horizontal = 9.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        if (dot) {
            Box(modifier = Modifier.size(6.dp).clip(CircleShape).background(foreground))
        }
        if (icon != null) {
            Icon(icon, contentDescription = null, tint = foreground, modifier = Modifier.size(12.dp))
        }
        Text(text = text, color = foreground, fontSize = 11.sp, fontWeight = FontWeight.Bold, maxLines = 1)
    }
}

@Composable
fun ScoreBadgeView(value: Double?, sur: Double = 20.0, modifier: Modifier = Modifier) {
    val tone = scoreTone(value, sur)
    val background: Color
    val foreground: Color
    when (tone) {
        ScoreTone.GREAT -> { background = AppColors.Emerald100; foreground = AppColors.Emerald700 }
        ScoreTone.GOOD -> { background = AppColors.Brand100; foreground = AppColors.Brand700 }
        ScoreTone.AVERAGE -> { background = AppColors.Amber100; foreground = AppColors.Amber700 }
        ScoreTone.LOW -> { background = AppColors.Rose100; foreground = AppColors.Rose700 }
        ScoreTone.NEUTRAL -> { background = AppColors.Slate100; foreground = AppColors.Slate500 }
    }
    val text = if (value == null) "—" else com.ecoledirectepro.app.data.formatGrade(value, if (value % 1.0 == 0.0) 0 else 1).replace(" ", "")
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(background)
            .padding(horizontal = 9.dp, vertical = 5.dp),
    ) {
        Text(text = text, color = foreground, fontWeight = FontWeight.Bold, fontSize = 14.sp)
    }
}

/* ------------------------------------------------------------------ */
/* Boutons                                                             */
/* ------------------------------------------------------------------ */

@Composable
fun PrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    icon: ImageVector? = null,
) {
    Button(
        onClick = onClick,
        modifier = modifier.height(52.dp),
        enabled = enabled && !loading,
        shape = RoundedCornerShape(50),
        colors = ButtonDefaults.buttonColors(
            containerColor = AppColors.Brand600,
            contentColor = Color.White,
            disabledContainerColor = AppColors.Brand200,
            disabledContentColor = Color.White,
        ),
        contentPadding = PaddingValues(horizontal = 20.dp),
    ) {
        if (loading) {
            CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(10.dp))
        }
        Text(text = text, fontSize = 15.sp, fontWeight = FontWeight.Bold)
        if (icon != null && !loading) {
            Spacer(Modifier.width(8.dp))
            Icon(icon, contentDescription = null, modifier = Modifier.size(18.dp))
        }
    }
}

@Composable
fun SecondaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    icon: ImageVector? = null,
) {
    OutlinedButton(
        onClick = onClick,
        modifier = modifier.height(52.dp),
        enabled = enabled && !loading,
        shape = RoundedCornerShape(50),
        border = BorderStroke(1.dp, AppColors.Slate200),
        colors = ButtonDefaults.outlinedButtonColors(
            containerColor = Color.White,
            contentColor = AppColors.Slate700,
        ),
        contentPadding = PaddingValues(horizontal = 20.dp),
    ) {
        if (loading) {
            CircularProgressIndicator(color = AppColors.Brand, strokeWidth = 2.dp, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(10.dp))
        }
        if (icon != null && !loading) {
            Icon(icon, contentDescription = null, modifier = Modifier.size(18.dp), tint = AppColors.Brand)
            Spacer(Modifier.width(8.dp))
        }
        Text(text = text, fontSize = 15.sp, fontWeight = FontWeight.Bold)
    }
}

/* ------------------------------------------------------------------ */
/* En-têtes & états                                                    */
/* ------------------------------------------------------------------ */

@Composable
fun ScreenHeader(
    overline: String,
    title: String,
    subtitle: String? = null,
    trailing: (@Composable () -> Unit)? = null,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.Top,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = overline.uppercase(),
                color = AppColors.Brand600,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 1.4.sp,
            )
            Spacer(Modifier.height(6.dp))
            Text(text = title, style = androidx.compose.material3.MaterialTheme.typography.headlineMedium)
            if (subtitle != null) {
                Spacer(Modifier.height(6.dp))
                Text(text = subtitle, style = androidx.compose.material3.MaterialTheme.typography.bodyMedium, color = AppColors.Slate500)
            }
        }
        if (trailing != null) {
            Spacer(Modifier.width(10.dp))
            trailing()
        }
    }
}

@Composable
fun SectionTitle(
    text: String,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    tint: Color = AppColors.Brand600,
    iconBackground: Color = AppColors.Brand50,
    trailing: (@Composable () -> Unit)? = null,
) {
    Row(
        modifier = modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
            if (icon != null) {
                Box(
                    modifier = Modifier.size(32.dp).clip(RoundedCornerShape(11.dp)).background(iconBackground),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(17.dp))
                }
                Spacer(Modifier.width(9.dp))
            }
            Text(text = text, style = androidx.compose.material3.MaterialTheme.typography.titleMedium)
        }
        if (trailing != null) trailing()
    }
}

@Composable
fun InlineError(
    message: String,
    modifier: Modifier = Modifier,
    onRetry: (() -> Unit)? = null,
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(AppColors.Rose50)
            .border(1.dp, AppColors.Rose100, RoundedCornerShape(18.dp))
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(Icons.Rounded.ErrorOutline, contentDescription = null, tint = AppColors.Rose600, modifier = Modifier.size(18.dp))
        Spacer(Modifier.width(9.dp))
        Text(
            text = message,
            color = AppColors.Rose700,
            fontSize = 13.sp,
            fontWeight = FontWeight.Medium,
            modifier = Modifier.weight(1f),
        )
        if (onRetry != null) {
            TextButton(onClick = onRetry, contentPadding = PaddingValues(horizontal = 8.dp)) {
                Text("Réessayer", color = AppColors.Rose700, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            }
        }
    }
}

@Composable
fun EmptyState(
    icon: ImageVector,
    title: String,
    text: String,
    modifier: Modifier = Modifier,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
    tint: Color = AppColors.Brand600,
    iconBackground: Color = AppColors.Brand50,
) {
    Column(
        modifier = modifier.fillMaxWidth().padding(vertical = 20.dp, horizontal = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(
            modifier = Modifier.size(56.dp).clip(RoundedCornerShape(20.dp)).background(iconBackground),
            contentAlignment = Alignment.Center,
        ) {
            Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(26.dp))
        }
        Spacer(Modifier.height(12.dp))
        Text(text = title, style = androidx.compose.material3.MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center)
        Spacer(Modifier.height(5.dp))
        Text(text = text, style = androidx.compose.material3.MaterialTheme.typography.bodyMedium, color = AppColors.Slate500, textAlign = TextAlign.Center)
        if (actionLabel != null && onAction != null) {
            Spacer(Modifier.height(12.dp))
            SecondaryButton(text = actionLabel, onClick = onAction)
        }
    }
}

@Composable
fun LoadingCard(modifier: Modifier = Modifier, height: Dp = 110.dp) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .clip(RoundedCornerShape(24.dp))
            .background(AppColors.Slate100),
    )
}

@Composable
fun LoadingLine(modifier: Modifier = Modifier, height: Dp = 14.dp, widthFraction: Float = 1f) {
    Box(
        modifier = modifier
            .fillMaxWidth(widthFraction)
            .height(height)
            .clip(RoundedCornerShape(8.dp))
            .background(AppColors.Slate100),
    )
}

/* ------------------------------------------------------------------ */
/* Matières, avatars                                                   */
/* ------------------------------------------------------------------ */

@Composable
fun SubjectBox(
    codeMatiere: String,
    subjectName: String = "",
    modifier: Modifier = Modifier,
    size: Dp = 42.dp,
    fallbackColor: String? = null,
) {
    val style = getSubjectStyle(codeMatiere, subjectName, fallbackColor)
    Box(
        modifier = modifier
            .size(size)
            .clip(RoundedCornerShape(size * 0.32f))
            .background(Color(style.softColorInt)),
        contentAlignment = Alignment.Center,
    ) {
        Text(text = style.short, color = Color(style.colorInt), fontWeight = FontWeight.Bold, fontSize = (size.value * 0.32f).sp)
    }
}

@Composable
fun AvatarCircle(
    firstName: String?,
    lastName: String?,
    modifier: Modifier = Modifier,
    size: Dp = 40.dp,
    background: Color = AppColors.Brand50,
    foreground: Color = AppColors.Brand700,
) {
    Box(
        modifier = modifier.size(size).clip(CircleShape).background(background),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = getInitials(firstName ?: "", lastName ?: ""),
            color = foreground,
            fontWeight = FontWeight.Bold,
            fontSize = (size.value * 0.36f).sp,
        )
    }
}

/* ------------------------------------------------------------------ */
/* Onglets, champs, dialogues                                          */
/* ------------------------------------------------------------------ */

@Composable
fun TabPill(
    text: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    badge: String? = null,
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(50))
            .background(if (selected) AppColors.Brand600 else AppColors.Slate50)
            .border(1.dp, if (selected) AppColors.Brand600 else AppColors.Slate200, RoundedCornerShape(50))
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = text,
            color = if (selected) Color.White else AppColors.Slate600,
            fontSize = 13.sp,
            fontWeight = FontWeight.Bold,
        )
        if (badge != null) {
            Spacer(Modifier.width(5.dp))
            Text(
                text = badge,
                color = if (selected) Color.White.copy(alpha = 0.8f) else AppColors.Slate400,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
            )
        }
    }
}

@Composable
fun SegmentedTabs(
    tabs: List<Pair<String, Int>>,
    selectedIndex: Int,
    onSelect: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(AppColors.Slate100)
            .padding(4.dp),
        horizontalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        tabs.forEachIndexed { index, (label, count) ->
            val selected = index == selectedIndex
            Row(
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(16.dp))
                    .background(if (selected) Color.White else Color.Transparent)
                    .clickable { onSelect(index) }
                    .padding(vertical = 9.dp, horizontal = 4.dp),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = label,
                    color = if (selected) AppColors.Brand700 else AppColors.Slate500,
                    fontWeight = FontWeight.Bold,
                    fontSize = 12.5.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Spacer(Modifier.width(4.dp))
                Text(
                    text = count.toString(),
                    color = if (selected) AppColors.Brand600 else AppColors.Slate400,
                    fontWeight = FontWeight.Bold,
                    fontSize = 11.sp,
                )
            }
        }
    }
}

@Composable
fun AppTextField(
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String = "",
    leadingIcon: ImageVector? = null,
    trailing: (@Composable () -> Unit)? = null,
    isError: Boolean = false,
    visualTransformation: VisualTransformation = VisualTransformation.None,
    keyboardOptions: KeyboardOptions = KeyboardOptions.Default,
    keyboardActions: KeyboardActions = KeyboardActions.Default,
    singleLine: Boolean = true,
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        modifier = modifier.fillMaxWidth(),
        placeholder = { Text(placeholder, color = AppColors.Slate400, fontSize = 14.5.sp) },
        leadingIcon = leadingIcon?.let { { Icon(it, contentDescription = null, tint = AppColors.Slate400) } },
        trailingIcon = trailing,
        isError = isError,
        singleLine = singleLine,
        visualTransformation = visualTransformation,
        keyboardOptions = keyboardOptions,
        keyboardActions = keyboardActions,
        shape = RoundedCornerShape(16.dp),
        textStyle = LocalTextStyle.current.copy(fontSize = 15.sp, fontWeight = FontWeight.Medium, color = AppColors.Slate900),
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = AppColors.Brand400,
            unfocusedBorderColor = if (isError) AppColors.Rose300 else AppColors.Slate200,
            errorBorderColor = AppColors.Rose300,
            focusedContainerColor = Color.White,
            unfocusedContainerColor = Color.White,
            errorContainerColor = Color.White,
            cursorColor = AppColors.Brand600,
        ),
    )
}

@Composable
fun AppModal(
    onDismissRequest: () -> Unit,
    modifier: Modifier = Modifier,
    fullScreen: Boolean = false,
    content: @Composable () -> Unit,
) {
    Dialog(
        onDismissRequest = onDismissRequest,
        properties = DialogProperties(usePlatformDefaultWidth = false),
    ) {
        Surface(
            modifier = if (fullScreen) {
                modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 20.dp)
            } else {
                modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 24.dp)
            },
            shape = RoundedCornerShape(28.dp),
            color = Color.White,
            shadowElevation = 12.dp,
        ) {
            content()
        }
    }
}

/* ------------------------------------------------------------------ */
/* HTML ÉcoleDirecte (devoirs, séances, messages)                      */
/* ------------------------------------------------------------------ */

@Composable
fun EdHtml(
    html: String,
    modifier: Modifier = Modifier,
    textColor: Color = AppColors.Slate700,
    fontSize: TextUnit = 14.sp,
) {
    val context = LocalContext.current
    AndroidView(
        modifier = modifier.fillMaxWidth(),
        factory = { ctx ->
            TextView(ctx).apply {
                setTextColor(android.graphics.Color.argb(
                    (textColor.alpha * 255).toInt(),
                    (textColor.red * 255).toInt(),
                    (textColor.green * 255).toInt(),
                    (textColor.blue * 255).toInt(),
                ))
                textSize = fontSize.value
                setLineSpacing(0f, 1.3f)
                movementMethod = LinkMovementMethod.getInstance()
                linksClickable = true
            }
        },
        update = { view ->
            view.text = Html.fromHtml(html, Html.FROM_HTML_MODE_LEGACY)
            view.textSize = fontSize.value
            view.setLinkTextColor(android.graphics.Color.rgb(27, 100, 242))
        },
    )
}

@Composable
fun InfoRow(
    icon: ImageVector,
    text: String,
    modifier: Modifier = Modifier,
    tint: Color = AppColors.Slate400,
    textColor: Color = AppColors.Slate500,
) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically) {
        Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(14.dp))
        Spacer(Modifier.width(5.dp))
        Text(text = text, color = textColor, fontSize = 12.sp, fontWeight = FontWeight.Medium, maxLines = 2, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
fun RetryIconButton(onClick: () -> Unit, modifier: Modifier = Modifier) {
    IconButton(onClick = onClick, modifier = modifier) {
        Icon(Icons.Rounded.Refresh, contentDescription = "Réessayer", tint = AppColors.Slate500)
    }
}
