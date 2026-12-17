package dev.rewriteanything.driftnote

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.time.Instant
import java.util.Date
import java.util.Locale

// Port of src/types/note.ts, src/store/*, src/services/{db,network,storage}.ts.
// The original keeps notes in expo-sqlite and settings/auth in AsyncStorage; the port keeps the same fields as
// JSON in the app files dir (notes.json, settings.json, auth.json). Sync is a local stub in both.

data class NoteVersion(val id: String, val title: String, val body: String, val timestamp: String)

data class Note(
    val id: String, val title: String, val body: String, val createdAt: String, val updatedAt: String,
    val isSynced: Boolean, val isDeleted: Boolean, val isPinned: Boolean, val versions: List<NoteVersion>,
) {
    val wordCount: Int get() = if (body.isBlank()) 0 else body.trim().split(Regex("\\s+")).size
}

class UserProfile(val name: String, val email: String)

/** NoteCard.formatRelativeTime */
fun formatRelativeTime(iso: String, now: Long = System.currentTimeMillis()): String {
    val t = try { Instant.parse(iso).toEpochMilli() } catch (e: Exception) { return iso }
    val secs = (now - t) / 1000
    if (secs < 60) return "just now"
    val mins = secs / 60
    if (mins < 60) return "${mins}m ago"
    val hours = mins / 60
    if (hours < 24) return "${hours}h ago"
    val days = hours / 24
    if (days < 7) return "${days}d ago"
    return java.text.DateFormat.getDateInstance(java.text.DateFormat.MEDIUM, Locale.getDefault()).format(Date(t)).replace(Regex(",?\\s*\\d{4}$"), "")
}

fun formatTrashDate(iso: String): String = try {
    java.text.DateFormat.getDateInstance(java.text.DateFormat.MEDIUM, Locale.getDefault()).format(Date(Instant.parse(iso).toEpochMilli()))
} catch (e: Exception) { "" }

class Store(context: Context) {
    var notes: List<Note> = emptyList()
    var trash: List<Note> = emptyList()
    var themeMode by mutableStateOf("light")
    var autoSync by mutableStateOf(true)
    var wifiOnly by mutableStateOf(false)
    var haptics by mutableStateOf(true)
    var recentSearches: List<String> = emptyList()
    var user: UserProfile? = null
    val isOnline = true

    val unsynced get() = notes.filter { !it.isSynced }
    val syncStatus get() = if (!isOnline) "Offline" else if (unsynced.isEmpty()) "Synced" else "Pending sync"

    init {
        val dir = context.filesDir
        fun read(name: String): String? = File(dir, name).takeIf { it.exists() }?.readText()
        read("notes.json")?.let { raw ->
            val arr = JSONArray(raw)
            val all = (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                val vs = o.getJSONArray("version_history")
                Note(
                    o.getString("id"), o.getString("title"), o.getString("body"), o.getString("created_at"),
                    o.getString("updated_at"), o.getBoolean("is_synced"), o.getBoolean("is_deleted"), o.getBoolean("is_pinned"),
                    (0 until vs.length()).map { j ->
                        val v = vs.getJSONObject(j)
                        NoteVersion(v.getString("id"), v.getString("title"), v.getString("body"), v.getString("timestamp"))
                    },
                )
            }
            notes = all.filter { !it.isDeleted }.sortedWith(compareByDescending<Note> { it.isPinned }.thenByDescending { it.updatedAt })
            trash = all.filter { it.isDeleted }.sortedByDescending { it.updatedAt }
        }
        read("settings.json")?.let {
            val o = JSONObject(it)
            themeMode = o.optString("themeMode", "light")
            autoSync = o.optBoolean("autoSyncEnabled", true)
            wifiOnly = o.optBoolean("wifiOnlyEnabled", false)
            haptics = o.optBoolean("hapticsEnabled", true)
            val rs = o.optJSONArray("recentSearches")
            recentSearches = if (rs == null) emptyList() else (0 until rs.length()).map { i -> rs.getString(i) }
        }
        read("auth.json")?.let { val o = JSONObject(it); user = UserProfile(o.getString("name"), o.getString("email")) }
    }
}
