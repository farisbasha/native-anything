package dev.nativeanything.streakly

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.expandVertically
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavController
import java.time.LocalDate

// Screens of the Streakly port. One function per RN screen, same structure and token names.

/** `<Screen>`: the shell of every pushed page: round back button, centred title, optional right slot. */
@Composable
fun PageShell(title: String?, nav: NavController, right: @Composable () -> Unit = {}, content: @Composable () -> Unit) {
    val p = LocalPalette.current
    Column(Modifier.fillMaxSize().background(p.background).statusBarsPadding()) {
        Row(
            Modifier.fillMaxWidth().padding(start = Spacing.three, end = Spacing.three, top = Spacing.two + 0.4.dp, bottom = Spacing.two),
            horizontalArrangement = Arrangement.spacedBy(Spacing.three),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            RoundButton("‹", { nav.popBackStack() }, description = "Back", glyphSize = 28)
            Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
                if (title != null) Txt(title, Type.Heading, maxLines = 1, align = TextAlign.Center)
            }
            Box(Modifier.defaultMinSize(minWidth = 40.dp), contentAlignment = Alignment.CenterEnd) { right() }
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
    Column(Modifier.fillMaxSize().background(p.background).statusBarsPadding()) {
        PageScroll {
            Row(
                Modifier.fillMaxWidth().padding(vertical = Spacing.two),
                horizontalArrangement = Arrangement.spacedBy(Spacing.two),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Txt("${WeekdayShort[date.jsDay()]}, ${date.dayOfMonth} ${Months[date.monthValue - 1]}", Type.Label, p.textSecondary, upper = true, spacing = 0.5f)
                    Txt("Today", Type.LargeTitle)
                }
                RoundButton("⚙︎", { nav.navigate("settings") }, "Settings", size = 48.dp, glyphSize = 24)
                Box(
                    Modifier.size(48.dp).clip(CircleShape).background(p.text)
                        .semantics { contentDescription = "New habit" }.tap { nav.navigate("new") },
                    contentAlignment = Alignment.Center,
                ) { Txt("+", Type.Body, p.background, size = 28.sp, lineHeight = 32.sp, weight = 500) }
            }
            ProgressCard(label, done, due)
            if (store.data.habits.isEmpty()) {
                Card(Modifier.fillMaxWidth(), spacing = Spacing.two, horizontal = Alignment.CenterHorizontally,
                    padding = PaddingValues(horizontal = CardPadding, vertical = Spacing.five)) {
                    Txt("🌱", Type.Body, size = 48.sp, lineHeight = 56.sp, weight = 400)
                    Txt("No habits yet", Type.Headline)
                    Txt("Create your first habit and start building your streak.", Type.Body, p.textSecondary,
                        align = TextAlign.Center, weight = 400, modifier = Modifier.padding(bottom = Spacing.two))
                    PrimaryButton("Create a habit", { nav.navigate("new") })
                }
            }
            items.forEach { (h, state) -> HabitCard(h, store.log(h.id), today, state, nav) { store.setStatus(h.id, today, if (state == DayState.Done) null else "done") } }
        }
    }
}

@Composable
fun ProgressCard(label: String, done: Int, due: Int) {
    val p = LocalPalette.current
    val progress by animateFloatAsState(if (due > 0) done.toFloat() / due else 0f, timing(400), label = "progress")
    Card(Modifier.fillMaxWidth(), spacing = Spacing.two) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Spacing.two)) {
            Txt(label, Type.BodyStrong, modifier = Modifier.weight(1f), maxLines = 1)
            Txt("$done/$due", Type.BodyStrong, p.textSecondary)
        }
        Box(Modifier.fillMaxWidth().height(10.dp).clip(CircleShape).background(p.backgroundSelected)) {
            Box(Modifier.fillMaxWidth(progress).fillMaxHeight().clip(CircleShape).background(p.tint))
        }
    }
}

fun dayColors(state: DayState, accent: androidx.compose.ui.graphics.Color, p: Palette): Triple<androidx.compose.ui.graphics.Color, androidx.compose.ui.graphics.Color, androidx.compose.ui.graphics.Color> {
    val clear = androidx.compose.ui.graphics.Color.Transparent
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
    Card(
        Modifier.fillMaxWidth().alpha(if (rest) 0.6f else 1f).tap(label = cardLabel) { nav.navigate("habit/${h.id}") },
        spacing = Spacing.three,
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Spacing.three), verticalAlignment = Alignment.CenterVertically) {
            IconBubble(h.icon, accent)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Txt(h.name, Type.Heading, maxLines = 1)
                Txt(subtitle, Type.Note, p.textSecondary, maxLines = 1)
            }
            CheckButton(state == DayState.Done, accent, onToggle)
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = Spacing.one), horizontalArrangement = Arrangement.SpaceBetween) {
            (0 until 7).forEach { i ->
                val day = start.plusDays((i - 6).toLong())
                val ds = dayState(h, log, day.key(), today)
                val (fill, _, border) = dayColors(if (ds == DayState.Before) DayState.Off else ds, accent, p)
                Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(Spacing.one)) {
                    Box(Modifier.size(14.dp).clip(CircleShape).background(fill).border(1.5.dp, border, CircleShape))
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
            Card(Modifier.fillMaxWidth()) {
                SectionLabel("Appearance")
                Segmented(listOf("system" to "System", "light" to "Light", "dark" to "Dark"), store.themePref, { store.setTheme(it) })
            }
            Card(Modifier.fillMaxWidth()) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Spacing.three), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Txt("Reminders", Type.Button)
                        Txt(if (store.reminders) "Habits with reminders will notify you" else "All reminders are paused", Type.Note, p.textSecondary)
                    }
                    RNSwitch(store.reminders, { store.updateReminders(it) }, p.tint)
                }
                Divider()
                ChevronRow("System notification settings", false) {}
            }
            Card(Modifier.fillMaxWidth()) {
                SectionLabel("About")
                Row(Modifier.fillMaxWidth().padding(vertical = Spacing.two), horizontalArrangement = Arrangement.SpaceBetween) {
                    Txt("Version")
                    Txt("1.0.0", color = p.textSecondary)
                }
                Divider()
                ChevronRow("Privacy", privacyOpen) { privacyOpen = !privacyOpen }
                AnimatedVisibility(privacyOpen, enter = expandVertically(timing(260)), exit = shrinkVertically(timing(260))) {
                    Txt(
                        "Streakly keeps your habits, history and reminders only on this device. Nothing is sent to a server, there are no accounts and no tracking. Uninstalling the app deletes your data.",
                        Type.Note, p.textSecondary, weight = 400,
                        modifier = Modifier.padding(top = Spacing.one, bottom = Spacing.two),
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
    Row(
        Modifier.fillMaxWidth().tap(label = "$label, ›", onClick = onPress).padding(vertical = Spacing.two),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Txt(label, modifier = Modifier.weight(1f))
        Box(Modifier.rotate(rotation)) { Txt("›", Type.Body, p.textSecondary, size = 22.sp, lineHeight = 24.sp) }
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
        Box(
            Modifier.height(36.dp).clip(CircleShape).background(accent.withAlpha(AlphaSoft)).tap { nav.navigate("edit/${h.id}") }
                .padding(horizontal = Spacing.three),
            contentAlignment = Alignment.Center,
        ) { Txt("Edit", Type.BodyStrong, accent) }
    }) {
        PageScroll {
            Column(Modifier.fillMaxWidth().padding(vertical = Spacing.two), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(Spacing.two)) {
                IconBubble(h.icon, accent, 84.dp)
                Txt(h.name, Type.Title, align = TextAlign.Center)
                if (h.description.isNotEmpty()) Txt(h.description, Type.Body, p.textSecondary, align = TextAlign.Center, weight = 400)
            }
            Card(Modifier.fillMaxWidth(), spacing = Spacing.two) {
                InfoRow("Frequency", freq)
                InfoRow("Reminders", reminders)
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Spacing.two)) {
                StatTile("${stats.current}", "Streak 🔥", accent, Modifier.weight(1f))
                StatTile("${stats.best}", "Best", accent, Modifier.weight(1f))
                StatTile("${Math.round(stats.rate * 100)}%", "Success", accent, Modifier.weight(1f))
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
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Spacing.three)) {
        Txt(label, color = p.textSecondary)
        Txt(value, modifier = Modifier.weight(1f), align = TextAlign.End, maxLines = 2)
    }
}

@Composable
fun StatTile(value: String, label: String, color: androidx.compose.ui.graphics.Color, modifier: Modifier) {
    Card(modifier, padding = PaddingValues(horizontal = Spacing.two, vertical = Spacing.three), horizontal = Alignment.CenterHorizontally) {
        Txt(value, Type.Stat, color)
        Txt(label, Type.Caption, LocalPalette.current.textSecondary, Modifier.padding(top = 2.dp))
    }
}

private val BAR_HEIGHT = 120.dp
private val CELL = 38.dp

@Composable
fun WeeklyBars(buckets: List<WeekBucket>, color: androidx.compose.ui.graphics.Color) {
    val p = LocalPalette.current
    Card(Modifier.fillMaxWidth()) {
        SectionLabel("Weekly completion")
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Bottom) {
            buckets.forEach { b ->
                val pct = b.rate ?: 0.0
                Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Txt(if (b.rate == null) "–" else "${Math.round(pct * 100)}", Type.Micro, p.textSecondary)
                    Box(Modifier.width(18.dp).height(BAR_HEIGHT).clip(CircleShape).background(color.withAlpha(AlphaSoft)), contentAlignment = Alignment.BottomCenter) {
                        val h = if (pct == 0.0) 0.dp else maxOf(BAR_HEIGHT * pct.toFloat(), 14.dp)
                        Box(Modifier.fillMaxWidth().height(h).clip(CircleShape).background(color))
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
    Card(Modifier.fillMaxWidth()) {
        Row(Modifier.fillMaxWidth().padding(bottom = Spacing.three), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            RoundButton("‹", { month = month.minusMonths(1) }, "Previous month", size = 34.dp, background = p.backgroundSelected, disabled = month.key() <= h.createdAt)
            Txt("${Months[month.monthValue - 1]} ${month.year}", Type.Heading)
            RoundButton("›", { month = month.plusMonths(1) }, "Next month", size = 34.dp, background = p.backgroundSelected, disabled = last.plusDays(1).key() > today)
        }
        Row(Modifier.fillMaxWidth().padding(bottom = 6.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            WeekOrder.forEach { d -> Txt(WeekdayLetter[d], Type.Caption, p.textMuted, Modifier.width(CELL), align = TextAlign.Center) }
        }
        weeks.forEach { week ->
            Row(Modifier.fillMaxWidth().padding(bottom = 6.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                week.forEach { day ->
                    if (day.monthValue != month.monthValue) {
                        Box(Modifier.size(CELL))
                    } else {
                        val key = day.key()
                        val state = dayState(h, log, key, today)
                        val (fill, text, border) = dayColors(state, accent, p)
                        Box(
                            Modifier.size(CELL).clip(CircleShape).background(fill).border(2.dp, border, CircleShape)
                                .tap(state != DayState.Future && state != DayState.Before) { onToggleDay(key, state) },
                            contentAlignment = Alignment.Center,
                        ) { Txt("${day.dayOfMonth}", Type.Label, text, weight = if (key == today) 900 else null) }
                    }
                }
            }
        }
        Row(Modifier.fillMaxWidth().padding(top = Spacing.two), horizontalArrangement = Arrangement.spacedBy(Spacing.three)) {
            Legend(accent, "Done"); Legend(p.danger.withAlpha(AlphaMedium), "Not done"); Legend(p.backgroundSelected, "Rest day")
        }
        Txt("Unchecked days are saved as “not done”. Tap a day to change it.", Type.Caption, p.textMuted, Modifier.padding(top = Spacing.two), weight = 400)
    }
}

@Composable
private fun Legend(color: androidx.compose.ui.graphics.Color, label: String) {
    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(10.dp).clip(CircleShape).background(color))
        Txt(label, Type.Caption, LocalPalette.current.textSecondary)
    }
}

@Composable
fun NoticeCard(icon: String, title: String, message: String) {
    val p = LocalPalette.current
    Card(Modifier.fillMaxWidth(), background = p.danger.withAlpha(AlphaSoft), spacing = Spacing.one) {
        Txt("$icon $title", Type.Heading)
        Txt(message, Type.Note, p.textSecondary, weight = 400)
    }
}

// ─── New / edit habit ───────────────────────────────────────────────────────

@OptIn(ExperimentalLayoutApi::class)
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
            Box(Modifier.fillMaxWidth().padding(vertical = Spacing.two), contentAlignment = Alignment.Center) { IconBubble(icon, color, 88.dp) }
            Card(Modifier.fillMaxWidth()) {
                SectionLabel("Name")
                Field(name, { name = it }, "e.g. Drink water", Modifier.padding(bottom = Spacing.three))
                SectionLabel("Short description")
                Field(description, { description = it }, "e.g. 8 glasses a day")
            }
            Card(Modifier.fillMaxWidth()) {
                SectionLabel("Icon")
                FlowRow(Modifier.padding(bottom = Spacing.three), horizontalArrangement = Arrangement.spacedBy(Spacing.two), verticalArrangement = Arrangement.spacedBy(Spacing.two)) {
                    HabitIcons.forEach { i ->
                        val sel = i == icon
                        Box(
                            Modifier.size(44.dp).clip(CircleShape)
                                .background(if (sel) color.withAlpha(AlphaMedium) else p.backgroundSelected)
                                .border(2.dp, if (sel) color else androidx.compose.ui.graphics.Color.Transparent, CircleShape)
                                .tap(label = i) { icon = i },
                            contentAlignment = Alignment.Center,
                        ) { Txt(i, Type.Body, size = 22.sp, weight = 400) }
                    }
                }
                SectionLabel("Color")
                FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.two), verticalArrangement = Arrangement.spacedBy(Spacing.two)) {
                    HabitColors.forEach { c ->
                        Box(
                            Modifier.size(40.dp).clip(CircleShape)
                                .border(2.dp, if (c == colorHex) parseColor(c) else androidx.compose.ui.graphics.Color.Transparent, CircleShape)
                                .semantics { contentDescription = "Color $c" }.tap { colorHex = c },
                            contentAlignment = Alignment.Center,
                        ) { Box(Modifier.size(28.dp).clip(CircleShape).background(parseColor(c))) }
                    }
                }
            }
            Card(Modifier.fillMaxWidth()) {
                SectionLabel("Frequency")
                Segmented(listOf(false to "Every day", true to "Specific days"), weekly, { weekly = it }, color)
                AnimatedVisibility(weekly, enter = expandVertically(timing(260)), exit = shrinkVertically(timing(260))) {
                    Column(Modifier.padding(top = Spacing.two), verticalArrangement = Arrangement.spacedBy(Spacing.two)) {
                        WeekdayPicker(weekDays, { weekDays = it }, color)
                        Txt(describeDays(weekDays), Type.Note, p.textSecondary)
                    }
                }
            }
            Card(Modifier.fillMaxWidth()) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Spacing.three), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Txt("Reminders", Type.Button)
                        Txt("Get a notification to keep you on track", Type.Note, p.textSecondary)
                    }
                    RNSwitch(remindersOn, { remindersOn = it }, color)
                }
                AnimatedVisibility(remindersOn, enter = expandVertically(timing(260)), exit = shrinkVertically(timing(260))) {
                    Column(Modifier.padding(top = Spacing.three), verticalArrangement = Arrangement.spacedBy(Spacing.two)) {
                        SectionLabel("Time")
                        times.forEach { t ->
                            Row(
                                Modifier.fillMaxWidth().height(48.dp).clip(CircleShape).background(p.backgroundSelected).padding(horizontal = CardPadding),
                                verticalAlignment = Alignment.CenterVertically,
                            ) { Txt(formatTime(t.first, t.second), Type.Button) }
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
private fun Field(value: String, onChange: (String) -> Unit, placeholder: String, modifier: Modifier = Modifier) {
    val p = LocalPalette.current
    BasicTextField(
        value = value,
        onValueChange = onChange,
        singleLine = true,
        textStyle = TextStyle(color = p.text, fontSize = 16.sp),
        cursorBrush = SolidColor(p.tint),
        modifier = modifier.fillMaxWidth().height(48.dp).clip(CircleShape).background(p.backgroundSelected)
            .semantics { contentDescription = value.ifEmpty { placeholder } },
        decorationBox = { inner ->
            Box(Modifier.fillMaxSize().padding(horizontal = CardPadding), contentAlignment = Alignment.CenterStart) {
                if (value.isEmpty()) Txt(placeholder, Type.Body, p.textMuted, size = 16.sp, weight = 400, modifier = Modifier.clearAndSetSemantics {})
                inner()
            }
        },
    )
}
