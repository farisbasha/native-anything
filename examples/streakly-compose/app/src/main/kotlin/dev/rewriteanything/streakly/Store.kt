package dev.rewriteanything.streakly

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import org.json.JSONObject
import java.io.File
import java.time.LocalDate

/**
 * Habits + settings, persisted as JSON in the app's files dir (habits.json, settings.json), in
 * the same shape the RN app keeps in expo-sqlite's kv-store, so one fixture feeds both apps.
 */
class Store(context: Context) {
    private val habitsFile = File(context.filesDir, "habits.json")
    private val settingsFile = File(context.filesDir, "settings.json")

    var data by mutableStateOf(parseData(habitsFile.takeIf { it.exists() }?.readText()))
        private set
    var themePref by mutableStateOf(
        runCatching { JSONObject(settingsFile.readText()).optString("theme", "system") }.getOrDefault("system"),
    )
        private set
    var reminders by mutableStateOf(
        runCatching { JSONObject(settingsFile.readText()).optBoolean("reminders", true) }.getOrDefault(true),
    )
        private set

    val today: String get() = LocalDate.now().key()

    fun habit(id: String) = data.habits.firstOrNull { it.id == id }
    fun log(id: String): HabitLog = data.logs[id] ?: emptyMap()

    fun setStatus(id: String, key: String, status: String?) {
        val log = log(id).toMutableMap()
        if (status == null) log.remove(key) else log[key] = status
        data = data.copy(logs = data.logs + (id to log))
        save()
    }

    fun save(
        existing: Habit?, name: String, description: String, icon: String, color: String,
        days: List<Int>?, remindersOn: Boolean, times: List<Pair<Int, Int>>,
    ) {
        val h = Habit(
            id = existing?.id ?: java.lang.Long.toString(System.currentTimeMillis(), 36),
            name = name, description = description, icon = icon, color = color, days = days,
            reminder = Reminder(remindersOn, times), createdAt = existing?.createdAt ?: today,
        )
        data = data.copy(habits = if (existing == null) data.habits + h else data.habits.map { if (it.id == h.id) h else it })
        save()
    }

    fun delete(id: String) {
        data = Data(data.habits.filter { it.id != id }, data.logs - id)
        save()
    }

    fun setTheme(pref: String) {
        themePref = pref
        saveSettings()
    }

    fun updateReminders(on: Boolean) {
        reminders = on
        saveSettings()
    }

    private fun save() {
        val habits = org.json.JSONArray()
        data.habits.forEach { h ->
            habits.put(
                JSONObject().put("id", h.id).put("name", h.name).put("description", h.description)
                    .put("icon", h.icon).put("color", h.color)
                    .put(
                        "frequency",
                        if (h.days == null) JSONObject().put("type", "daily")
                        else JSONObject().put("type", "weekly").put("days", org.json.JSONArray(h.days)),
                    )
                    .put(
                        "reminder",
                        JSONObject().put("enabled", h.reminder.enabled).put(
                            "times",
                            org.json.JSONArray(h.reminder.times.map { JSONObject().put("hour", it.first).put("minute", it.second) }),
                        ),
                    )
                    .put("createdAt", h.createdAt).put("notificationIds", org.json.JSONArray()),
            )
        }
        val logs = JSONObject()
        data.logs.forEach { (id, l) -> logs.put(id, JSONObject(l)) }
        habitsFile.writeText(JSONObject().put("habits", habits).put("logs", logs).toString())
    }

    private fun saveSettings() {
        settingsFile.writeText(JSONObject().put("theme", themePref).put("reminders", reminders).toString())
    }
}
