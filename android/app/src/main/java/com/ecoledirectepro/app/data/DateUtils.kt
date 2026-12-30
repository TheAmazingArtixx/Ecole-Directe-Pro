package com.ecoledirectepro.app.data

import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.time.temporal.TemporalAdjusters
import kotlin.math.abs

/**
 * Utilitaires de dates (miroir de src/lib/date.ts côté web).
 * Les dates ÉcoleDirecte sont des dates locales d'établissement.
 */

private val DAYS_LONG = listOf("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")
private val MONTHS_LONG = listOf(
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
)
private val MONTHS_SHORT = listOf(
    "janv", "févr", "mars", "avr", "mai", "juin",
    "juil", "août", "sept", "oct", "nov", "déc",
)

fun pad2(value: Int): String = value.toString().padStart(2, '0')

fun capitalize(value: String): String =
    if (value.isEmpty()) value else value[0].uppercaseChar() + value.substring(1)

fun parseLocalDate(value: String): LocalDate {
    val match = Regex("^(\\d{4})-(\\d{2})-(\\d{2})").find(value)
    if (match != null) {
        return try {
            LocalDate.of(match.groupValues[1].toInt(), match.groupValues[2].toInt(), match.groupValues[3].toInt())
        } catch (_: Exception) {
            LocalDate.now()
        }
    }
    return try {
        LocalDate.parse(value)
    } catch (_: Exception) {
        LocalDate.now()
    }
}

fun parseLocalDateTime(value: String): LocalDateTime {
    val match = Regex("^(\\d{4})-(\\d{2})-(\\d{2})(?:[ T](\\d{2}):(\\d{2}))?").find(value)
    if (match != null) {
        return try {
            val date = LocalDate.of(match.groupValues[1].toInt(), match.groupValues[2].toInt(), match.groupValues[3].toInt())
            val hour = match.groupValues[4].ifEmpty { "0" }.toInt()
            val minute = match.groupValues[5].ifEmpty { "0" }.toInt()
            date.atTime(hour, minute)
        } catch (_: Exception) {
            LocalDateTime.now()
        }
    }
    return try {
        LocalDateTime.parse(value)
    } catch (_: Exception) {
        LocalDateTime.now()
    }
}

fun toISODate(date: LocalDate): String = date.toString()

fun toLocalDateTimeString(date: LocalDateTime): String =
    "${toISODate(date.toLocalDate())} ${pad2(date.hour)}:${pad2(date.minute)}"

fun addDays(date: LocalDate, days: Long): LocalDate = date.plusDays(days)

fun addDaysISO(iso: String, days: Long): String = toISODate(parseLocalDate(iso).plusDays(days))

fun startOfWeek(date: LocalDate): LocalDate =
    date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))

fun endOfWeek(date: LocalDate): LocalDate = startOfWeek(date).plusDays(6)

fun isSameDay(a: LocalDate, b: LocalDate): Boolean = a == b

fun weekdayIndexMondayFirst(date: LocalDate): Int = date.dayOfWeek.value - 1

fun nextSchoolDay(from: LocalDate = LocalDate.now(), includeToday: Boolean = true): LocalDate {
    var cursor = if (includeToday) from else from.plusDays(1)
    for (i in 0 until 8) {
        if (cursor.dayOfWeek != DayOfWeek.SUNDAY) return cursor
        cursor = cursor.plusDays(1)
    }
    return cursor
}

fun getSchoolYear(date: LocalDate = LocalDate.now()): String {
    val year = date.year
    val start = if (date.monthValue >= 8) year else year - 1
    return "$start-${start + 1}"
}

fun formatDateLong(date: LocalDate): String {
    val day = DAYS_LONG[date.dayOfWeek.value - 1]
    return capitalize("$day ${date.dayOfMonth} ${MONTHS_LONG[date.monthValue - 1]} ${date.year}")
}

fun formatDateLongNoYear(date: LocalDate): String {
    val day = DAYS_LONG[date.dayOfWeek.value - 1]
    return capitalize("$day ${date.dayOfMonth} ${MONTHS_LONG[date.monthValue - 1]}")
}

fun formatDateShort(date: LocalDate): String = "${date.dayOfMonth} ${MONTHS_SHORT[date.monthValue - 1]}"

fun formatDateShortYear(date: LocalDate): String = "${date.dayOfMonth} ${MONTHS_SHORT[date.monthValue - 1]} ${date.year}"

fun formatDayLong(date: LocalDate): String {
    val day = DAYS_LONG[date.dayOfWeek.value - 1]
    return capitalize("$day ${date.dayOfMonth} ${MONTHS_LONG[date.monthValue - 1]}")
}

fun formatMonthShort(date: LocalDate): String = MONTHS_SHORT[date.monthValue - 1]

fun formatMonthLong(date: LocalDate): String = MONTHS_LONG[date.monthValue - 1]

fun formatTime(date: LocalDateTime): String = "${pad2(date.hour)}:${pad2(date.minute)}"

fun formatClock(date: LocalDateTime): String = "${pad2(date.hour)}:${pad2(date.minute)}"

fun formatTimeRange(start: String, end: String): String = "${start.drop(11).take(5)} – ${end.drop(11).take(5)}"

fun formatIsoTime(value: String): String = if (value.length >= 16) value.substring(11, 16) else value

fun relativeDayLabel(iso: String, today: LocalDate = LocalDate.now()): String {
    val date = parseLocalDate(iso)
    val diff = ChronoUnit.DAYS.between(today, date)
    return when {
        diff == 0L -> "Aujourd'hui"
        diff == 1L -> "Demain"
        diff == -1L -> "Hier"
        diff in 2L..6L -> formatDayLong(date)
        else -> formatDateShortYear(date)
    }
}

fun relativeDayLabelWithWeekday(iso: String, today: LocalDate = LocalDate.now()): String {
    val date = parseLocalDate(iso)
    val diff = ChronoUnit.DAYS.between(today, date)
    return when (diff) {
        0L -> "Aujourd'hui"
        1L -> "Demain"
        -1L -> "Hier"
        else -> formatDayLong(date)
    }
}

fun formatRelativeTime(value: String, now: LocalDateTime = LocalDateTime.now()): String {
    val date = parseLocalDateTime(value)
    val diffMin = ChronoUnit.MINUTES.between(date, now)
    if (diffMin in -1..0) return "à l'instant"
    if (diffMin in 1..59) return "il y a $diffMin min"
    val diffHours = (diffMin / 60.0).toLong()
    if (diffHours in 1..23 && date.toLocalDate() == now.toLocalDate()) return "il y a $diffHours h"
    val diffDays = ChronoUnit.DAYS.between(date.toLocalDate(), now.toLocalDate())
    return when {
        diffDays == 0L -> formatTime(date)
        diffDays == 1L -> "hier"
        date.year == now.year -> formatDateShort(date.toLocalDate())
        else -> formatDateShortYear(date.toLocalDate())
    }
}

fun formatMessageDate(value: String, now: LocalDateTime = LocalDateTime.now()): String {
    val date = parseLocalDateTime(value)
    if (date.toLocalDate() == now.toLocalDate()) return formatTime(date)
    val diffDays = ChronoUnit.DAYS.between(date.toLocalDate(), now.toLocalDate())
    if (diffDays in 1..6) return capitalize(DAYS_LONG[date.dayOfWeek.value - 1])
    if (date.year == now.year) return formatDateShort(date.toLocalDate())
    return formatDateShortYear(date.toLocalDate())
}

fun formatMessageDateLong(value: String): String {
    val date = parseLocalDateTime(value)
    return "${formatDayLong(date.toLocalDate())} à ${formatTime(date)}"
}

data class WeekRange(val start: String, val end: String, val days: List<LocalDate>)

fun getWeekRange(reference: LocalDate): WeekRange {
    val monday = startOfWeek(reference)
    val days = (0L..6L).map { monday.plusDays(it) }
    return WeekRange(toISODate(monday), toISODate(days[6]), days)
}

fun formatWeekRange(startISO: String, endISO: String): String {
    val start = parseLocalDate(startISO)
    val end = parseLocalDate(endISO)
    if (start.monthValue == end.monthValue && start.year == end.year) {
        return "${start.dayOfMonth} – ${end.dayOfMonth} ${formatMonthLong(end)} ${end.year}"
    }
    if (start.year == end.year) {
        return "${start.dayOfMonth} ${formatMonthLong(start)} – ${end.dayOfMonth} ${formatMonthLong(end)} ${end.year}"
    }
    return "${formatDateShortYear(start)} – ${formatDateShortYear(end)}"
}

fun minutesSinceMidnight(date: LocalDateTime): Int = date.hour * 60 + date.minute

fun humanDuration(from: LocalDateTime, to: LocalDateTime): String {
    val totalMinutes = ChronoUnit.MINUTES.between(from, to)
    if (totalMinutes < 1) return "maintenant"
    if (totalMinutes < 60) return "dans $totalMinutes min"
    val hours = totalMinutes / 60
    val minutes = totalMinutes % 60
    if (hours < 24) return if (minutes == 0L) "dans $hours h" else "dans $hours h ${pad2(minutes.toInt())}"
    val days = (hours / 24.0).toLong()
    return if (days <= 1) "demain" else "dans $days jours"
}

fun formatDisplayDate(startISO: String, endISO: String? = null): String {
    val start = parseLocalDateTime(startISO)
    val base = "le ${formatDayLong(start.toLocalDate()).lowercase()} ${start.year}"
    if (endISO == null) return base
    val end = parseLocalDateTime(endISO)
    if (start.toLocalDate() == end.toLocalDate()) {
        return "$base de ${formatClock(start)} à ${formatClock(end)}"
    }
    return "$base à ${formatTime(start)} – le ${formatDayLong(end.toLocalDate()).lowercase()} ${end.year} à ${formatTime(end)}"
}

fun formatShortDateFromISO(iso: String): String = formatDateShort(parseLocalDate(iso))

fun isoDateTimeParts(value: String): LocalDateTime = parseLocalDateTime(value)

@Suppress("unused")
private val unusedFormatter: DateTimeFormatter = DateTimeFormatter.ISO_LOCAL_DATE

@Suppress("unused")
private fun absDiff(a: Int, b: Int): Int = abs(a - b)
