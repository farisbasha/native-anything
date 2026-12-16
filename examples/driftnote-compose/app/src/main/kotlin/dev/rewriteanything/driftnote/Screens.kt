package dev.rewriteanything.driftnote

import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp

// Ports of the screens under src/screens/ (first viewport; nothing typed, nothing tapped).
// Layout is RNView (Yoga float sizes, pixel snapping), text is RNText (StaticLayout like React Native).

@Composable
private fun Title28(text: String, bottom: Int = 12) {
    Txt(text, 28f, LocalPalette.current.textPrimary, weight = 800, kerning = -0.6f, pad = RNPad(20.dp, 16.dp, 20.dp, bottom.dp))
}

private val Pad0 = RNPad()

// ---------------------------------------------------------------- Notes

@Composable
fun NoteCard(note: Note, store: Store) {
    val p = LocalPalette.current
    val words = "${note.wordCount} ${if (note.wordCount == 1) "word" else "words"}"
    val label = (if (note.isPinned) glyph("bookmark") + ", " else "") + listOfNotNull(
        note.title.ifEmpty { "Untitled Note" }, note.body.ifEmpty { "Empty note..." }, formatRelativeTime(note.updatedAt), words,
        if (note.versions.isNotEmpty()) "v${note.versions.size}" else null,
    ).joinToString(", ")
    CardBox(radius = 14.dp, padding = 16.dp, margin = RNPad(bottom = 10.dp), snap = true, modifier = Modifier.tap(label)) {
        RNView {
            RNView(row = true, align = RNAlign.Center, margin = RNPad(bottom = 6.dp)) {
                RNView(row = true, align = RNAlign.Center, flex = 1f, margin = RNPad(end = 10.dp)) {
                    if (note.isPinned) Feather("bookmark", 13f, p.accent, margin = RNPad(end = 6.dp))
                    Txt(note.title.ifEmpty { "Untitled Note" }, 16f, p.textPrimary, weight = 700, kerning = -0.3f, maxLines = 1, flex = 1f, fontFamily = MediumFamily)
                }
                SyncDot(note.isSynced, store.isOnline, 8.dp)
            }
            Txt(note.body.ifEmpty { "Empty note..." }, 14f, p.textSecondary, lineHeight = 20f, maxLines = 2, margin = RNPad(bottom = 12.dp), fontFamily = MediumFamily)
            RNView(row = true, align = RNAlign.Center, justify = RNJustify.SpaceBetween) {
                Txt(formatRelativeTime(note.updatedAt), 12f, p.textMuted, weight = 500, fontFamily = MediumFamily)
                RNView(row = true, align = RNAlign.Center, gap = 8.dp) {
                    Txt(words, 12f, p.textMuted, fontFamily = MediumFamily)
                    if (note.versions.isNotEmpty()) {
                        RNView(shape = RoundedCornerShape(6.dp), background = p.accentMuted) {
                            Txt("v${note.versions.size}", 10f, p.accent, weight = 700, pad = RNPad(6.dp, 2.dp, 6.dp, 2.dp), fontFamily = MediumFamily, padInside = true)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun NotesScreen(store: Store) {
    val p = LocalPalette.current
    val pinned = store.notes.filter { it.isPinned }
    val rest = store.notes.filter { !it.isPinned }
    RNView(flex = 1f) {
        RNView(background = p.surface) {
            RNView(row = true, align = RNAlign.Center, justify = RNJustify.SpaceBetween, pad = rnPad(h = 20.dp, v = 14.dp)) {
                RNView {
                    Txt("Driftnote", 22f, p.textPrimary, weight = 800, kerning = -0.5f)
                    Txt("${store.notes.size} ${if (store.notes.size == 1) "Note" else "Notes"}", 12f, p.textMuted, weight = 500, margin = RNPad(top = 2.dp))
                }
                RNView(row = true, align = RNAlign.Center, gap = 8.dp) {
                    RNView(Modifier.tap("Toggle list and grid layout"), width = 44.dp, height = 44.dp, align = RNAlign.Center, justify = RNJustify.Center,
                        shape = RoundedCornerShape(12.dp), border = 1.dp, borderColor = p.surfaceBorder) {
                        Feather("grid", 18f, p.textPrimary)
                    }
                    RNView(Modifier.tap(store.syncStatus), row = true, align = RNAlign.Center, height = 36.dp, pad = rnPad(h = 12.dp), shape = RoundedCornerShape(12.dp), background = p.surfaceBorder) {
                        SyncDot(store.syncStatus == "Synced", store.isOnline, 7.dp)
                        Txt(store.syncStatus, 12f, p.textSecondary, weight = 600, margin = RNPad(start = 6.dp))
                    }
                }
            }
            Rule(p.surfaceBorder)
        }
        RNView(flex = 1f, scroll = true) {
            RNView(pad = rnPad(16.dp)) {
                if (pinned.isNotEmpty()) {
                    RNView(row = true, align = RNAlign.Center, gap = 6.dp, margin = RNPad(bottom = 8.dp)) {
                        Feather("bookmark", 14f, p.accent)
                        Txt("PINNED (${pinned.size})", 13f, p.accent, weight = 700, kerning = 0.3f)
                    }
                    pinned.forEach { NoteCard(it, store) }
                    if (rest.isNotEmpty()) RNView(row = true, align = RNAlign.Center, margin = RNPad(top = 16.dp, bottom = 16.dp)) { Txt("NOTES", 13f, p.textMuted, weight = 700, kerning = 0.3f) }
                    else RNView(height = 8.dp) {}
                }
                rest.forEach { NoteCard(it, store) }
            }
        }
    }
}

// ---------------------------------------------------------------- Search

@Composable
fun SearchScreen(store: Store) {
    val p = LocalPalette.current
    RNView(flex = 1f) {
        Title28("Search", 10)
        RNView(row = true, align = RNAlign.Center, height = 48.dp, margin = RNPad(16.dp, 0.dp, 16.dp, 12.dp), pad = rnPad(h = 12.dp),
            shape = RoundedCornerShape(12.dp), background = p.surface, border = 1.dp, borderColor = p.surfaceBorder) {
            Feather("search", 18f, p.textMuted, margin = RNPad(end = 8.dp))
            // RN TextInput on Android is an EditText with 4 dp of default horizontal padding (measured: 11 px on the A22)
            RNView(Modifier.tap("Search titles or content..."), flex = 1f, height = 46.dp, justify = RNJustify.Center) { Txt("Search titles or content...", 15f, p.textMuted, pad = RNPad(start = 4.dp)) }
        }
        RNView(row = true, gap = 8.dp, margin = RNPad(bottom = 12.dp), pad = rnPad(h = 16.dp)) {
            listOf("All", "Synced", "Pending", "Offline").forEach { f ->
                val sel = f == "All"
                RNView(Modifier.tap(f), height = 36.dp, align = RNAlign.Center, justify = RNJustify.Center, shape = RoundedCornerShape(18.dp),
                    background = if (sel) p.accent else p.surface, border = 1.dp, borderColor = if (sel) p.accent else p.surfaceBorder) {
                    Txt(f, 13f, if (sel) Color.White else p.textSecondary, weight = 600, pad = rnPad(h = 14.dp))
                }
            }
        }
        if (store.recentSearches.isNotEmpty()) {
            RNView(pad = RNPad(16.dp, 0.dp, 16.dp, 16.dp)) {
                RNView(row = true, align = RNAlign.Center, justify = RNJustify.SpaceBetween, margin = RNPad(bottom = 8.dp)) {
                    Txt("RECENT SEARCHES", 13f, p.textMuted, weight = 700, kerning = 0.3f)
                    RNView(Modifier.tap("Clear"), height = 32.dp, justify = RNJustify.Center) { Txt("Clear", 13f, p.accent, weight = 600) }
                }
                RNView(row = true, gap = 8.dp, wrap = true) {
                    store.recentSearches.forEach { s ->
                        RNView(Modifier.tap(glyph("clock") + ", " + s), row = true, align = RNAlign.Center, height = 34.dp, pad = rnPad(h = 12.dp), shape = RoundedCornerShape(17.dp),
                            background = p.surface, border = 1.dp, borderColor = p.surfaceBorder) {
                            Feather("clock", 12f, p.textMuted, margin = RNPad(end = 6.dp))
                            Txt(s, 13f, p.textSecondary, weight = 500)
                        }
                    }
                }
            }
        }
        RNView(flex = 1f, scroll = true) {
            RNView(gap = 10.dp, pad = rnPad(h = 16.dp)) {
                store.notes.forEach { n ->
                    RNView(Modifier.tap(n.title.ifEmpty { "Untitled Note" } + ", " + n.body.ifEmpty { "Empty note..." }), pad = rnPad(14.dp), shape = RoundedCornerShape(12.dp), background = p.surface, border = 1.dp, borderColor = p.surfaceBorder) {
                        RNView(row = true, align = RNAlign.Center, margin = RNPad(bottom = 6.dp)) {
                            Txt(n.title.ifEmpty { "Untitled Note" }, 16f, p.textPrimary, weight = 700, maxLines = 1, flex = 1f, margin = RNPad(end = 8.dp))
                            SyncDot(n.isSynced, store.isOnline, 7.dp)
                        }
                        Txt(n.body.ifEmpty { "Empty note..." }, 14f, p.textSecondary, lineHeight = 20f, maxLines = 2)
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
    RNView(flex = 1f) {
        Title28("Sync Status")
        RNView(margin = RNPad(20.dp, 0.dp, 20.dp, 16.dp), pad = rnPad(18.dp), shape = RoundedCornerShape(16.dp), background = toneBg, border = 1.dp, borderColor = tone) {
            RNView(row = true, align = RNAlign.Center, margin = RNPad(bottom = 6.dp)) {
                Feather(if (online) "wifi" else "wifi-off", 16f, tone, margin = RNPad(end = 8.dp))
                Txt(if (!online) "Device Offline" else if (unsynced.isNotEmpty()) "Pending Synchronization" else "All Notes Synced", 16f, tone, weight = 700)
            }
            Txt(
                if (!online) "Your edits are saved locally to SQLite and queued."
                else if (unsynced.isNotEmpty()) "${unsynced.size} note(s) waiting to sync." else "Your local database is fully up to date.",
                14f, p.textSecondary, lineHeight = 20f, margin = RNPad(bottom = 8.dp),
            )
        }
        RNView(Modifier.tap(glyph("refresh-cw") + ", Sync Now"), row = true, align = RNAlign.Center, justify = RNJustify.Center, height = 52.dp, margin = RNPad(20.dp, 0.dp, 20.dp, 20.dp),
            shape = RoundedCornerShape(14.dp), background = if (online) p.accent else p.surfaceBorder) {
            Feather("refresh-cw", 16f, if (online) Color.White else p.textMuted, margin = RNPad(end = 8.dp))
            Txt("Sync Now", 16f, if (online) Color.White else p.textMuted, weight = 700)
        }
        Txt("PENDING QUEUE (${unsynced.size})", 13f, p.textPrimary, weight = 700, kerning = 0.3f, pad = RNPad(20.dp, 0.dp, 20.dp, 12.dp))
        RNView(flex = 1f, scroll = true) {
            RNView(pad = rnPad(h = 20.dp)) {
                if (unsynced.isEmpty()) {
                    RNView(align = RNAlign.Center, pad = rnPad(h = 32.dp, v = 48.dp)) {
                        RNView(width = 56.dp, height = 56.dp, align = RNAlign.Center, justify = RNJustify.Center, shape = CircleShape, background = p.surfaceBorder, margin = RNPad(bottom = 12.dp)) {
                            Feather("check", 24f, p.synced)
                        }
                        Txt("Queue is Empty", 17f, p.textPrimary, weight = 700, margin = RNPad(bottom = 4.dp))
                        Txt("No unsynced edits pending. Everything is safely backed up.", 13f, p.textMuted, lineHeight = 18f, align = TextAlign.Center)
                    }
                }
                unsynced.forEach { n ->
                    RNView(row = true, align = RNAlign.Center, justify = RNJustify.SpaceBetween, pad = rnPad(14.dp), margin = RNPad(bottom = 10.dp),
                        shape = RoundedCornerShape(14.dp), background = p.surface, border = 1.dp, borderColor = p.surfaceBorder, snap = true) {
                        RNView(flex = 1f, margin = RNPad(end = 12.dp)) {
                            RNView(row = true, align = RNAlign.Center, margin = RNPad(bottom = 4.dp)) {
                                SyncDot(false, online, 8.dp)
                                Txt(n.title.ifEmpty { "Untitled Note" }, 15f, p.textPrimary, weight = 700, maxLines = 1, flex = 1f)
                            }
                            Txt("Updated ${formatRelativeTime(n.updatedAt)}", 12f, p.textMuted)
                        }
                        RNView(Modifier.tap("Retry sync"), row = true, align = RNAlign.Center, height = 44.dp, pad = rnPad(h = 12.dp), shape = RoundedCornerShape(10.dp), background = if (online) p.accent else p.surfaceBorder) {
                            Feather("refresh-cw", 14f, if (online) Color.White else p.textMuted, margin = RNPad(end = 6.dp))
                            Txt("Retry", 13f, if (online) Color.White else p.textMuted, weight = 700)
                        }
                    }
                }
            }
        }
    }
}

// ---------------------------------------------------------------- Settings

@Composable
private fun SectionTitle(text: String) {
    Txt(text, 12f, LocalPalette.current.textMuted, weight = 700, kerning = 0.8f, margin = RNPad(top = 18.dp, bottom = 6.dp), pad = RNPad(4.dp, 0.dp, 4.dp, 0.dp), padInside = true)
}

@Composable
private fun SettingsRow(icon: String, title: String, sub: String, on: Boolean) {
    val p = LocalPalette.current
    RNView(row = true, align = RNAlign.Center, justify = RNJustify.SpaceBetween, height = 44.dp) {
        RNView(row = true, align = RNAlign.Center, flex = 1f) {
            Feather(icon, 18f, p.accent, margin = RNPad(end = 10.dp))
            RNView {
                Txt(title, 15f, p.textPrimary, weight = 600)
                Txt(sub, 12f, p.textMuted, margin = RNPad(top = 2.dp))
            }
        }
        RNSwitchTrack(on, p.accent, p.surfaceBorder)
    }
}

@Composable
private fun ActionRow(icon: String, label: String, color: Color, sub: String? = null, chevron: Boolean = false, spread: Boolean = false) {
    val p = LocalPalette.current
    if (spread) {
        // icon and text are direct children of a space-between row in the original
        RNView(Modifier.tap(glyph(icon) + ", " + label), row = true, align = RNAlign.Center, justify = RNJustify.SpaceBetween, height = 44.dp) {
            Feather(icon, 16f, color, margin = RNPad(end = 10.dp))
            Txt(label, 15f, color, weight = 600)
        }
        return
    }
    RNView(row = true, align = RNAlign.Center, justify = RNJustify.SpaceBetween, height = 44.dp) {
        RNView(row = true, align = RNAlign.Center, flex = 1f) {
            Feather(icon, 16f, color, margin = RNPad(end = 10.dp))
            RNView {
                Txt(label, 15f, color, weight = 600)
                if (sub != null) Txt(sub, 12f, p.textMuted, margin = RNPad(top = 2.dp))
            }
        }
        if (chevron) Feather("chevron-right", 18f, p.textMuted)
    }
}

@Composable
private fun InfoRow(label: String, value: String, valueColor: Color) {
    val p = LocalPalette.current
    RNView(row = true, align = RNAlign.Center, justify = RNJustify.SpaceBetween, height = 36.dp) {
        Txt(label, 14f, p.textSecondary)
        Txt(value, 15f, valueColor, weight = 700)
    }
}

@Composable
private fun Divider12() = Hair(LocalPalette.current.surfaceBorder, RNPad(top = 12.dp, bottom = 12.dp))

@Composable
fun SettingsScreen(store: Store) {
    val p = LocalPalette.current
    val dark = store.themeMode == "dark"
    RNView(flex = 1f) {
        Title28("Settings")
        RNView(flex = 1f, scroll = true) {
            RNView(gap = 8.dp, pad = RNPad(16.dp, 0.dp, 16.dp, 100.dp)) {
                SectionTitle("ACCOUNT")
                CardBox(radius = 14.dp) {
                    RNView {
                        RNView(row = true, align = RNAlign.Center) {
                            RNView(width = 44.dp, height = 44.dp, align = RNAlign.Center, justify = RNJustify.Center, shape = CircleShape, background = p.accentMuted, margin = RNPad(end = 12.dp)) {
                                Txt((store.user?.name?.firstOrNull() ?: 'G').uppercase(), 18f, p.accent, weight = 800)
                            }
                            RNView(flex = 1f) {
                                Txt(store.user?.name ?: "Guest User", 16f, p.textPrimary, weight = 700)
                                Txt(store.user?.email ?: "guest@local.driftnote", 13f, p.textMuted, margin = RNPad(top = 2.dp))
                            }
                        }
                        Divider12()
                        ActionRow("log-out", "Sign Out", p.danger, spread = true)
                    }
                }
                SectionTitle("APPEARANCE")
                CardBox { SettingsRow(if (dark) "moon" else "sun", "Dark Mode", if (dark) "Dark theme active" else "Light theme active", dark) }
                SectionTitle("FEEDBACK & HAPTICS")
                CardBox { SettingsRow("smartphone", "Haptic Feedback", "Vibrate on save, delete, and sync events", store.haptics) }
                SectionTitle("SYNCHRONIZATION")
                CardBox {
                    RNView {
                        SettingsRow("refresh-cw", "Auto-Sync Edits", "Push offline queue automatically when online", store.autoSync)
                        Divider12()
                        SettingsRow("wifi", "Wi-Fi Only Sync", "Restrict background sync to Wi-Fi", store.wifiOnly)
                    }
                }
                SectionTitle("DATA & TRASH")
                CardBox {
                    RNView {
                        InfoRow("Active Notes (SQLite)", "${store.notes.size}", p.accent)
                        Divider12()
                        InfoRow("Pending Queue Edits", "${store.unsynced.size}", p.pending)
                        Divider12()
                        ActionRow("trash-2", "Trash (${store.trash.size})", p.textPrimary, chevron = true)
                        Divider12()
                        ActionRow("trash", "Empty Trash", p.danger, spread = true)
                        Divider12()
                        ActionRow("alert-triangle", "Move All Active Notes to Trash", p.danger, spread = true)
                    }
                }
                SectionTitle("DEMOS & TESTING")
                CardBox {
                    RNView {
                        ActionRow("git-merge", "Simulate Sync Conflict", p.accent, "Test the 3-way resolution modal", true)
                        Divider12()
                        ActionRow("book-open", "Replay Onboarding Guide", p.accent, chevron = true)
                    }
                }
                SectionTitle("ABOUT")
                CardBox {
                    RNView {
                        RNView(row = true, align = RNAlign.Center, justify = RNJustify.SpaceBetween, margin = RNPad(bottom = 8.dp)) {
                            Txt("Driftnote", 15f, p.textPrimary, weight = 600)
                            Txt("v1.0.0", 12f, p.textMuted)
                        }
                        Txt("Local-first note-taking application inspired by Bear and Apple Notes. Built with React Native, TypeScript strict mode, and on-device SQLite persistence.", 13f, p.textSecondary, lineHeight = 19f)
                    }
                }
            }
        }
    }
}

// ---------------------------------------------------------------- Nav bar (trash, history)

@Composable
fun NavBar(back: String, title: String, backSize: Float = 15f, backWeight: Int = 500, fill: Boolean = true, backGap: Float = 4f, trailing: @Composable () -> Unit = { RNView(width = 44.dp, height = 44.dp) {} }) {
    val p = LocalPalette.current
    RNView(background = if (fill) p.surface else Color.Unspecified) {
        RNView(row = true, align = RNAlign.Center, justify = RNJustify.SpaceBetween, height = 56.dp - 1.dp, pad = rnPad(h = 16.dp)) {
            RNView(Modifier.tap(glyph("chevron-left") + ", " + back), row = true, align = RNAlign.Center, height = 44.dp, minWidth = 44.dp) {
                Feather("chevron-left", 22f, p.textPrimary)
                Txt(back, backSize, p.textPrimary, weight = backWeight, margin = RNPad(start = backGap.dp))
            }
            Txt(title, 17f, p.textPrimary, weight = 700)
            trailing()
        }
        Rule(p.surfaceBorder)
    }
}

// ---------------------------------------------------------------- Trash

@Composable
fun TrashScreen(store: Store) {
    val p = LocalPalette.current
    RNView(flex = 1f) {
        NavBar("Back", "Trash", fill = false, trailing = {
            RNView(Modifier.tap("Empty"), height = 44.dp, minWidth = 44.dp, align = RNAlign.End, justify = RNJustify.Center) { Txt("Empty", 15f, p.danger, weight = 600) }
        })
        if (store.trash.isEmpty()) {
            RNView(flex = 1f, align = RNAlign.Center, justify = RNJustify.Center, pad = rnPad(h = 32.dp)) {
                RNView(width = 64.dp, height = 64.dp, align = RNAlign.Center, justify = RNJustify.Center, shape = CircleShape, background = p.surfaceBorder, margin = RNPad(bottom = 16.dp)) {
                    Feather("trash-2", 28f, p.textMuted)
                }
                Txt("Trash is Empty", 18f, p.textPrimary, weight = 700, margin = RNPad(bottom = 8.dp))
                Txt("Notes you delete will appear here before permanent removal.", 14f, p.textMuted, lineHeight = 20f, align = TextAlign.Center)
            }
        } else {
            RNView(flex = 1f, scroll = true) {
                RNView(gap = 12.dp, pad = rnPad(16.dp)) {
                    store.trash.forEach { n ->
                        CardBox(radius = 12.dp, padding = 16.dp, snap = true) {
                            RNView {
                                RNView(row = true, align = RNAlign.Center, margin = RNPad(bottom = 8.dp)) {
                                    Txt(n.title.ifEmpty { "Untitled Note" }, 16f, p.textPrimary, weight = 700, maxLines = 1, flex = 1f, margin = RNPad(end = 8.dp))
                                    Txt(formatTrashDate(n.updatedAt), 12f, p.textMuted)
                                }
                                if (n.body.isNotEmpty()) Txt(n.body, 14f, p.textSecondary, lineHeight = 20f, maxLines = 2, margin = RNPad(bottom = 12.dp))
                                Hair(p.surfaceBorder)
                                RNView(row = true, align = RNAlign.Center, justify = RNJustify.End, gap = 16.dp, pad = RNPad(top = 12.dp)) {
                                    RNView(Modifier.tap(glyph("rotate-ccw") + ", Restore"), row = true, align = RNAlign.Center, gap = 6.dp, height = 44.dp, pad = rnPad(h = 8.dp)) {
                                        Feather("rotate-ccw", 14f, p.accent); Txt("Restore", 13f, p.accent, weight = 600)
                                    }
                                    RNView(Modifier.tap(glyph("trash-2") + ", Delete Permanently"), row = true, align = RNAlign.Center, gap = 6.dp, height = 44.dp, pad = rnPad(h = 8.dp)) {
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
}

// ---------------------------------------------------------------- History

@Composable
fun HistoryScreen(store: Store, id: String) {
    val p = LocalPalette.current
    val note = store.notes.firstOrNull { it.id == id }
    val versions = note?.versions ?: emptyList()
    RNView(flex = 1f) {
        NavBar("Editor", "Version History", backSize = 15f, backWeight = 600, backGap = 2f)
        RNView(pad = rnPad(h = 20.dp, v = 14.dp)) {
            Txt(note?.title?.ifEmpty { "Untitled Note" } ?: "Untitled Note", 20f, p.textPrimary, weight = 800, kerning = -0.4f, maxLines = 1, margin = RNPad(bottom = 4.dp))
            Txt("${versions.size} immutable snapshot(s) in local SQLite", 13f, p.textMuted, weight = 500)
        }
        RNView(flex = 1f, scroll = true) {
            RNView(gap = 12.dp, pad = RNPad(16.dp, 0.dp, 16.dp, 40.dp)) {
                versions.forEachIndexed { i, v ->
                    val cur = i == 0
                    CardBox(radius = 14.dp, padding = 16.dp, snap = true) {
                        RNView {
                            RNView(row = true, align = RNAlign.Center, justify = RNJustify.SpaceBetween, margin = RNPad(bottom = 10.dp)) {
                                RNView(row = true, align = RNAlign.Center, gap = 8.dp) {
                                    RNView(shape = RoundedCornerShape(6.dp), background = if (cur) p.accentMuted else p.surfaceBorder) {
                                        Txt(if (cur) "Current" else "v${versions.size - i}", 11f, if (cur) p.accent else p.textSecondary, weight = 700, pad = RNPad(8.dp, 3.dp, 8.dp, 3.dp))
                                    }
                                    Txt(formatRelativeTime(v.timestamp), 12f, p.textMuted, weight = 500)
                                }
                                RNView(Modifier.tap("Preview snapshot"), row = true, align = RNAlign.Center, justify = RNJustify.End, height = 44.dp, minWidth = 44.dp) {
                                    Feather("eye", 14f, p.accent, margin = RNPad(end = 4.dp))
                                    Txt("Preview", 13f, p.accent, weight = 600)
                                }
                            }
                            Txt(v.title.ifEmpty { "Untitled Snapshot" }, 16f, p.textPrimary, weight = 700, maxLines = 1, margin = RNPad(bottom = 6.dp))
                            Txt(v.body.ifEmpty { "Empty content" }, 14f, p.textSecondary, lineHeight = 20f, maxLines = 2, margin = RNPad(bottom = 12.dp))
                            Hair(p.surfaceBorder)
                            RNView(Modifier.tap("Restore snapshot"), row = true, align = RNAlign.Center, justify = RNJustify.Center, height = 40.dp, margin = RNPad(top = 12.dp), shape = RoundedCornerShape(10.dp), background = p.accentMuted) {
                                Feather("rotate-ccw", 14f, p.accent, margin = RNPad(end = 6.dp))
                                Txt("Restore this snapshot", 13f, p.accent, weight = 700)
                            }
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
    // The original reads the note once at mount, before its async DB load finished, and never again
    // (NoteEditorScreen.tsx isFirstMount): a cold deep link shows an empty editor. Same here.
    val note: Note? = null
    val status = if (!store.isOnline) "Offline" else "Saved locally"
    val synced = status == "Synced"; val offline = status == "Offline"
    val pillBg = if (offline) p.offlineMuted else if (!synced) p.pendingMuted else p.accentMuted
    val pillFg = if (offline) p.offline else if (!synced) p.pending else p.accent
    val body = note?.body ?: ""
    val words = if (body.isBlank()) 0 else body.trim().split(Regex("\\s+")).size
    RNView(flex = 1f) {
        RNView(background = p.surface) {
            RNView(row = true, align = RNAlign.Center, justify = RNJustify.SpaceBetween, height = 56.dp - 1.dp, pad = rnPad(h = 16.dp)) {
                RNView(Modifier.tap(glyph("chevron-left") + ", Notes"), row = true, align = RNAlign.Center, height = 44.dp, minWidth = 44.dp) {
                    Feather("chevron-left", 22f, p.textPrimary)
                    Txt("Notes", 16f, p.textPrimary, weight = 600, margin = RNPad(start = 2.dp))
                }
                RNView(row = true, align = RNAlign.Center, shape = RoundedCornerShape(12.dp), background = pillBg, pad = rnPad(h = 10.dp, v = 4.dp)) {
                    SyncDot(synced, !offline, 7.dp)
                    Txt(status, 12f, pillFg, weight = 600)
                }
                RNView(row = true, align = RNAlign.Center, gap = 4.dp) {
                    for ((icon, c) in listOf("bookmark" to (if (note?.isPinned == true) p.accent else p.textMuted), "clock" to p.textSecondary, "trash-2" to p.danger)) {
                        val l = when (icon) { "bookmark" -> if (note?.isPinned == true) "Unpin note" else "Pin note"; "clock" -> "Version history"; else -> "Move to trash" }
                        RNView(Modifier.tap(l), width = 44.dp, height = 44.dp, align = RNAlign.Center, justify = RNJustify.Center) { Feather(icon, 18f, c) }
                    }
                }
            }
            Rule(p.surfaceBorder)
        }
        RNView(flex = 1f, scroll = true) {
            RNView(flex = 1f, pad = RNPad(20.dp, 16.dp, 20.dp, 40.dp)) {
                RNView(Modifier.tap("Title"), height = 51.6.dp, margin = RNPad(bottom = 8.dp)) {
                    Txt(note?.title?.ifEmpty { null } ?: "Title", 26f, if (note?.title.isNullOrEmpty()) p.textMuted else p.textPrimary, weight = 800, kerning = -0.6f, pad = RNPad(4.dp, 8.dp, 4.dp, 8.dp))
                }
                // bodyInput is `flex: 1, minHeight: 300`: it takes what the scroll content leaves (the content container grows to the viewport)
                RNView(Modifier.tap("Write with Markdown..."), flex = 1f, pad = RNPad(top = 6.dp)) {
                    if (body.isEmpty()) Txt("Write with Markdown...", 16f, p.textMuted, lineHeight = 26f, pad = RNPad(start = 4.dp)) else Txt(body, 16f, p.textSecondary, lineHeight = 26f, pad = RNPad(start = 4.dp))
                }
            }
        }
        RNView(height = 48.dp, background = p.surface) {
            Hair(p.surfaceBorder)
            RNView(row = true, align = RNAlign.Center, gap = 4.dp, pad = rnPad(h = 12.dp), flex = 1f) {
                listOf("bold", "italic", "H1", "H2", "check-square", "list", "”", "code", "minus").forEach { t ->
                    val l = when (t) { "bold" -> "Bold"; "italic" -> "Italic"; "H1" -> "Heading 1"; "H2" -> "Heading 2"; "check-square" -> "Checklist"; "list" -> "Bullet list"; "”" -> "Quote"; "code" -> "Code block"; "minus" -> "Divider"; else -> null }
                    RNView(if (l != null) Modifier.tap(l) else Modifier, width = 44.dp, height = 44.dp, align = RNAlign.Center, justify = RNJustify.Center) {
                        when (t) {
                            "H1", "H2" -> Txt(t, 14f, p.textPrimary, weight = 800)
                            "”" -> Txt(t, 18f, p.textPrimary, weight = 800)
                            else -> Feather(t, 18f, p.textPrimary)
                        }
                    }
                }
            }
        }
        RNView(background = p.surface) {
            Hair(p.surfaceBorder)
            RNView(row = true, align = RNAlign.Center, justify = RNJustify.SpaceBetween, pad = RNPad(16.dp, 8.dp, 16.dp, maxOf(rnNavBarBottom(), 8.dp))) {
                Txt("$words ${if (words == 1) "word" else "words"} · ${body.length} chars", 12f, p.textMuted, weight = 500)
                Txt("Local SQLite", 12f, p.textMuted, weight = 500)
            }
        }
    }
}
