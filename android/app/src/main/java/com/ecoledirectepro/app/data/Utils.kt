package com.ecoledirectepro.app.data

import android.graphics.Color
import android.util.Base64
import java.net.URLEncoder
import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.util.Locale
import kotlin.math.max
import kotlin.math.min

fun parseNumber(value: Any?): Double? {
    if (value == null) return null
    if (value is Number) return value.toDouble().takeIf { it.isFinite() }
    if (value !is String) return null
    val cleaned = value.trim().replace(Regex("\\s"), "").replace(',', '.')
    if (cleaned.isEmpty() || cleaned == "--" || cleaned.equals("ABS", ignoreCase = true)) return null
    return cleaned.toDoubleOrNull()?.takeIf { it.isFinite() }
}

fun formatNumber(value: Double, digits: Int? = null): String {
    if (!value.isFinite()) return "—"
    val symbols = DecimalFormatSymbols(Locale.FRANCE)
    val pattern = if (digits == null) "0.##" else "0." + "0".repeat(digits.coerceAtLeast(0))
    val format = DecimalFormat(if (digits == null) "#,##0.##" else "#,##0.${"0".repeat(digits)}", symbols)
    format.isGroupingUsed = digits == null
    return try {
        format.format(value)
    } catch (_: Exception) {
        pattern
    }
}

fun formatGrade(value: Double?, digits: Int = 2): String {
    if (value == null || !value.isFinite()) return "—"
    return formatNumber(value, digits)
}

fun formatSigned(value: Double, digits: Int = 1): String {
    if (!value.isFinite()) return "—"
    val formatted = formatNumber(kotlin.math.abs(value), digits)
    if (kotlin.math.abs(value) < 0.05) return "± ${formatNumber(0.0, digits)}"
    return "${if (value > 0) "+" else "−"} $formatted"
}

fun clamp(value: Double, minValue: Double, maxValue: Double): Double = min(maxValue, max(minValue, value))

fun getInitials(firstName: String = "", lastName: String = ""): String {
    val first = firstName.trim().firstOrNull()?.toString() ?: ""
    val last = lastName.trim().firstOrNull()?.toString() ?: ""
    val initials = (first + last).uppercase()
    return initials.ifEmpty { "ED" }
}

fun getFullName(firstName: String? = null, lastName: String? = null): String {
    val name = listOfNotNull(firstName, lastName).filter { it.isNotBlank() }.joinToString(" ").trim()
    return name.ifEmpty { "Utilisateur" }
}

fun pluralize(count: Int, singular: String, plural: String = "${singular}s"): String =
    "$count ${if (count > 1) plural else singular}"

fun formatFileSize(bytes: Double?): String {
    if (bytes == null || bytes <= 0) return ""
    if (bytes < 1024) return "${bytes.toInt()} o"
    if (bytes < 1024 * 1024) return "${(bytes / 1024).toInt()} Ko"
    return String.format(Locale.FRANCE, "%.1f Mo", bytes / (1024 * 1024))
}

/* ------------------------------------------------------------------ */
/* Base64 & HTML ÉcoleDirecte                                          */
/* ------------------------------------------------------------------ */

private val BASE64_PATTERN = Regex("^[A-Za-z0-9+/]+={0,2}$")

fun decodeBase64Text(input: String): String {
    val cleaned = input.replace(Regex("\\s"), "").replace('-', '+').replace('_', '/')
    val padded = cleaned + "=".repeat((4 - cleaned.length % 4) % 4)
    val bytes = Base64.decode(padded, Base64.DEFAULT)
    return String(bytes, Charsets.UTF_8)
}

fun decodeMaybeBase64(input: String?): String {
    if (input.isNullOrEmpty()) return ""
    val cleaned = input.trim().replace(Regex("\\s"), "")
    if (cleaned.length < 8 || cleaned.length % 4 != 0 || !BASE64_PATTERN.matches(cleaned)) return input
    return try {
        val decoded = decodeBase64Text(cleaned)
        if (decoded.isEmpty() || decoded.contains('\uFFFD')) return input
        val printable = decoded.filter { c ->
            (c.code in 0x20..0x7E) || (c.code in 0xA0..0x24F) || (c.code in 0x2010..0x203A) || c == '€' || c == '\n' || c == '\r' || c == '\t'
        }
        if (printable.length.toDouble() / decoded.length < 0.9) input else decoded
    } catch (_: Exception) {
        input
    }
}

fun sanitizeEdHtml(rawHtml: String?): String {
    if (rawHtml.isNullOrEmpty()) return ""
    var out = rawHtml
    out = Regex("(?is)<(script|style|iframe|object|embed|svg|video|audio)[^>]*>.*?</\\1>").replace(out, "")
    out = Regex("(?is)</?(form|button|select|textarea|img|input|link|meta|base)[^>]*>").replace(out, "")
    out = Regex("(?i)\\s(on\\w+)\\s*=\\s*(\"[^\"]*\"|'[^']*'|[^\\s>]+)").replace(out, "")
    out = Regex("(?i)\\s(style|class|id|width|height|bgcolor|color|face|size)\\s*=\\s*(\"[^\"]*\"|'[^']*'|[^\\s>]+)").replace(out, "")
    out = Regex("(?i)</?font[^>]*>").replace(out, "")
    out = Regex("(?i)(href|src)\\s*=\\s*([\"'])\\s*javascript:[^\"']*\\2").replace(out, "")
    return out.trim()
}

fun decodeEdHtml(raw: String?): String {
    if (raw.isNullOrEmpty()) return ""
    return sanitizeEdHtml(decodeMaybeBase64(raw))
}

fun htmlToPlainText(html: String?): String {
    if (html.isNullOrEmpty()) return ""
    return html.replace(Regex("<[^>]*>"), " ")
        .replace("&nbsp;", " ")
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace('\u00A0', ' ')
        .replace(Regex("\\s+"), " ")
        .trim()
}

fun hasVisibleContent(html: String): Boolean {
    val text = html.replace(Regex("<[^>]*>"), "").replace("&nbsp;", " ").replace("\u00A0", " ").trim()
    return text.isNotEmpty() || Regex("(?i)<(img|table|hr)").containsMatchIn(html)
}

fun encodeUriComponent(value: String): String =
    URLEncoder.encode(value, "UTF-8")
        .replace("+", "%20")
        .replace("%21", "!")
        .replace("%27", "'")
        .replace("%28", "(")
        .replace("%29", ")")
        .replace("%7E", "~")

/* ------------------------------------------------------------------ */
/* Couleurs des matières                                               */
/* ------------------------------------------------------------------ */

private data class SubjectRule(val pattern: Regex, val short: String, val color: String)

private val SUBJECT_RULES = listOf(
    SubjectRule(Regex("MATH", RegexOption.IGNORE_CASE), "MA", "#2563EB"),
    SubjectRule(Regex("FRAN|PHILO", RegexOption.IGNORE_CASE), "FR", "#7C3AED"),
    SubjectRule(Regex("HIST|GEO|G%C3%89O|HG", RegexOption.IGNORE_CASE), "HG", "#D97706"),
    SubjectRule(Regex("ANGL", RegexOption.IGNORE_CASE), "AN", "#0EA5E9"),
    SubjectRule(Regex("ESPAG", RegexOption.IGNORE_CASE), "ES", "#EC4899"),
    SubjectRule(Regex("SVT|S\\.V\\.T|VIE ET TERRE", RegexOption.IGNORE_CASE), "SV", "#10B981"),
    SubjectRule(Regex("EPS|SPORT", RegexOption.IGNORE_CASE), "EP", "#14B8A6"),
    SubjectRule(Regex("PHY|CHIM", RegexOption.IGNORE_CASE), "PC", "#F97316"),
    SubjectRule(Regex("SES|ECON|SCIENCES? ECO", RegexOption.IGNORE_CASE), "SE", "#6366F1"),
    SubjectRule(Regex("NSI|NUMER|INFO", RegexOption.IGNORE_CASE), "NS", "#8B5CF6"),
    SubjectRule(Regex("EMC", RegexOption.IGNORE_CASE), "EM", "#0D9488"),
    SubjectRule(Regex("ALLEM", RegexOption.IGNORE_CASE), "AL", "#64748B"),
    SubjectRule(Regex("ITAL", RegexOption.IGNORE_CASE), "IT", "#16A34A"),
    SubjectRule(Regex("CHINOIS|SINOIS", RegexOption.IGNORE_CASE), "ZH", "#EF4444"),
    SubjectRule(Regex("LATIN", RegexOption.IGNORE_CASE), "LA", "#A16207"),
    SubjectRule(Regex("MUSIQUE|ARTS? PLAST", RegexOption.IGNORE_CASE), "AR", "#DB2777"),
    SubjectRule(Regex("TECHNO", RegexOption.IGNORE_CASE), "TE", "#475569"),
)

private val FALLBACK_COLORS = listOf("#2563EB", "#7C3AED", "#0EA5E9", "#10B981", "#F59E0B", "#EC4899", "#6366F1", "#14B8A6")

private fun hashString(value: String): Int {
    var hash = 0
    for (ch in value) hash = (hash * 31 + ch.code) % 100000
    return hash
}

fun hexToColorInt(hex: String, fallback: String = "#2563EB"): Int {
    return try {
        Color.parseColor(if (hex.startsWith("#")) hex else "#$hex")
    } catch (_: Exception) {
        try {
            Color.parseColor(fallback)
        } catch (_: Exception) {
            Color.parseColor("#2563EB")
        }
    }
}

data class SubjectStyle(
    val short: String,
    val color: String,
    val colorInt: Int,
    val softColorInt: Int,
    val borderColorInt: Int,
)

fun getSubjectStyle(codeMatiere: String, subjectName: String = "", fallbackColor: String? = null): SubjectStyle {
    val haystack = "$codeMatiere $subjectName"
    val rule = SUBJECT_RULES.firstOrNull { it.pattern.containsMatchIn(haystack) }
    var color = rule?.color
    if (color == null && fallbackColor != null && Regex("^#[0-9a-fA-F]{6}$").matches(fallbackColor)) color = fallbackColor
    if (color == null) color = FALLBACK_COLORS[hashString(haystack) % FALLBACK_COLORS.size]

    var short = rule?.short
    if (short == null) {
        val letters = java.text.Normalizer.normalize(subjectName, java.text.Normalizer.Form.NFD)
            .replace(Regex("[\\u0300-\\u036f]"), "")
            .replace(Regex("[^A-Za-z ]"), "")
            .split(Regex("\\s+"))
            .filter { it.isNotEmpty() }
        short = (if (letters.size >= 2) "${letters[0][0]}${letters[1][0]}" else (letters.firstOrNull() ?: "MA").take(2)).uppercase()
    }

    val base = hexToColorInt(color)
    val soft = Color.argb(0x14, Color.red(base), Color.green(base), Color.blue(base))
    val border = Color.argb(0x2E, Color.red(base), Color.green(base), Color.blue(base))
    return SubjectStyle(short, color, base, soft, border)
}

/* ------------------------------------------------------------------ */
/* Notes : tons et mentions                                            */
/* ------------------------------------------------------------------ */

enum class ScoreTone { GREAT, GOOD, AVERAGE, LOW, NEUTRAL }

fun scoreTone(value: Double?, sur: Double = 20.0): ScoreTone {
    if (value == null || !value.isFinite()) return ScoreTone.NEUTRAL
    val scaled = (value / (if (sur > 0) sur else 20.0)) * 20.0
    return when {
        scaled >= 16 -> ScoreTone.GREAT
        scaled >= 13 -> ScoreTone.GOOD
        scaled >= 10 -> ScoreTone.AVERAGE
        else -> ScoreTone.LOW
    }
}

fun mentionForAverage(average: Double?): String {
    if (average == null || !average.isFinite()) return "—"
    return when {
        average >= 16 -> "Très bien"
        average >= 14 -> "Bien"
        average >= 12 -> "Assez bien"
        average >= 10 -> "Passable"
        else -> "À consolider"
    }
}

fun typeDevoirLabel(type: String): String {
    val map = mapOf(
        "CONTROLE" to "Contrôle",
        "DEVOIR SUR TABLE" to "Devoir sur table",
        "INTERROGATION ECRITE" to "Interrogation écrite",
        "INTERROGATION ORALE" to "Interrogation orale",
        "DEVOIR MAISON" to "Devoir maison",
        "EXERCICE" to "Exercice",
        "TRAVAUX PRATIQUES" to "Travaux pratiques",
        "ENSEIGNEMENTS PRATIQUES DISCIPLINAIRES" to "EPD",
    )
    return map[type.uppercase()] ?: if (type.isNotBlank()) type[0].uppercaseChar() + type.substring(1).lowercase() else "Évaluation"
}

fun partyFullName(party: MessageParty?): String {
    if (party == null) return "Inconnu"
    return listOfNotNull(party.civilite, party.particule, party.prenom, party.nom)
        .filter { it.isNotBlank() }
        .joinToString(" ")
        .trim()
        .ifEmpty { "Inconnu" }
}

fun partyInitials(party: MessageParty?): String =
    getInitials(party?.prenom ?: party?.nom ?: "?", "")

fun partyColor(party: MessageParty?): String {
    val seed = "${party?.prenom ?: ""}${party?.nom ?: ""}"
    return FALLBACK_COLORS[hashString(seed) % FALLBACK_COLORS.size]
}
