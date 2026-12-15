package dev.nativeanything.driftnote

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp

// Ports of the screens under src/screens/ (first viewport; nothing typed, nothing tapped).

@Composable
private fun Title28(text: String, bottom: Int = 12) {
    val p = LocalPalette.current
    Txt(text, 28f, p.textPrimary, Modifier.fillMaxWidth().padding(start = 20.dp, end = 20.dp, top = 16.dp, bottom = bottom.dp), weight = 800, kerning = -0.6f)
}

@Composable
private fun H(text: String) { Box(Modifier.height(0.dp)) }

// ---------------------------------------------------------------- Notes

@Composable
fun NoteCard(note: Note, store: Store, onClick: () -> Unit) {
    val p = LocalPalette.current
    Box(Modifier.padding(bottom = 10.dp)) {
        CardBox(Modifier.fillMaxWidth(), radius = 14.dp, padding = 16.dp) {
            Column {
                Row(Modifier.padding(bottom = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Row(Modifier.weight(1f).padding(end = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                        if (note.isPinned) Box(Modifier.padding(end = 6.dp)) { Feather("bookmark", 13f, p.accent) }
                        Txt(note.title.ifEmpty { "Untitled Note" }, 16f, p.textPrimary, Modifier.weight(1f), weight = 700, kerning = -0.3f, maxLines = 1, family = MediumFamily)
                    }
                    SyncDot(note.isSynced, store.isOnline, 8.dp)
                }
                Txt(note.body.ifEmpty { "Empty note..." }, 14f, p.textSecondary, Modifier.fillMaxWidth().padding(bottom = 12.dp), lineHeight = 20f, maxLines = 2, family = MediumFamily)
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Txt(formatRelativeTime(note.updatedAt), 12f, p.textMuted, Modifier.weight(1f), weight = 500, family = MediumFamily)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Txt("${note.wordCount} ${if (note.wordCount == 1) "word" else "words"}", 12f, p.textMuted, family = MediumFamily)
                        if (note.versions.isNotEmpty()) {
                            Txt("v${note.versions.size}", 10f, p.accent, Modifier.background(p.accentMuted, RoundedCornerShape(6.dp)).padding(horizontal = 6.dp, vertical = 2.dp), weight = 700, family = MediumFamily)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun NotesScreen(store: Store, open: (String) -> Unit) {
    val p = LocalPalette.current
    val pinned = store.notes.filter { it.isPinned }
    val rest = store.notes.filter { !it.isPinned }
    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize()) {
            Column(Modifier.background(p.surface)) {
                Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Txt("Driftnote", 22f, p.textPrimary, weight = 800, kerning = -0.5f)
                        Txt("${store.notes.size} ${if (store.notes.size == 1) "Note" else "Notes"}", 12f, p.textMuted, Modifier.padding(top = 2.dp), weight = 500)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(44.dp).border(1.dp, p.surfaceBorder, RoundedCornerShape(12.dp)), contentAlignment = Alignment.Center) {
                            Feather("grid", 18f, p.textPrimary)
                        }
                        Row(Modifier.height(36.dp).background(p.surfaceBorder, RoundedCornerShape(12.dp)).padding(horizontal = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                            SyncDot(store.syncStatus == "Synced", store.isOnline, 7.dp)
                            Txt(store.syncStatus, 12f, p.textSecondary, Modifier.padding(start = 6.dp), weight = 600)
                        }
                    }
                }
                Hairline(p.surfaceBorder)
            }
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(16.dp)) {
                if (pinned.isNotEmpty()) {
                    Row(Modifier.padding(bottom = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                        Feather("bookmark", 14f, p.accent)
                        Txt("PINNED (${pinned.size})", 13f, p.accent, weight = 700, kerning = 0.3f)
                    }
                    pinned.forEach { NoteCard(it, store) { open("/editor?id=${it.id}") } }
                    if (rest.isNotEmpty()) Txt("NOTES", 13f, p.textMuted, Modifier.padding(top = 16.dp, bottom = 8.dp), weight = 700, kerning = 0.3f)
                }
                rest.forEach { NoteCard(it, store) { open("/editor?id=${it.id}") } }
            }
        }
        Box(
            Modifier.align(Alignment.BottomEnd).padding(end = 20.dp, bottom = 24.dp).size(56.dp)
                .shadow(6.dp, CircleShape).background(p.accent, CircleShape),
            contentAlignment = Alignment.Center,
        ) { Feather("plus", 24f, Color.White) }
    }
}

// ---------------------------------------------------------------- Search

@Composable
fun SearchScreen(store: Store) {
    val p = LocalPalette.current
    val filters = listOf("All", "Synced", "Pending", "Offline")
    Column(Modifier.fillMaxSize()) {
        Title28("Search", 10)
        Row(
            Modifier.padding(horizontal = 16.dp).padding(bottom = 12.dp).fillMaxWidth().height(48.dp)
                .background(p.surface, RoundedCornerShape(12.dp)).border(1.dp, p.surfaceBorder, RoundedCornerShape(12.dp)).padding(horizontal = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(Modifier.padding(end = 8.dp)) { Feather("search", 18f, p.textMuted) }
            Txt("Search titles or content...", 15f, p.textMuted, Modifier.weight(1f))
        }
        Row(Modifier.padding(horizontal = 16.dp).padding(bottom = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            filters.forEach { f ->
                val sel = f == "All"
                Box(
                    Modifier.height(36.dp).background(if (sel) p.accent else p.surface, RoundedCornerShape(18.dp))
                        .border(1.dp, if (sel) p.accent else p.surfaceBorder, RoundedCornerShape(18.dp)).padding(horizontal = 14.dp),
                    contentAlignment = Alignment.Center,
                ) { Txt(f, 13f, if (sel) Color.White else p.textSecondary, weight = 600) }
            }
        }
        if (store.recentSearches.isNotEmpty()) {
            Column(Modifier.padding(horizontal = 16.dp).padding(bottom = 16.dp)) {
                Row(Modifier.fillMaxWidth().padding(bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Txt("RECENT SEARCHES", 13f, p.textMuted, Modifier.weight(1f), weight = 700, kerning = 0.3f)
                    Box(Modifier.heightIn(min = 32.dp), contentAlignment = Alignment.CenterStart) { Txt("Clear", 13f, p.accent, weight = 600) }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    store.recentSearches.forEach { s ->
                        Row(
                            Modifier.height(34.dp).background(p.surface, RoundedCornerShape(17.dp)).border(1.dp, p.surfaceBorder, RoundedCornerShape(17.dp)).padding(horizontal = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Box(Modifier.padding(end = 6.dp)) { Feather("clock", 12f, p.textMuted) }
                            Txt(s, 13f, p.textSecondary, weight = 500)
                        }
                    }
                }
            }
        }
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            store.notes.forEach { n ->
                CardBox(Modifier.fillMaxWidth(), radius = 12.dp, padding = 14.dp) {
                    Column {
                        Row(Modifier.padding(bottom = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                            Txt(n.title.ifEmpty { "Untitled Note" }, 16f, p.textPrimary, Modifier.weight(1f).padding(end = 8.dp), weight = 700, maxLines = 1)
                            SyncDot(n.isSynced, store.isOnline, 7.dp)
                        }
                        Txt(n.body.ifEmpty { "Empty note..." }, 14f, p.textSecondary, Modifier.fillMaxWidth(), lineHeight = 20f, maxLines = 2)
                    }
                }
            }
        }
    }
}

// ---------------------------------------------------------------- Sync

@Composable
fun SyncScreen(store: Store) {
    val p = LocalPalette.current
    val unsynced = store.unsynced
    val online = store.isOnline
    val tone = if (!online) p.offline else if (unsynced.isNotEmpty()) p.pending else p.accent
    val toneBg = if (!online) p.offlineMuted else if (unsynced.isNotEmpty()) p.pendingMuted else p.accentMuted
    Column(Modifier.fillMaxSize()) {
        Title28("Sync Status")
        Column(
            Modifier.padding(horizontal = 20.dp).padding(bottom = 16.dp).fillMaxWidth()
                .background(toneBg, RoundedCornerShape(16.dp)).border(1.dp, tone, RoundedCornerShape(16.dp)).padding(18.dp),
        ) {
            Row(Modifier.padding(bottom = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.padding(end = 8.dp)) { Feather(if (online) "wifi" else "wifi-off", 16f, tone) }
                Txt(if (!online) "Device Offline" else if (unsynced.isNotEmpty()) "Pending Synchronization" else "All Notes Synced", 16f, tone, weight = 700)
            }
            Txt(
                if (!online) "Your edits are saved locally to SQLite and queued."
                else if (unsynced.isNotEmpty()) "${unsynced.size} note(s) waiting to sync." else "Your local database is fully up to date.",
                14f, p.textSecondary, Modifier.fillMaxWidth().padding(bottom = 8.dp), lineHeight = 20f,
            )
        }
        Row(
            Modifier.padding(horizontal = 20.dp).padding(bottom = 20.dp).fillMaxWidth().height(52.dp)
                .background(if (online) p.accent else p.surfaceBorder, RoundedCornerShape(14.dp)),
            horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(Modifier.padding(end = 8.dp)) { Feather("refresh-cw", 16f, if (online) Color.White else p.textMuted) }
            Txt("Sync Now", 16f, if (online) Color.White else p.textMuted, weight = 700)
        }
        Txt("PENDING QUEUE (${unsynced.size})", 13f, p.textPrimary, Modifier.fillMaxWidth().padding(horizontal = 20.dp).padding(bottom = 12.dp), weight = 700, kerning = 0.3f)
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 20.dp)) {
            if (unsynced.isEmpty()) {
                Column(Modifier.fillMaxWidth().padding(vertical = 48.dp, horizontal = 32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Box(Modifier.size(56.dp).background(p.surfaceBorder, CircleShape), contentAlignment = Alignment.Center) { Feather("check", 24f, p.synced) }
                    Txt("Queue is Empty", 17f, p.textPrimary, Modifier.padding(top = 12.dp, bottom = 4.dp), weight = 700)
                    Txt("No unsynced edits pending. Everything is safely backed up.", 13f, p.textMuted, lineHeight = 18f, align = TextAlign.Center)
                }
            }
            unsynced.forEach { n ->
                Row(
                    Modifier.padding(bottom = 10.dp).fillMaxWidth().background(p.surface, RoundedCornerShape(14.dp))
                        .border(1.dp, p.surfaceBorder, RoundedCornerShape(14.dp)).padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f).padding(end = 12.dp)) {
                        Row(Modifier.padding(bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                            SyncDot(false, online, 8.dp)
                            Txt(n.title.ifEmpty { "Untitled Note" }, 15f, p.textPrimary, Modifier.weight(1f), weight = 700, maxLines = 1)
                        }
                        Txt("Updated ${formatRelativeTime(n.updatedAt)}", 12f, p.textMuted)
                    }
                    Row(
                        Modifier.heightIn(min = 44.dp).background(if (online) p.accent else p.surfaceBorder, RoundedCornerShape(10.dp)).padding(horizontal = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(Modifier.padding(end = 6.dp)) { Feather("refresh-cw", 14f, if (online) Color.White else p.textMuted) }
                        Txt("Retry", 13f, if (online) Color.White else p.textMuted, weight = 700)
                    }
                }
            }
        }
    }
}

// ---------------------------------------------------------------- Settings

@Composable
private fun SectionTitle(text: String) {
    val p = LocalPalette.current
    Txt(text, 12f, p.textMuted, Modifier.padding(start = 4.dp, end = 4.dp, top = 18.dp, bottom = 6.dp), weight = 700, kerning = 0.8f)
}

@Composable
private fun SettingsRow(icon: String, title: String, sub: String, on: Boolean) {
    val p = LocalPalette.current
    Row(Modifier.fillMaxWidth().heightIn(min = 44.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.padding(end = 10.dp)) { Feather(icon, 18f, p.accent) }
        Column(Modifier.weight(1f)) {
            Txt(title, 15f, p.textPrimary, weight = 600)
            Txt(sub, 12f, p.textMuted, Modifier.padding(top = 2.dp))
        }
        RNSwitch(on, p.accent, p.surfaceBorder)
    }
}

@Composable
private fun ActionRow(icon: String, label: String, color: Color, sub: String? = null, chevron: Boolean = false) {
    val p = LocalPalette.current
    Row(Modifier.fillMaxWidth().heightIn(min = 44.dp), verticalAlignment = Alignment.CenterVertically) {
        Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.padding(end = 10.dp)) { Feather(icon, 16f, color) }
            Column {
                Txt(label, 15f, color, weight = 600)
                if (sub != null) Txt(sub, 12f, p.textMuted, Modifier.padding(top = 2.dp))
            }
        }
        if (chevron) Feather("chevron-right", 18f, p.textMuted)
    }
}

@Composable
private fun InfoRow(label: String, value: String, valueColor: Color) {
    val p = LocalPalette.current
    Row(Modifier.fillMaxWidth().heightIn(min = 36.dp), verticalAlignment = Alignment.CenterVertically) {
        Txt(label, 14f, p.textSecondary, Modifier.weight(1f))
        Txt(value, 15f, valueColor, weight = 700)
    }
}

@Composable
private fun Divider12() { val p = LocalPalette.current; Box(Modifier.padding(vertical = 12.dp)) { Hairline(p.surfaceBorder) } }

@Composable
fun SettingsScreen(store: Store) {
    val p = LocalPalette.current
    val dark = store.themeMode == "dark"
    Column(Modifier.fillMaxSize()) {
        Title28("Settings")
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(bottom = 100.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            SectionTitle("ACCOUNT")
            CardBox(Modifier.fillMaxWidth()) {
                Column {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.padding(end = 12.dp).size(44.dp).background(p.accentMuted, CircleShape), contentAlignment = Alignment.Center) {
                            Txt((store.user?.name?.firstOrNull() ?: 'G').uppercase(), 18f, p.accent, weight = 800)
                        }
                        Column(Modifier.weight(1f)) {
                            Txt(store.user?.name ?: "Guest User", 16f, p.textPrimary, weight = 700)
                            Txt(store.user?.email ?: "guest@local.driftnote", 13f, p.textMuted, Modifier.padding(top = 2.dp))
                        }
                    }
                    Divider12()
                    ActionRow("log-out", "Sign Out", p.danger)
                }
            }
            SectionTitle("APPEARANCE")
            CardBox(Modifier.fillMaxWidth()) { SettingsRow(if (dark) "moon" else "sun", "Dark Mode", if (dark) "Dark theme active" else "Light theme active", dark) }
            SectionTitle("FEEDBACK & HAPTICS")
            CardBox(Modifier.fillMaxWidth()) { SettingsRow("smartphone", "Haptic Feedback", "Vibrate on save, delete, and sync events", store.haptics) }
            SectionTitle("SYNCHRONIZATION")
            CardBox(Modifier.fillMaxWidth()) {
                Column {
                    SettingsRow("refresh-cw", "Auto-Sync Edits", "Push offline queue automatically when online", store.autoSync)
                    Divider12()
                    SettingsRow("wifi", "Wi-Fi Only Sync", "Restrict background sync to Wi-Fi", store.wifiOnly)
                }
            }
            SectionTitle("DATA & TRASH")
            CardBox(Modifier.fillMaxWidth()) {
                Column {
                    InfoRow("Active Notes (SQLite)", "${store.notes.size}", p.accent)
                    Divider12()
                    InfoRow("Pending Queue Edits", "${store.unsynced.size}", p.pending)
                    Divider12()
                    ActionRow("trash-2", "Trash (${store.trash.size})", p.textPrimary, chevron = true)
                    Divider12()
                    ActionRow("trash", "Empty Trash", p.danger)
                    Divider12()
                    ActionRow("alert-triangle", "Move All Active Notes to Trash", p.danger)
                }
            }
            SectionTitle("DEMOS & TESTING")
            CardBox(Modifier.fillMaxWidth()) {
                Column {
                    ActionRow("git-merge", "Simulate Sync Conflict", p.accent, "Test the 3-way resolution modal", true)
                    Divider12()
                    ActionRow("book-open", "Replay Onboarding Guide", p.accent, chevron = true)
                }
            }
            SectionTitle("ABOUT")
            CardBox(Modifier.fillMaxWidth()) {
                Column {
                    Row(Modifier.fillMaxWidth().padding(bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Txt("Driftnote", 15f, p.textPrimary, Modifier.weight(1f), weight = 600)
                        Txt("v1.0.0", 12f, p.textMuted)
                    }
                    Txt("Local-first note-taking application inspired by Bear and Apple Notes. Built with React Native, TypeScript strict mode, and on-device SQLite persistence.", 13f, p.textSecondary, Modifier.fillMaxWidth(), lineHeight = 19f)
                }
            }
        }
    }
}

// ---------------------------------------------------------------- Nav bar (trash, history)

@Composable
fun NavBar(back: String, title: String, backSize: Float = 15f, backWeight: Int = 500, trailing: @Composable () -> Unit = { Box(Modifier.size(44.dp)) }) {
    val p = LocalPalette.current
    Column(Modifier.background(p.surface)) {
        Row(Modifier.fillMaxWidth().height(56.dp).padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
            Row(Modifier.heightIn(min = 44.dp).widthIn(min = 44.dp), verticalAlignment = Alignment.CenterVertically) {
                Feather("chevron-left", 22f, p.textPrimary)
                Txt(back, backSize, p.textPrimary, Modifier.padding(start = 4.dp), weight = backWeight)
            }
            Box(Modifier.weight(1f), contentAlignment = Alignment.Center) { Txt(title, 17f, p.textPrimary, weight = 700) }
            trailing()
        }
        Hairline(p.surfaceBorder)
    }
}

// ---------------------------------------------------------------- Trash

@Composable
fun TrashScreen(store: Store) {
    val p = LocalPalette.current
    Column(Modifier.fillMaxSize()) {
        NavBar("Back", "Trash", trailing = {
            Box(Modifier.heightIn(min = 44.dp).widthIn(min = 44.dp), contentAlignment = Alignment.CenterEnd) {
                Txt("Empty", 15f, p.danger, Modifier.then(if (store.trash.isEmpty()) Modifier else Modifier), weight = 600)
            }
        })
        if (store.trash.isEmpty()) {
            Column(Modifier.fillMaxSize().padding(horizontal = 32.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                Box(Modifier.size(64.dp).background(p.surfaceBorder, CircleShape), contentAlignment = Alignment.Center) { Feather("trash-2", 28f, p.textMuted) }
                Txt("Trash is Empty", 18f, p.textPrimary, Modifier.padding(top = 16.dp, bottom = 8.dp), weight = 700)
                Txt("Notes you delete will appear here before permanent removal.", 14f, p.textMuted, lineHeight = 20f, align = TextAlign.Center)
            }
        } else {
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                store.trash.forEach { n ->
                    CardBox(Modifier.fillMaxWidth(), radius = 12.dp, padding = 16.dp) {
                        Column {
                            Row(Modifier.padding(bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                                Txt(n.title.ifEmpty { "Untitled Note" }, 16f, p.textPrimary, Modifier.weight(1f).padding(end = 8.dp), weight = 700, maxLines = 1)
                                Txt(formatTrashDate(n.updatedAt), 12f, p.textMuted)
                            }
                            if (n.body.isNotEmpty()) Txt(n.body, 14f, p.textSecondary, Modifier.fillMaxWidth().padding(bottom = 12.dp), lineHeight = 20f, maxLines = 2)
                            Hairline(p.surfaceBorder)
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(16.dp, Alignment.End)) {
                                Row(Modifier.heightIn(min = 44.dp).padding(horizontal = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Feather("rotate-ccw", 14f, p.accent); Txt("Restore", 13f, p.accent, weight = 600)
                                }
                                Row(Modifier.heightIn(min = 44.dp).padding(horizontal = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Feather("trash-2", 14f, p.danger); Txt("Delete Permanently", 13f, p.danger, weight = 600)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

// ---------------------------------------------------------------- History

@Composable
fun HistoryScreen(store: Store, id: String) {
    val p = LocalPalette.current
    val note = store.notes.firstOrNull { it.id == id }
    val versions = note?.versions ?: emptyList()
    Column(Modifier.fillMaxSize()) {
        NavBar("Editor", "Version History", backSize = 15f, backWeight = 600)
        Column(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 14.dp)) {
            Txt(note?.title?.ifEmpty { "Untitled Note" } ?: "Untitled Note", 20f, p.textPrimary, Modifier.fillMaxWidth().padding(bottom = 4.dp), weight = 800, kerning = -0.4f, maxLines = 1)
            Txt("${versions.size} immutable snapshot(s) in local SQLite", 13f, p.textMuted, weight = 500)
        }
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(bottom = 40.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            versions.forEachIndexed { i, v ->
                val cur = i == 0
                CardBox(Modifier.fillMaxWidth(), radius = 14.dp, padding = 16.dp) {
                    Column {
                        Row(Modifier.fillMaxWidth().padding(bottom = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                            Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                Txt(if (cur) "Current" else "v${versions.size - i}", 11f, if (cur) p.accent else p.textSecondary,
                                    Modifier.background(if (cur) p.accentMuted else p.surfaceBorder, RoundedCornerShape(6.dp)).padding(horizontal = 8.dp, vertical = 3.dp), weight = 700)
                                Txt(formatRelativeTime(v.timestamp), 12f, p.textMuted, weight = 500)
                            }
                            Row(Modifier.heightIn(min = 44.dp).widthIn(min = 44.dp), horizontalArrangement = Arrangement.End, verticalAlignment = Alignment.CenterVertically) {
                                Box(Modifier.padding(end = 4.dp)) { Feather("eye", 14f, p.accent) }
                                Txt("Preview", 13f, p.accent, weight = 600)
                            }
                        }
                        Txt(v.title.ifEmpty { "Untitled Snapshot" }, 16f, p.textPrimary, Modifier.fillMaxWidth().padding(bottom = 6.dp), weight = 700, maxLines = 1)
                        Txt(v.body.ifEmpty { "Empty content" }, 14f, p.textSecondary, Modifier.fillMaxWidth().padding(bottom = 12.dp), lineHeight = 20f, maxLines = 2)
                        Hairline(p.surfaceBorder)
                        Row(
                            Modifier.padding(top = 12.dp).fillMaxWidth().height(40.dp).background(p.accentMuted, RoundedCornerShape(10.dp)),
                            horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Box(Modifier.padding(end = 6.dp)) { Feather("rotate-ccw", 14f, p.accent) }
                            Txt("Restore this snapshot", 13f, p.accent, weight = 700)
                        }
                    }
                }
            }
        }
    }
}

// ---------------------------------------------------------------- Editor

@Composable
fun EditorScreen(store: Store, id: String?) {
    val p = LocalPalette.current
    val note = store.notes.firstOrNull { it.id == id }
    val status = if (!store.isOnline) "Offline" else if (note?.isSynced == true) "Synced" else "Saved locally"
    val synced = status == "Synced"; val offline = status == "Offline"
    val pillBg = if (offline) p.offlineMuted else if (!synced) p.pendingMuted else p.accentMuted
    val pillFg = if (offline) p.offline else if (!synced) p.pending else p.accent
    val body = note?.body ?: ""
    val words = if (body.isBlank()) 0 else body.trim().split(Regex("\\s+")).size
    Column(Modifier.fillMaxSize()) {
        Column(Modifier.background(p.surface)) {
            Row(Modifier.fillMaxWidth().height(56.dp).padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                Row(Modifier.heightIn(min = 44.dp).widthIn(min = 44.dp), verticalAlignment = Alignment.CenterVertically) {
                    Feather("chevron-left", 22f, p.textPrimary)
                    Txt("Notes", 16f, p.textPrimary, Modifier.padding(start = 2.dp), weight = 600)
                }
                Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
                    Row(Modifier.background(pillBg, RoundedCornerShape(12.dp)).padding(horizontal = 10.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                        SyncDot(synced, !offline, 7.dp)
                        Txt(status, 12f, pillFg, weight = 600)
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Box(Modifier.size(44.dp), contentAlignment = Alignment.Center) { Feather("bookmark", 18f, if (note?.isPinned == true) p.accent else p.textMuted) }
                    Box(Modifier.size(44.dp), contentAlignment = Alignment.Center) { Feather("clock", 18f, p.textSecondary) }
                    Box(Modifier.size(44.dp), contentAlignment = Alignment.Center) { Feather("trash-2", 18f, p.danger) }
                }
            }
            Hairline(p.surfaceBorder)
        }
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(start = 20.dp, end = 20.dp, top = 16.dp, bottom = 40.dp)) {
            Txt(note?.title ?: "", 26f, p.textPrimary, Modifier.fillMaxWidth().padding(vertical = 8.dp).padding(bottom = 8.dp), weight = 800, kerning = -0.6f)
            Txt(body, 16f, p.textSecondary, Modifier.fillMaxWidth().heightIn(min = 300.dp).padding(top = 8.dp), lineHeight = 26f)
        }
        Column(Modifier.background(p.surface)) {
            Hairline(p.surfaceBorder)
            Row(Modifier.fillMaxWidth().height(48.dp).padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                listOf("bold", "italic", "H1", "H2", "check-square", "list", "”", "code", "minus").forEach { t ->
                    Box(Modifier.size(44.dp), contentAlignment = Alignment.Center) {
                        when (t) {
                            "H1", "H2" -> Txt(t, 14f, p.textPrimary, weight = 800)
                            "”" -> Txt(t, 18f, p.textPrimary, weight = 800)
                            else -> Feather(t, 18f, p.textPrimary)
                        }
                    }
                }
            }
        }
        Column(Modifier.background(p.surface)) {
            Hairline(p.surfaceBorder)
            Row(Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                Txt("$words ${if (words == 1) "word" else "words"} · ${body.length} chars", 12f, p.textMuted, Modifier.weight(1f), weight = 500)
                Txt("Local SQLite", 12f, p.textMuted, weight = 500)
            }
        }
    }
}
