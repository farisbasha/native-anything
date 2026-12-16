package dev.rewriteanything.streakly

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate

// Port of src/lib/types.ts, dates.ts and habit-utils.ts. Stored JSON keeps the RN shape
// (`habits-app/v1`), so the same fixture feeds both apps.

data class Reminder(val enabled: Boolean, val times: List<Pair<Int, Int>>)

data class Habit(
    val id: String,
    val name: String,
    val description: String,
    val icon: String,
    val color: String,
    /** null = daily, else the weekdays (JS getDay(): 0 = Sunday). */
    val days: List<Int>?,
    val reminder: Reminder,
    val createdAt: String,
)

enum class DayState { Done, Missed, Pending, Off, Future, Before }

val WeekOrder = listOf(1, 2, 3, 4, 5, 6, 0)
val AllDays = listOf(0, 1, 2, 3, 4, 5, 6)
val WeekdayLetter = listOf("S", "M", "T", "W", "T", "F", "S")
val WeekdayShort = listOf("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat")
val Months = listOf(
    "January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
    "November", "December",
)

/** JS `getDay()`: 0 = Sunday. */
fun LocalDate.jsDay(): Int = dayOfWeek.value % 7
fun pad2(n: Int) = n.toString().padStart(2, '0')
fun LocalDate.key() = "$year-${pad2(monthValue)}-${pad2(dayOfMonth)}"
fun startOfWeek(d: LocalDate): LocalDate = d.minusDays(((d.jsDay() + 6) % 7).toLong())
fun formatTime(h: Int, m: Int) = "${pad2(h)}:${pad2(m)}"

fun describeDays(days: List<Int>): String {
    if (days.size == 7) return "Every day"
    if (days.isEmpty()) return "No days"
    val sorted = WeekOrder.filter { it in days }
    if (sorted.size == 5 && 0 !in days && 6 !in days) return "Weekdays"
    if (sorted.size == 2 && 0 in days && 6 in days) return "Weekends"
    return sorted.joinToString(", ") { WeekdayShort[it] }
}

fun Habit.habitDays(): List<Int> = days ?: AllDays
fun Habit.describeFrequency() = describeDays(habitDays())

typealias HabitLog = Map<String, String>

fun dayState(h: Habit, log: HabitLog, key: String, today: String): DayState {
    if (key < h.createdAt) return DayState.Before
    if (key > today) return DayState.Future
    when (log[key]) {
        "done" -> return DayState.Done
        "missed" -> return DayState.Missed
    }
    if (LocalDate.parse(key).jsDay() !in h.habitDays()) return DayState.Off
    return if (key == today) DayState.Pending else DayState.Missed
}

fun isDue(s: DayState) = s == DayState.Done || s == DayState.Pending || s == DayState.Missed

fun streakSubtitle(h: Habit, streak: Int) =
    if (streak > 0) "🔥 $streak day streak" else h.description.ifEmpty { "Start your streak today" }

fun currentStreak(h: Habit, log: HabitLog, today: String): Int {
    var streak = 0
    var d = LocalDate.parse(today)
    while (true) {
        when (dayState(h, log, d.key(), today)) {
            DayState.Done -> streak++
            DayState.Missed, DayState.Before -> return streak
            else -> {}
        }
        d = d.minusDays(1)
    }
}

data class Stats(val current: Int, val best: Int, val rate: Double)

fun getStats(h: Habit, log: HabitLog, today: String): Stats {
    var run = 0; var best = 0; var done = 0; var missed = 0
    var d = LocalDate.parse(h.createdAt)
    val end = LocalDate.parse(today)
    while (!d.isAfter(end)) {
        when (dayState(h, log, d.key(), today)) {
            DayState.Done -> { run++; done++; best = maxOf(best, run) }
            DayState.Missed -> { run = 0; missed++ }
            else -> {}
        }
        d = d.plusDays(1)
    }
    return Stats(run, best, if (done + missed == 0) 0.0 else done.toDouble() / (done + missed))
}

data class WeekBucket(val start: LocalDate, val rate: Double?)

fun weeklyRates(h: Habit, log: HabitLog, today: String, weeks: Int): List<WeekBucket> {
    val thisWeek = startOfWeek(LocalDate.parse(today))
    return (weeks - 1 downTo 0).map { w ->
        val start = thisWeek.minusDays(7L * w)
        var done = 0; var total = 0
        for (i in 0 until 7) {
            when (dayState(h, log, start.plusDays(i.toLong()).key(), today)) {
                DayState.Done -> { done++; total++ }
                DayState.Missed -> total++
                else -> {}
            }
        }
        WeekBucket(start, if (total == 0) null else done.toDouble() / total)
    }
}

// ── storage: files/habits.json, same shape as the RN store ───────────────────────────────────

data class Data(val habits: List<Habit>, val logs: Map<String, HabitLog>)

fun parseData(text: String?): Data {
    if (text.isNullOrBlank()) return Data(emptyList(), emptyMap())
    val root = JSONObject(text)
    val habits = root.getJSONArray("habits").objects().map { o ->
        val f = o.getJSONObject("frequency")
        val r = o.getJSONObject("reminder")
        Habit(
            id = o.getString("id"),
            name = o.getString("name"),
            description = o.optString("description", ""),
            icon = o.getString("icon"),
            color = o.getString("color"),
            days = if (f.getString("type") == "weekly") f.getJSONArray("days").ints() else null,
            reminder = Reminder(
                r.getBoolean("enabled"),
                r.getJSONArray("times").objects().map { it.getInt("hour") to it.getInt("minute") },
            ),
            createdAt = o.getString("createdAt"),
        )
    }
    val logsObj = root.optJSONObject("logs") ?: JSONObject()
    val logs = logsObj.keys().asSequence().associateWith { id ->
        val l = logsObj.getJSONObject(id)
        l.keys().asSequence().associateWith { l.getString(it) }
    }
    return Data(habits, logs)
}

private fun JSONArray.objects(): List<JSONObject> = (0 until length()).map { getJSONObject(it) }
private fun JSONArray.ints(): List<Int> = (0 until length()).map { getInt(it) }
