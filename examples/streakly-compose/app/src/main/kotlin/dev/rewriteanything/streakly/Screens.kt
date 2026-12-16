package dev.rewriteanything.streakly

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.expandVertically
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavController
import java.time.LocalDate

// Screens of the Streakly port. One function per RN screen, same structure and token names.
// Layout uses RNView (RNLayout.kt), so sizes stay floats and edges snap to pixels the way Yoga does it.

/** `<Screen>`: the shell of every pushed page: round back button, centred title, optional right slot. */
@Composable
fun PageShell(title: String?, nav: NavController, right: @Composable () -> Unit = {}, content: @Composable () -> Unit) {
    val p = LocalPalette.current
    val top = rnStatusBarTop()
    RNView(background = p.background) {
        RNView(
            row = true, align = RNAlign.Center, gap = Spacing.three,
            pad = RNPad(Spacing.three, top + Spacing.two, Spacing.three, Spacing.two),
        ) {
            RoundButton("‹", { nav.popBackStack() }, description = "Back", glyphSize = 28)
            if (title != null) Txt(title, Type.Heading, maxLines = 1, align = TextAlign.Center, flex = 1f) else RNView(flex = 1f) {}
            RNView(minWidth = 40.dp, align = RNAlign.End) { right() }
        }
        content()
    }
}

// ─── Today ──────────────────────────────────────────────────────────────────

@Composable
fun TodayScreen(store: Store, nav: NavController) {
    val p = LocalPalette.current
    val today = store.today
    val date = LocalDate.parse(today)
    var due = 0
    var done = 0
    val items = store.data.habits.map { h ->
        val state = dayState(h, store.log(h.id), today, today)
        if (isDue(state)) due++
        if (state == DayState.Done) done++
        h to state
    }.sortedBy { if (it.second == DayState.Off) 1 else 0 }
    val label = when {
        store.data.habits.isEmpty() -> "Add a habit to start"
        due == 0 -> "Rest day, nothing due 🌙"
        done == due -> "All done for today 🎉"
        else -> "Daily progress"
    }
    RNView(background = p.background, pad = RNPad(top = rnStatusBarTop())) {
        PageScroll {
            RNView(row = true, align = RNAlign.Center, gap = Spacing.two, pad = rnPad(v = Spacing.two)) {
                RNView(flex = 1f) {
                    Txt("${WeekdayShort[date.jsDay()]}, ${date.dayOfMonth} ${Months[date.monthValue - 1]}", Type.Label, p.textSecondary, upper = true, spacing = 0.5f)
                    Txt("Today", Type.LargeTitle)
                }
                RoundButton("⚙︎", { nav.navigate("settings") }, "Settings", size = 48.dp, glyphSize = 24)
                RNView(
                    Modifier.semantics { contentDescription = "New habit" }.tap { nav.navigate("new") },
                    width = 48.dp, height = 48.dp, align = RNAlign.Center, justify = RNJustify.Center,
                    shape = CircleShape, background = p.text,
                ) { Txt("+", Type.Body, p.background, size = 28.sp, lineHeight = 32.sp, weight = 500) }
            }
            ProgressCard(label, done, due)
            if (store.data.habits.isEmpty()) {
                Card(gap = Spacing.two, align = RNAlign.Center, pad = RNPad(CardPadding, Spacing.five, CardPadding, Spacing.five)) {
                    Txt("🌱", Type.Body, size = 48.sp, lineHeight = 56.sp, weight = 400)
                    Txt("No habits yet", Type.Headline)
                    Txt("Create your first habit and start building your streak.", Type.Body, p.textSecondary, align = TextAlign.Center, weight = 400, margin = RNPad(bottom = Spacing.two))
                    RNView(alignSelf = RNAlign.Stretch) { PrimaryButton("Create a habit", { nav.navigate("new") }) }
                }
            }
            // The RN list places each card at the running sum of the cards' laid-out (snapped) heights.
            RNView(gap = Spacing.three) {
                items.forEach { (h, state) -> HabitCard(h, store.log(h.id), today, state, nav) { store.setStatus(h.id, today, if (state == DayState.Done) null else "done") } }
            }
        }
    }
}

@Composable
fun ProgressCard(label: String, done: Int, due: Int) {
    val p = LocalPalette.current
    val progress by animateFloatAsState(if (due > 0) done.toFloat() / due else 0f, timing(400), label = "progress")
    Card(gap = Spacing.two) {
        RNView(row = true, justify = RNJustify.SpaceBetween, gap = Spacing.two) {
            Txt(label, Type.BodyStrong, maxLines = 1, shrink = true)
            Txt("$done/$due", Type.BodyStrong, p.textSecondary)
        }
        RNView(
            height = 10.dp, shape = CircleShape, background = p.backgroundSelected,
            behind = { w, h -> drawRoundRect(p.tint, Offset.Zero, Size(w * progress, h), CornerRadius(h, h)) },
        ) {}
    }
}

fun dayColors(state: DayState, accent: Color, p: Palette): Triple<Color, Color, Color> {
    val clear = Color.Transparent
    return when (state) {
        DayState.Done -> Triple(accent, p.onAccent, accent)
        DayState.Missed -> Triple(p.danger.withAlpha(AlphaMedium), p.danger, clear)
        DayState.Pending -> Triple(accent.withAlpha(AlphaSoft), p.text, accent)
        DayState.Off -> Triple(p.backgroundSelected, p.textSecondary, clear)
        else -> Triple(clear, p.textMuted, clear)
    }
}

@Composable
fun HabitCard(h: Habit, log: HabitLog, today: String, state: DayState, nav: NavController, onToggle: () -> Unit) {
    val p = LocalPalette.current
    val rest = state == DayState.Off
    val streak = if (rest) 0 else currentStreak(h, log, today)
    val subtitle = if (rest) "Rest day" else streakSubtitle(h, streak)
    val start = LocalDate.parse(today)
    val accent = parseColor(h.color)
    val cardLabel = (listOf(h.icon, h.name, subtitle) + (0 until 7).map { WeekdayLetter[start.plusDays((it - 6).toLong()).jsDay()] }).joinToString(", ")
    Card(Modifier.alpha(if (rest) 0.6f else 1f).tap(label = cardLabel) { nav.navigate("habit/${h.id}") }, gap = Spacing.three, snap = true) {
        RNView(row = true, align = RNAlign.Center, gap = Spacing.three) {
            IconBubble(h.icon, accent)
            RNView(flex = 1f, gap = 2.dp) {
                Txt(h.name, Type.Heading, maxLines = 1)
                Txt(subtitle, Type.Note, p.textSecondary, maxLines = 1)
            }
            CheckButton(state == DayState.Done, accent, onToggle)
        }
        RNView(row = true, justify = RNJustify.SpaceBetween, pad = rnPad(h = Spacing.one)) {
            (0 until 7).forEach { i ->
                val day = start.plusDays((i - 6).toLong())
                val ds = dayState(h, log, day.key(), today)
                val (fill, _, border) = dayColors(if (ds == DayState.Before) DayState.Off else ds, accent, p)
                RNView(align = RNAlign.Center, gap = Spacing.one) {
                    RNView(width = 14.dp, height = 14.dp, shape = CircleShape, background = fill, border = 1.5.dp, borderColor = border) {}
                    Txt(WeekdayLetter[day.jsDay()], Type.Micro, if (day.key() == today) p.text else p.textMuted)
                }
            }
        }
    }
}

// ─── Settings ───────────────────────────────────────────────────────────────

@Composable
fun SettingsScreen(store: Store, nav: NavController) {
    val p = LocalPalette.current
    var privacyOpen by remember { mutableStateOf(false) }
    PageShell("Settings", nav) {
        PageScroll {
            Card {
                SectionLabel("Appearance")
                Segmented(listOf("system" to "System", "light" to "Light", "dark" to "Dark"), store.themePref, { store.setTheme(it) })
            }
            Card {
                RNView(row = true, align = RNAlign.Center, gap = Spacing.three) {
                    RNView(flex = 1f) {
                        Txt("Reminders", Type.Button)
                        Txt(if (store.reminders) "Habits with reminders will notify you" else "All reminders are paused", Type.Note, p.textSecondary)
                    }
                    RNSwitch(store.reminders, { store.updateReminders(it) }, p.tint)
                }
                Divider()
                ChevronRow("System notification settings", false) {}
            }
            Card {
                SectionLabel("About")
                RNView(row = true, justify = RNJustify.SpaceBetween, pad = rnPad(v = Spacing.two)) {
                    Txt("Version")
                    Txt("1.0.0", color = p.textSecondary)
                }
                Divider()
                ChevronRow("Privacy", privacyOpen) { privacyOpen = !privacyOpen }
                AnimatedVisibility(privacyOpen, enter = expandVertically(timing(260)), exit = shrinkVertically(timing(260))) {
                    Txt(
                        "Streakly keeps your habits, history and reminders only on this device. Nothing is sent to a server, there are no accounts and no tracking. Uninstalling the app deletes your data.",
                        Type.Note, p.textSecondary, weight = 400, pad = RNPad(top = Spacing.one, bottom = Spacing.two),
                    )
                }
            }
        }
    }
}

@Composable
private fun ChevronRow(label: String, open: Boolean, onPress: () -> Unit) {
    val p = LocalPalette.current
    val rotation by animateFloatAsState(if (open) 90f else 0f, timing(260), label = "chevron")
    RNView(Modifier.tap(label = "$label, ›", onClick = onPress), row = true, align = RNAlign.Center, pad = rnPad(v = Spacing.two)) {
        Txt(label, flex = 1f)
        RNView(Modifier.rotate(rotation)) { Txt("›", Type.Body, p.textSecondary, size = 22.sp, lineHeight = 24.sp) }
    }
}

// ─── Habit detail ───────────────────────────────────────────────────────────

@Composable
fun HabitDetailScreen(store: Store, nav: NavController, id: String) {
    val p = LocalPalette.current
    val h = store.habit(id)
    if (h == null) {
        PageShell(null, nav) { PageScroll { NoticeCard("🔍", "Habit not found", "It may have been deleted. Go back to see your habits.") } }
        return
    }
    val log = store.log(id)
    val today = store.today
    val accent = parseColor(h.color)
    val freq = h.describeFrequency()
    val stats = getStats(h, log, today)
    val reminders = if (h.reminder.enabled) h.reminder.times.joinToString(", ") { formatTime(it.first, it.second) } + " · $freq" else "Off"
    PageShell(null, nav, right = {
        RNView(
            Modifier.tap(label = "Edit") { nav.navigate("edit/${h.id}") },
            height = 36.dp, justify = RNJustify.Center, pad = rnPad(h = Spacing.three),
            shape = CircleShape, background = accent.withAlpha(AlphaSoft),
        ) { Txt("Edit", Type.BodyStrong, accent) }
    }) {
        PageScroll {
            RNView(align = RNAlign.Center, gap = Spacing.two, pad = rnPad(v = Spacing.two)) {
                IconBubble(h.icon, accent, 84.dp)
                Txt(h.name, Type.Title, align = TextAlign.Center)
                if (h.description.isNotEmpty()) Txt(h.description, Type.Body, p.textSecondary, align = TextAlign.Center, weight = 400)
            }
            Card(gap = Spacing.two) {
                InfoRow("Frequency", freq)
                InfoRow("Reminders", reminders)
            }
            RNView(row = true, align = RNAlign.Center, gap = Spacing.two) {
                StatTile("${stats.current}", "Streak 🔥", accent)
                StatTile("${stats.best}", "Best", accent)
                StatTile("${Math.round(stats.rate * 100)}%", "Success", accent)
            }
            WeeklyBars(weeklyRates(h, log, today, 8), accent)
            HistoryCalendar(h, log, today) { key, state ->
                if (state != DayState.Done) store.setStatus(h.id, key, "done")
                else store.setStatus(h.id, key, if (key == today) null else "missed")
            }
        }
    }
}

@Composable
private fun InfoRow(label: String, value: String) {
    val p = LocalPalette.current
    RNView(row = true, justify = RNJustify.SpaceBetween, gap = Spacing.three) {
        Txt(label, color = p.textSecondary)
        Txt(value, align = TextAlign.End, maxLines = 2, shrink = true)
    }
}

@Composable
fun StatTile(value: String, label: String, color: Color) {
    Card(flex = 1f, pad = RNPad(Spacing.two, Spacing.three, Spacing.two, Spacing.three), align = RNAlign.Center) {
        Txt(value, Type.Stat, color)
        Txt(label, Type.Caption, LocalPalette.current.textSecondary, margin = RNPad(top = 2.dp))
    }
}

private val BAR_HEIGHT = 120.dp
private val CELL = 38.dp

@Composable
fun WeeklyBars(buckets: List<WeekBucket>, color: Color) {
    val p = LocalPalette.current
    Card {
        SectionLabel("Weekly completion")
        RNView(row = true, justify = RNJustify.SpaceBetween, align = RNAlign.End) {
            buckets.forEach { b ->
                val pct = b.rate ?: 0.0
                RNView(flex = 1f, align = RNAlign.Center, gap = 6.dp) {
                    Txt(if (b.rate == null) "–" else "${Math.round(pct * 100)}", Type.Micro, p.textSecondary)
                    RNView(width = 18.dp, height = BAR_HEIGHT, justify = RNJustify.End, shape = CircleShape, background = color.withAlpha(AlphaSoft)) {
                        val h = if (pct == 0.0) 0.dp else maxOf(BAR_HEIGHT * pct.toFloat(), 14.dp)
                        RNView(height = h, shape = CircleShape, background = color) {}
                    }
                    Txt("${b.start.dayOfMonth}/${b.start.monthValue}", Type.Micro, p.textMuted)
                }
            }
        }
    }
}

@Composable
fun HistoryCalendar(h: Habit, log: HabitLog, today: String, onToggleDay: (String, DayState) -> Unit) {
    val p = LocalPalette.current
    val accent = parseColor(h.color)
    var month by remember { mutableStateOf(LocalDate.now().withDayOfMonth(1)) }
    val last = month.plusMonths(1).minusDays(1)
    val weeks = generateSequence(startOfWeek(month)) { it.plusDays(7) }.takeWhile { !it.isAfter(last) }.map { w -> (0 until 7).map { w.plusDays(it.toLong()) } }.toList()
    Card {
        RNView(row = true, justify = RNJustify.SpaceBetween, align = RNAlign.Center, margin = RNPad(bottom = Spacing.three)) {
            RoundButton("‹", { month = month.minusMonths(1) }, "Previous month", size = 34.dp, background = p.backgroundSelected, disabled = month.key() <= h.createdAt)
            Txt("${Months[month.monthValue - 1]} ${month.year}", Type.Heading)
            RoundButton("›", { month = month.plusMonths(1) }, "Next month", size = 34.dp, background = p.backgroundSelected, disabled = last.plusDays(1).key() > today)
        }
        RNView(row = true, justify = RNJustify.SpaceBetween, margin = RNPad(bottom = 6.dp)) {
            WeekOrder.forEach { d -> RNView(width = CELL) { Txt(WeekdayLetter[d], Type.Caption, p.textMuted, align = TextAlign.Center) } }
        }
        weeks.forEach { week ->
            RNView(row = true, justify = RNJustify.SpaceBetween, margin = RNPad(bottom = 6.dp)) {
                week.forEach { day ->
                    if (day.monthValue != month.monthValue) {
                        RNView(width = CELL, height = CELL) {}
                    } else {
                        val key = day.key()
                        val state = dayState(h, log, key, today)
                        val (fill, text, border) = dayColors(state, accent, p)
                        RNView(
                            Modifier.tap(state != DayState.Future && state != DayState.Before, label = "${day.dayOfMonth}") { onToggleDay(key, state) },
                            width = CELL, height = CELL, align = RNAlign.Center, justify = RNJustify.Center,
                            shape = CircleShape, background = fill, border = 2.dp, borderColor = border,
                        ) { Txt("${day.dayOfMonth}", Type.Label, text, weight = if (key == today) 900 else null) }
                    }
                }
            }
        }
        RNView(row = true, wrap = true, gap = Spacing.three, margin = RNPad(top = Spacing.two)) {
            Legend(accent, "Done"); Legend(p.danger.withAlpha(AlphaMedium), "Not done"); Legend(p.backgroundSelected, "Rest day")
        }
        Txt("Unchecked days are saved as “not done”. Tap a day to change it.", Type.Caption, p.textMuted, weight = 400, margin = RNPad(top = Spacing.two))
    }
}

@Composable
private fun Legend(color: Color, label: String) {
    RNView(row = true, align = RNAlign.Center, gap = 6.dp) {
        RNView(width = 10.dp, height = 10.dp, shape = CircleShape, background = color) {}
        Txt(label, Type.Caption, LocalPalette.current.textSecondary)
    }
}

@Composable
fun NoticeCard(icon: String, title: String, message: String) {
    val p = LocalPalette.current
    Card(background = p.danger.withAlpha(AlphaSoft), gap = Spacing.one) {
        Txt("$icon $title", Type.Heading)
        Txt(message, Type.Note, p.textSecondary, weight = 400)
    }
}

// ─── New / edit habit ───────────────────────────────────────────────────────

@Composable
fun HabitEditorScreen(store: Store, nav: NavController, id: String?) {
    val p = LocalPalette.current
    val habit = id?.let { store.habit(it) }
    if (id != null && habit == null) {
        PageShell("Edit habit", nav) { PageScroll { NoticeCard("🔍", "Habit not found", "It may have been deleted. Go back to see your habits.") } }
        return
    }
    var name by remember { mutableStateOf(habit?.name ?: "") }
    var description by remember { mutableStateOf(habit?.description ?: "") }
    var icon by remember { mutableStateOf(habit?.icon ?: HabitIcons[0]) }
    var colorHex by remember { mutableStateOf(habit?.color ?: HabitColors[0]) }
    var weekly by remember { mutableStateOf(habit?.days != null) }
    var weekDays by remember { mutableStateOf(habit?.days ?: listOf(1, 2, 3, 4, 5)) }
    var remindersOn by remember { mutableStateOf(habit?.reminder?.enabled ?: false) }
    var times by remember { mutableStateOf(habit?.reminder?.times ?: listOf(9 to 0)) }
    var confirmDelete by remember { mutableStateOf(false) }
    val color = parseColor(colorHex)
    val valid = name.trim().isNotEmpty() && (!weekly || weekDays.isNotEmpty())

    PageShell(if (habit == null) "New habit" else "Edit habit", nav) {
        PageScroll {
            RNView(align = RNAlign.Center, pad = rnPad(v = Spacing.two)) { IconBubble(icon, color, 88.dp) }
            Card {
                SectionLabel("Name")
                Field(name, { name = it }, "e.g. Drink water", RNPad(bottom = Spacing.three))
                SectionLabel("Short description")
                Field(description, { description = it }, "e.g. 8 glasses a day")
            }
            Card {
                SectionLabel("Icon")
                RNView(row = true, wrap = true, gap = Spacing.two, margin = RNPad(bottom = Spacing.three)) {
                    HabitIcons.forEach { i ->
                        val sel = i == icon
                        RNView(
                            Modifier.tap(label = i) { icon = i },
                            width = 44.dp, height = 44.dp, align = RNAlign.Center, justify = RNJustify.Center, shape = CircleShape,
                            background = if (sel) color.withAlpha(AlphaMedium) else p.backgroundSelected,
                            border = 2.dp, borderColor = if (sel) color else Color.Transparent,
                        ) { Txt(i, Type.Body, size = 22.sp, weight = 400) }
                    }
                }
                SectionLabel("Color")
                RNView(row = true, wrap = true, gap = Spacing.two) {
                    HabitColors.forEach { c ->
                        RNView(
                            Modifier.semantics { contentDescription = "Color $c" }.tap { colorHex = c },
                            width = 40.dp, height = 40.dp, align = RNAlign.Center, justify = RNJustify.Center, shape = CircleShape,
                            border = 2.dp, borderColor = if (c == colorHex) parseColor(c) else Color.Transparent,
                        ) { RNView(width = 28.dp, height = 28.dp, shape = CircleShape, background = parseColor(c)) {} }
                    }
                }
            }
            Card {
                SectionLabel("Frequency")
                Segmented(listOf(false to "Every day", true to "Specific days"), weekly, { weekly = it }, color)
                AnimatedVisibility(weekly, enter = expandVertically(timing(260)), exit = shrinkVertically(timing(260))) {
                    RNView(gap = Spacing.two, pad = RNPad(top = Spacing.two)) {
                        WeekdayPicker(weekDays, { weekDays = it }, color)
                        Txt(describeDays(weekDays), Type.Note, p.textSecondary)
                    }
                }
            }
            Card {
                RNView(row = true, align = RNAlign.Center, gap = Spacing.three) {
                    RNView(flex = 1f) {
                        Txt("Reminders", Type.Button)
                        Txt("Get a notification to keep you on track", Type.Note, p.textSecondary)
                    }
                    RNSwitch(remindersOn, { remindersOn = it }, color)
                }
                AnimatedVisibility(remindersOn, enter = expandVertically(timing(260)), exit = shrinkVertically(timing(260))) {
                    RNView(gap = Spacing.two, pad = RNPad(top = Spacing.three)) {
                        SectionLabel("Time")
                        times.forEach { t ->
                            RNView(row = true, align = RNAlign.Center, height = 48.dp, pad = rnPad(h = CardPadding), shape = CircleShape, background = p.backgroundSelected) {
                                Txt(formatTime(t.first, t.second), Type.Button)
                            }
                        }
                        Txt("Reminds you on your habit days · ${describeDays(if (weekly) weekDays else AllDays)}", Type.Note, p.textSecondary)
                    }
                }
            }
            PrimaryButton(if (habit == null) "Create habit" else "Save changes", {
                store.save(habit, name.trim(), description.trim(), icon, colorHex, if (weekly) weekDays else null, remindersOn, times)
                nav.popBackStack()
            }, color, disabled = !valid)
            if (habit != null) {
                PrimaryButton(if (confirmDelete) "Tap again to delete forever" else "Delete habit", {
                    if (!confirmDelete) confirmDelete = true
                    else { store.delete(habit.id); nav.popBackStack("today", false) }
                }, p.danger, solid = false)
            }
        }
    }
}

@Composable
private fun Field(value: String, onChange: (String) -> Unit, placeholder: String, margin: RNPad = RNPad()) {
    val p = LocalPalette.current
    RNView(
        Modifier.semantics { contentDescription = value.ifEmpty { placeholder } },
        height = 48.dp, margin = margin, pad = rnPad(h = CardPadding), shape = CircleShape, background = p.backgroundSelected,
    ) {
        RNTextInput(value, onChange, placeholder, 16f, p.text, p.textMuted)
    }
}
