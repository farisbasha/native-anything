package dev.rewriteanything.minimaltodo

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.UUID

/**
 * The to-do item of the original (Utility/ToDoItem.java). The JSON keys are the original's, so an installed
 * original's data (files/todoitems.json) opens unchanged in the port.
 */
data class ToDo(
    val text: String,
    val description: String = "",
    val hasReminder: Boolean = false,
    val date: Long? = null,
    val color: Int = 1677725,
    val id: String = UUID.randomUUID().toString(),
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("todotext", text)
        put("todoreminder", hasReminder)
        put("tododescription", description)
        if (date != null) put("tododate", date)
        put("todocolor", color)
        put("todoidentifier", id)
    }

    companion object {
        fun fromJson(o: JSONObject) = ToDo(
            text = o.getString("todotext"),
            description = o.getString("tododescription"),
            hasReminder = o.getBoolean("todoreminder"),
            date = if (o.has("tododate")) o.getLong("tododate") else null,
            color = o.getInt("todocolor"),
            id = o.getString("todoidentifier"),
        )
    }
}

/** Storage with the original's file and preference names (StoreRetrieveData, MainFragment, SettingsFragment). */
class Store(private val context: Context) {
    private val file get() = File(context.filesDir, FILENAME)

    fun load(): List<ToDo> {
        if (!file.exists()) return emptyList()
        val a = JSONArray(file.readText())
        // MainFragment.setAlarms: a reminder date that has passed is dropped when the list loads
        return List(a.length()) { ToDo.fromJson(a.getJSONObject(it)) }
            .map { if (it.hasReminder && it.date != null && it.date < System.currentTimeMillis()) it.copy(date = null) else it }
    }

    fun save(items: List<ToDo>) {
        file.writeText(JSONArray().apply { items.forEach { put(it.toJson()) } }.toString())
    }

    val dark: Boolean
        get() = context.getSharedPreferences(THEME_PREFERENCES, Context.MODE_PRIVATE)
            .getString(THEME_SAVED, LIGHTTHEME) == DARKTHEME

    fun setDark(dark: Boolean) {
        context.getSharedPreferences(THEME_PREFERENCES, Context.MODE_PRIVATE).edit()
            .putString(THEME_SAVED, if (dark) DARKTHEME else LIGHTTHEME).apply()
        context.getSharedPreferences(context.packageName + "_preferences", Context.MODE_PRIVATE).edit()
            .putBoolean(NIGHT_MODE_KEY, dark).apply()
    }

    companion object {
        const val FILENAME = "todoitems.json"
        const val THEME_PREFERENCES = "com.avjindersekhon.themepref"
        const val THEME_SAVED = "com.avjindersekhon.savedtheme"
        const val DARKTHEME = "com.avjindersekon.darktheme"
        const val LIGHTTHEME = "com.avjindersekon.lighttheme"
        const val NIGHT_MODE_KEY = "NightModePreference"
    }
}

/** SimpleDateFormat with the device's default locale and time zone, as AddToDoFragment.formatDate does. */
fun formatDate(pattern: String, millis: Long): String = SimpleDateFormat(pattern).format(Date(millis))
