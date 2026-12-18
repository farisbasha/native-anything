package dev.rewriteanything.minimaltodo

import android.graphics.Paint
import android.graphics.Rect
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.boundsInParent
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat

// Every size here comes from the original's XML (examples/minimal-todo-compose/original source), the Support Library 23.1 or platform
// resources it uses, or a platform rule named in packs/android-views-to-compose/mappings. Nothing is read from a capture.

fun Modifier.tap(label: String? = null, onClick: () -> Unit): Modifier =
    this.then(if (label != null) Modifier.semantics { contentDescription = label } else Modifier)
        .clickable(interactionSource = MutableInteractionSource(), indication = null, onClick = onClick)

/** View gravity centring: (space - child) / 2 with integer division (rule layout.09); one child, any alignment on x. */
@Composable
fun FloorCenter(modifier: Modifier = Modifier, horizontal: Boolean = false, content: @Composable () -> Unit) {
    Layout(content, modifier) { ms, c ->
        val p = ms.map { it.measure(c.copy(minWidth = 0, minHeight = 0)) }
        // a View with gravity wraps its content unless its own size is fixed (match_parent, a dimension or a weight)
        val w = maxOf(c.minWidth, p.maxOf { it.width })
        val h = maxOf(c.minHeight, p.maxOf { it.height })
        layout(w, h) {
            p.forEach { it.place(if (horizontal) (w - it.width) / 2 else 0, (h - it.height) / 2) }
        }
    }
}

// ---------------------------------------------------------------- toolbar (AppCompat 23.1 Toolbar)

/**
 * Height 56 dp (abc_action_bar_default_height_material); navigation button minWidth 56 dp, icon centred; the title (20 dp, medium,
 * TextAppearance.Widget.AppCompat.Toolbar.Title) starts at max(navigation width + titleMarginStart 4 dp, contentInsetStart 16 dp) and is
 * centred vertically; the overflow button is minWidth 36 dp with padding 6 / 10 dp and minHeight 48 dp, centred, at the end.
 */
@Composable
fun AppToolbar(
    title: String?,
    titleColor: Color,
    nav: Int? = null,
    navTint: Color? = null,
    onNav: () -> Unit = {},
    overflowIcon: (@Composable () -> Unit)? = null,
    onOverflow: () -> Unit = {},
) {
    Box(Modifier.fillMaxWidth().height(56.dp).background(Palette.manifest.primary)) {
        if (nav != null) {
            Box(Modifier.size(56.dp).tap("Navigate up", onNav)) { Drawn(nav, Modifier.size(56.dp), tint = navTint, centred = true) }
        }
        if (title != null) {
            val start = maxOf(if (nav != null) 56f + 4f else 4f, 16f)
            FloorCenter(Modifier.padding(start = start.dp).height(56.dp)) { ViewText(title, 20f, titleColor, typeface = Medium) }
        }
        if (overflowIcon != null) {
            FloorCenter(Modifier.align(Alignment.TopEnd).height(56.dp)) {
                Box(Modifier.widthIn(min = 36.dp).height(48.dp).tap("More options", onOverflow).padding(start = 6.dp, end = 10.dp)) {
                    Box(Modifier.size(24.dp, 48.dp)) { overflowIcon() }
                }
            }
        }
    }
}

/** design 23 FloatingActionButton: 56 dp, elevation 6 dp, backgroundTint = colorAccent of the theme it was inflated with; icon 24 dp. */
@Composable
fun Fab(icon: Int, modifier: Modifier, onClick: () -> Unit) {
    Box(modifier.size(56.dp).shadow(6.dp, CircleShape).background(Palette.manifest.accent, CircleShape).tap(null, onClick)) {
        Drawn(icon, Modifier.padding(16.dp).size(24.dp))
    }
}

// ---------------------------------------------------------------- list (MainFragment, fragment_main.xml, list_circle_try.xml)

@Composable
fun ListScreen(app: AppState) {
    val p = app.palette
    // RecyclerView background: primary_lightest in light mode (MainFragment); in dark mode the AppBarLayout behind it (colorPrimary) shows
    Box(Modifier.fillMaxSize().background(if (p.dark) p.primary else Color(Palette.PRIMARY_LIGHTEST))) {
        Column(Modifier.fillMaxSize()) {
            // the toolbar's title is created in the activity's onCreate, under the manifest's dark theme; the menu after the fragment's
            // setTheme, so the overflow icon follows the app's setting
            AppToolbar(
                "Minimal", Palette.manifest.textPrimary,
                overflowIcon = {
                    if (p.dark) Drawn(R.drawable.abc_ic_menu_moreoverflow_mtrl_alpha, Modifier.fillMaxSize(), tint = p.textSecondary, centred = true)
                    else Drawn(R.drawable.ic_menu_overflow_light, Modifier.fillMaxSize(), centred = true)
                },
                onOverflow = { app.menuOpen = true },
            )
            Column(Modifier.fillMaxWidth()) {
                app.items.forEachIndexed { i, it ->
                    val item = if (i == 0 && Defect.on("d1-circle-colour")) it.copy(color = 0xFFE57373.toInt()) else it
                    ListRow(item, p, hideTime = i == 0 && Defect.on("d2-no-time")) { app.open(Screen.Edit(it.id)) }
                }
            }
        }
        val fabMargin = if (Defect.on("d4-fab-margin")) 24.dp else 16.dp
        Fab(R.drawable.ic_add_white_24dp, Modifier.align(Alignment.BottomEnd).padding(fabMargin)) { app.open(Screen.Add) }
        if (app.menuOpen) OverflowMenu(app)
    }
}

/** list_circle_try.xml: 45 dp circle (marginLeft 16), then a RelativeLayout (marginLeft 16, height ?listPreferredItemHeight 64 dp,
 *  gravity center) with the title (16 sp, lines 1, maxLines 1 or 2) and the time below it (12 sp, colorAccent); 1 dp bottom margin. */
@Composable
fun ListRow(item: ToDo, p: Palette, hideTime: Boolean, onClick: () -> Unit) {
    val hasTime = item.hasReminder && item.date != null && !hideTime
    val rowH = if (Defect.on("d3-row-height")) 56.dp else 64.dp
    Column(Modifier.fillMaxWidth()) {
        Row(Modifier.fillMaxWidth().height(rowH).background(if (p.dark) Color(Palette.DKGRAY) else Color.White).tap(null, onClick)) {
            FloorCenter(Modifier.padding(start = 16.dp).width(45.dp).height(rowH)) { LetterCircle(item.text.take(1), item.color, Modifier.size(45.dp)) }
            FloorCenter(Modifier.padding(start = 16.dp).weight(1f).height(rowH)) {
                Column(Modifier.fillMaxWidth()) {
                    ViewText(item.text, 16f, if (p.dark) Color.White else Color(Palette.SECONDARY_TEXT), Modifier.fillMaxWidth(),
                        vGravity = VGravity.Bottom, maxLines = if (hasTime) 1 else 2, ellipsize = true)
                    if (hasTime) ViewText(formatDate("MMM d, yyyy  h:mm a", item.date!!), 12f, p.accent, Modifier.fillMaxWidth())
                }
            }
        }
        Spacer(Modifier.height(1.dp))
    }
}

/** AppCompat overflow popup: overlapAnchor (top = the button's top), dropDownHorizontalOffset -4 dp from the button's end, items
 *  minWidth 196 dp x 48 dp (?dropdownListPreferredItemHeight), text 16 sp (TextAppearance.AppCompat.Menu) with 16 dp padding each side,
 *  background = the theme's colorBackground, 2 dp corners, elevation floating_window_z 16 dp. */
@Composable
fun OverflowMenu(app: AppState) {
    val p = app.palette
    Box(Modifier.fillMaxSize().tap(null) { app.menuOpen = false }) {
        Column(
            Modifier.align(Alignment.TopEnd).padding(top = 4.dp, end = 4.dp).widthIn(min = 196.dp)
                .shadow(16.dp, RoundedCornerShape(2.dp)).background(p.background, RoundedCornerShape(2.dp)),
        ) {
            val entries = listOf("Settings" to Screen.Settings, "About" to Screen.About)
            for ((t, s) in if (Defect.on("d5-menu-order")) entries.reversed() else entries) {
                FloorCenter(Modifier.width(196.dp).height(48.dp).tap(null) { app.menuOpen = false; app.open(s) }) {
                    ViewText(t, 16f, p.textPrimary, Modifier.padding(horizontal = 16.dp).fillMaxWidth(), maxLines = 1)
                }
            }
        }
    }
}

/** match_parent inside a fixed-size field, wrap_content otherwise (the text and the drawable's padding decide the height). */
private fun fillOr(fixed: Boolean): Modifier = if (fixed) Modifier.fillMaxSize() else Modifier.fillMaxWidth()

// ---------------------------------------------------------------- add / edit (AddToDoFragment, fragment_add_to_do.xml)

/** abc_edit_text_material's insets (4 / 10 / 4 / 7 dp) in pixels as InsetDrawable reads them: getDimensionPixelOffset, truncated
 *  (4 dp at 2.625 is 10 px, not 10.5 or 11). layout.18. */
fun editTextInsetsPx(density: Float): List<Int> = listOf(4f, 10f, 4f, 7f).map { (it * density).toInt() }

/** One EditText: background abc_edit_text_material (inset 4 / 10 / 4 / 7 dp around the textfield 9-patch, its own padding inside), text
 *  at the drawable's padding with the field's gravity. The text is drawn by ViewText; input, focus and semantics are a BasicTextField. */
@Composable
fun EditField(
    value: String,
    onValue: (String) -> Unit,
    hint: String,
    modifier: Modifier,
    sizeSp: Float,
    color: Color,
    hintColor: Color,
    line: Color,
    focused: Boolean,
    vGravity: VGravity,
    hGravity: HGravity = HGravity.Start,
    maxLines: Int = 1,
    caret: Color? = null,
    showHint: Boolean = true,
    readOnly: Boolean = false,
    onClick: (() -> Unit)? = null,
    fixedHeight: Boolean = true,
    showKeyboard: Boolean = true,
    onForceShow: () -> Unit = {},
    onFocused: () -> Unit = {},
) {
    val ctx = LocalContext.current
    val d = LocalDensity.current.density
    val pad = remember {
        val r = Rect()
        ContextCompat.getDrawable(ctx, R.drawable.abc_textfield_default_mtrl_alpha)!!.getPadding(r)
        val ins = editTextInsetsPx(d)
        listOf(ins[0] + r.left, ins[1] + r.top, ins[2] + r.right, ins[3] + r.bottom).map { (it / d).dp }
    }
    val focus = remember { FocusRequester() }
    val keyboard = LocalSoftwareKeyboardController.current
    // an EditText reports its text; an empty one inside a TextInputLayout is reported by the layout (its hint), not by itself
    val node = if (value.isNotEmpty()) Modifier.semantics { contentDescription = value } else Modifier
    Box(modifier.then(node).then(if (onClick != null) Modifier.tap(null, onClick) else Modifier)) {
        Drawn(if (focused) R.drawable.abc_textfield_activated_mtrl_alpha else R.drawable.abc_textfield_default_mtrl_alpha,
            Modifier.matchParentSize().padding(editTextInsetsPx(d).let { i ->
                androidx.compose.foundation.layout.PaddingValues((i[0] / d).dp, (i[1] / d).dp, (i[2] / d).dp, (i[3] / d).dp) }), tint = line)
        val shown = value.ifEmpty { if (showHint) hint else "" }
        ViewText(shown, sizeSp, if (value.isEmpty()) hintColor else color, fillOr(fixedHeight), hGravity = hGravity, vGravity = vGravity,
            maxLines = maxLines, pad = pad, semanticsLabel = null, caret = caret, scrollToGravity = !readOnly)
        if (!readOnly) {
            BasicTextField(value, onValue, Modifier.matchParentSize().focusRequester(focus), textStyle = TextStyle(color = Color.Transparent),
                cursorBrush = SolidColor(Color.Transparent))
        }
    }
    if (focused && !readOnly) LaunchedEffect(Unit) {
        focus.requestFocus()
        // AddToDoFragment shows the keyboard once, in onViewCreated, with toggleSoftInput(SHOW_FORCED); after the picker
        // (hideKeyboard) the field keeps focus without it
        if (showKeyboard) onForceShow()
        onFocused()
    }
}

/** TextInputLayout (design 23): a collapsed label line (hintTextAppearance, 14 sp) above the EditText when the field has text or focus;
 *  otherwise the hint is drawn inside the EditText. The label's height is the collapsed paint's -ascent (CollapsingTextHelper). */
@Composable
fun LabelledField(
    hint: String,
    value: String,
    onValue: (String) -> Unit,
    fieldHeight: Dp,
    sizeSp: Float,
    focused: Boolean,
    p: Palette,
    caret: Boolean,
    maxLines: Int,
    labelColor: Color,
    topPadding: Dp = 0.dp,
    showKeyboard: Boolean = true,
    caretColor: Color? = null,
    onForceShow: () -> Unit = {},
    onFocused: () -> Unit = {},
) {
    val d = LocalDensity.current
    val labelH = remember(d) {
        val paint = Paint().apply { textSize = Math.round(14 * d.density * d.fontScale).toFloat() }
        (-paint.fontMetrics.ascent / d.density).dp
    }
    val collapsed = value.isNotEmpty() || focused
    val ctx = LocalContext.current
    // the EditText's compound padding = its background's padding (abc_edit_text_material: insets + the textfield 9-patch's padding)
    val edit = remember(d) {
        val r = Rect()
        ContextCompat.getDrawable(ctx, R.drawable.abc_textfield_default_mtrl_alpha)!!.getPadding(r)
        val ins = editTextInsetsPx(d.density)
        Rect(ins[0] + r.left, ins[1] + r.top, ins[2] + r.right, ins[3] + r.bottom)
    }
    Column(Modifier.fillMaxWidth().semantics { contentDescription = hint }.padding(top = topPadding, start = 32.dp, end = 32.dp)) {
        Box(Modifier.height(labelH)) {
            // CollapsingTextHelper: the collapsed hint at x = EditText left + compound padding left, baseline at the top minus ascent
            if (collapsed) ViewText(hint, 14f, labelColor, Modifier.padding(start = (edit.left / d.density).dp), semanticsLabel = null, includePad = false)
        }
        Box {
            // the expanded hint (empty, unfocused): EditText text size, baseline at the EditText's bottom minus its compound padding bottom
            if (!collapsed) {
                Layout({ ViewText(hint, sizeSp, labelColor, includePad = false, semanticsLabel = null) }, Modifier.matchParentSize()) { ms, c ->
                    val t = ms[0].measure(c.copy(minWidth = 0, minHeight = 0))
                    layout(c.maxWidth, c.maxHeight) { t.place(edit.left, c.maxHeight - edit.bottom - t[androidx.compose.ui.layout.FirstBaseline]) }
                }
            }
        EditField(
            value, onValue, hint, Modifier.fillMaxWidth().height(fieldHeight), sizeSp, Color.White, labelColor,
            if (focused) Palette.manifest.accent else Palette.manifest.textSecondary, focused, VGravity.Bottom, maxLines = maxLines,
            caret = if (caret && focused) caretColor else null, showHint = false, showKeyboard = showKeyboard,
            onForceShow = onForceShow, onFocused = onFocused,
        )
        }
    }
}

@Composable
fun EditScreen(app: AppState, s: EditState) {
    val p = app.palette
    // the window keeps the manifest's dark theme (the fragment's setTheme comes after the views exist); only the reminder row reads the setting
    val m = Palette.manifest
    BoxWithConstraints(Modifier.fillMaxSize().background(m.background)) {
        // fragment_add_to_do.xml: toolbar (wrap), panel (weight .5), description (wrap), reminder container (weight 1.5)
        LinearColumn(listOf(null, 0.5f, null, 1.5f), Modifier.fillMaxSize()) {
            AppToolbar(null, Color.White, nav = R.drawable.ic_clear_white_24dp, navTint = Color.White, onNav = { app.back(); app.ime.hide() })
            // fragment_add_to_do.xml: panel (weight .5), description (wrap), reminder container (weight 1.5)
            FloorCenter(Modifier.fillMaxWidth().background(m.primary).onGloballyPositioned { s.panelBottomPx = it.boundsInParent().bottom.toInt() }) {
                // the caret's tint (colorControlActivated) resolves when it is drawn, after the fragment's setTheme: the app's accent
                // hideKeyboard keeps the title focused (activated underline) under the picker; the dialog is its own window and holds
                // window focus, so Editor draws no caret then
                LabelledField(if (Defect.on("d6-hint")) "Name" else "Title", s.text, { s.text = it }, 50.dp, 18f,
                    focused = true, p = p, caret = !s.picker, maxLines = 3, labelColor = Color.White,
                    showKeyboard = !s.keyboardHidden, caretColor = p.accent, onForceShow = { app.ime.forceShow() },
                    onFocused = { if (s.pendingPicker) { s.pendingPicker = false; s.picker = true } })
            }
            LabelledField("Description", s.description, { s.description = it }, 60.dp, 18f,
                focused = false, p = p, caret = false, maxLines = 3, labelColor = Color(0xFFC1C1C1), topPadding = 20.dp)
            // layout_marginTop 30 dp is outside the weighted space (LinearLayout weights share what is left after margins)
            LinearColumn(listOf(null, 0.5f, 1f), Modifier.fillMaxWidth()) {
                Spacer(Modifier.height(30.dp))
                ReminderRow(app, s, Modifier.padding(horizontal = 36.dp).fillMaxWidth())
                DateBlock(s, Modifier.padding(horizontal = 36.dp).fillMaxWidth())
            }
        }
        // FAB anchored to the panel: right edge at the screen's right minus marginEnd 16 dp, centred on the panel's bottom edge
        PanelFab(app, s)
        // a click on the date field calls hideKeyboard before the picker opens (AddToDoFragment), so the window regains its full height
        val keyboard = LocalSoftwareKeyboardController.current
        val focusManager = androidx.compose.ui.platform.LocalFocusManager.current
        LaunchedEffect(s.picker) { if (s.picker) { s.keyboardHidden = true; app.ime.hide() } }
        // a DialogFragment is its own window: it takes window focus (the keyboard goes with it) and dims the whole screen
        if (s.picker) {
            androidx.compose.ui.window.Dialog(
                onDismissRequest = { s.picker = false },
                properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false),
            ) {
                val w = (androidx.compose.ui.platform.LocalView.current.parent as androidx.compose.ui.window.DialogWindowProvider).window
                // the platform theme's backgroundDimAmount (0.6), as the original's dialog window uses
                LaunchedEffect(Unit) { w.setDimAmount(0.6f); w.addFlags(android.view.WindowManager.LayoutParams.FLAG_DIM_BEHIND) }
                ViewTouchTargets { DatePicker(s, p) }
            }
        }
    }
}

@Composable
private fun PanelFab(app: AppState, s: EditState) {
    // CoordinatorLayout anchor bottom|right with marginEnd 16 dp: right edge 16 dp from the screen's right, centred on the panel's bottom
    Layout({ Fab(R.drawable.ic_send_white_18dp, Modifier) { app.save(s) } }, Modifier.fillMaxSize()) { ms, c ->
        val f = ms[0].measure(c.copy(minWidth = 0, minHeight = 0))
        layout(c.maxWidth, c.maxHeight) { f.place(c.maxWidth - (16 * density).toInt() - f.width, s.panelBottomPx - f.height / 2) }
    }
}

@Composable
fun ReminderRow(app: AppState, s: EditState, modifier: Modifier) {
    val p = app.palette
    val rowColor = if (p.dark) Color.White else Color(Palette.SECONDARY_TEXT)
    // weights .4 / 2 / 1 / .37 (all 0dp wide), the copy button with an 8 dp margin each side: LinearLayout's arithmetic (layout.17)
    LinearRow(listOf(0.4f, 2f, 1f, null, 0.37f, null), modifier.fillMaxHeight()) {
        Box(Modifier.padding(8.dp), contentAlignment = Alignment.Center) {
            Drawn(if (p.dark) R.drawable.ic_alarm_add_white_24dp else R.drawable.ic_add_alarm_grey_200_24dp, Modifier.size(24.dp))
        }
        ViewText("Remind Me", 16f, rowColor, Modifier, pad = listOf(8.dp, 8.dp, 8.dp, 8.dp))
        val on = s.hasReminder && !Defect.on("d7-switch-off")
        // SwitchCompat: the view (padding 8 dp, weight 1) is the node; the switch is drawn at its end, centred vertically; its height is
        // the larger of the thumb and the empty text line (14 sp) plus padding
        SwitchView(on, Modifier.semantics { contentDescription = if (on) "ON" else "OFF" }.tap(null) { s.toggleReminder() })
        Spacer(Modifier.width(8.dp))
        Box(Modifier.height(28.dp)) {
            Drawn(R.drawable.ic_content_copy_black_24dp, Modifier.fillMaxSize(), tint = Palette.manifest.foreground)
        }
        Spacer(Modifier.width(8.dp))
    }
}

@Composable
private fun SwitchView(on: Boolean, modifier: Modifier) {
    val d = LocalDensity.current
    val ctx = LocalContext.current
    val m = Palette.manifest
    val g = remember(on) { SwitchGeometry(ctx, on) }
    val line = remember(d) {
        val paint = Paint().apply { textSize = Math.round(14 * d.density * d.fontScale).toFloat() }
        val fm = paint.fontMetricsInt
        ((fm.bottom - fm.top) / d.density).dp
    }
    // SwitchCompat.onMeasure: height = max(TextView height (empty line + padding 8 dp each side), switch height)
    Box(
        modifier.heightIn(min = maxOf(line + 16.dp, (g.switchHeight / d.density).dp)).drawBehind {
            val pad = 8 * d.density
            // SwitchCompat.onLayout: the switch box loses the thumb's optical insets beyond the track padding on each side
            val ins0 = g.insets
            val opticalLeft = maxOf(0, ins0.left - g.trackPad.left)
            val opticalRight = maxOf(0, ins0.right - g.trackPad.right)
            val right = (size.width - pad).toInt() - opticalRight.toFloat()
            val left = right - g.switchWidth + opticalLeft + opticalRight
            val top = ((size.height - g.switchHeight) / 2f).toInt().toFloat()
            // the track moves in by the thumb's optical insets where they exceed the track's padding (SwitchCompat.draw)
            val ins = g.insets
            g.track.setBounds(
                left.toInt() + maxOf(0, ins.left - g.trackPad.left), top.toInt() + maxOf(0, ins.top - g.trackPad.top),
                right.toInt() - maxOf(0, ins.right - g.trackPad.right), (top + g.switchHeight).toInt() - maxOf(0, ins.bottom - g.trackPad.bottom),
            )
            g.track.colorFilter = android.graphics.PorterDuffColorFilter((if (on) m.accent else m.foreground).copy(alpha = 0.3f).toArgb(), android.graphics.PorterDuff.Mode.SRC_IN)
            g.track.draw(drawContext.canvas.nativeCanvas)
            val thumbInitialLeft = left.toInt() + g.offset + g.trackPad.left
            g.thumb.setBounds(thumbInitialLeft - g.thumbPad.left, top.toInt(), thumbInitialLeft + g.thumbWidth + g.thumbPad.right, (top + g.switchHeight).toInt())
            g.thumb.colorFilter = android.graphics.PorterDuffColorFilter((if (on) m.accent else Color(0xFFE0E0E0)).toArgb(), android.graphics.PorterDuff.Mode.MULTIPLY)
            g.thumb.draw(drawContext.canvas.nativeCanvas)
        },
    )
}

/** SwitchCompat (appcompat 23.1 sources, SwitchCompat.onMeasure / draw / getThumbScrollRange): thumb width without its padding, switch
 *  width = 2 thumbs + max(track padding, thumb optical insets), thumb travel = switch width - thumb width - track padding - optical insets.
 *  Drawables are the Support Library's own. */
private class SwitchGeometry(ctx: android.content.Context, on: Boolean) {
    val thumb = ContextCompat.getDrawable(ctx, if (on) R.drawable.abc_btn_switch_to_on_mtrl_00012 else R.drawable.abc_btn_switch_to_on_mtrl_00001)!!.mutate()
    val track = ContextCompat.getDrawable(ctx, R.drawable.abc_switch_track_mtrl_alpha)!!.mutate()
    val thumbPad = Rect().also { thumb.getPadding(it) }
    val trackPad = Rect().also { track.getPadding(it) }
    val thumbWidth = thumb.intrinsicWidth - thumbPad.left - thumbPad.right
    /** The thumb 9-patch's optical (layout) bounds: SwitchCompat widens the switch and narrows the thumb's travel by them. */
    val insets: android.graphics.Insets = thumb.opticalInsets
    val switchWidth = 2 * thumbWidth + maxOf(trackPad.left, insets.left) + maxOf(trackPad.right, insets.right)
    val switchHeight = maxOf(track.intrinsicHeight, thumb.intrinsicHeight)
    val offset = ((if (on) 1f else 0f) * (switchWidth - thumbWidth - trackPad.left - trackPad.right - insets.left - insets.right) + 0.5f).toInt()
}

/** toDoEnterDateLinearLayout: weight 1; a row (weight 1, gravity top) with the date field (weight 1.5), "@" (weight .2, padding 4 dp,
 *  colorAccent) and the time field (weight 1); the reminder text (weight 2, 14 sp, secondary_text). INVISIBLE without a reminder. */
@Composable
fun DateBlock(s: EditState, modifier: Modifier) {
    val m = Palette.manifest
    if (!s.hasReminder || s.date == null) { Box(modifier); return }
    val d = s.date!!
    // the fields' row (weight 1, gravity top) and the reminder text (weight 2)
    LinearColumn(listOf(1f, 2f), modifier) {
        Row(Modifier.fillMaxWidth()) {
            // a horizontal LinearLayout is baselineAligned by default: "@" sits on the fields' text baseline
            EditField(formatDate("d MMM, yyyy", d), {}, "", Modifier.weight(1.5f).alignByBaseline(), 18f, m.textPrimary, m.textPrimary,
                m.textSecondary, false, VGravity.Center, HGravity.Center, readOnly = true, onClick = { s.picker = true }, fixedHeight = false)
            ViewText("@", 14f, m.accent, Modifier.weight(0.2f).alignByBaseline(), hGravity = HGravity.Center, pad = listOf(4.dp, 4.dp, 4.dp, 4.dp))
            EditField(formatDate("h:mm a", d), {}, "", Modifier.weight(1f).alignByBaseline(), 18f, m.textPrimary, m.textPrimary,
                m.textSecondary, false, VGravity.Center, HGravity.Center, readOnly = true, fixedHeight = false)
        }
        ViewText("Reminder set for ${formatDate("d MMM, yyyy", d)}, ${formatDate("h:mm", d)} ${formatDate("a", d)}", 14f,
            Color(Palette.SECONDARY_TEXT), Modifier.fillMaxSize())
    }
}

/** SwitchCompat (appcompat 23.1): track 9-patch tinted (on: colorAccent at 30 %, off: colorForeground at 30 %), thumb 9-patch tinted
 *  MULTIPLY (on: colorAccent, off: colorSwitchThumbNormal grey300); width = 2 thumb widths, height = thumb height. */
@Composable
fun SwitchCompat(on: Boolean, modifier: Modifier) {
    val ctx = LocalContext.current
    val d = LocalDensity.current.density
    val thumb = remember { ContextCompat.getDrawable(ctx, R.drawable.abc_btn_switch_to_on_mtrl_00001)!! }
    val tw = thumb.intrinsicWidth / d
    val th = thumb.intrinsicHeight / d
    val m = Palette.manifest
    Box(modifier.size((tw * 2).dp, th.dp)) {
        Drawn(R.drawable.abc_switch_track_mtrl_alpha, Modifier.fillMaxSize(), tint = (if (on) m.accent else m.foreground).copy(alpha = 0.3f))
        Drawn(if (on) R.drawable.abc_btn_switch_to_on_mtrl_00012 else R.drawable.abc_btn_switch_to_on_mtrl_00001,
            Modifier.padding(start = if (on) tw.dp else 0.dp).size(tw.dp, th.dp),
            tint = if (on) m.accent else Color(0xFFE0E0E0), mode = android.graphics.PorterDuff.Mode.MULTIPLY)
    }
}

// ---------------------------------------------------------------- settings (PreferenceFragment, platform preference_material.xml)

@Composable
fun SettingsScreen(app: AppState) {
    val p = app.palette
    Column(Modifier.fillMaxSize().background(p.background)) {
        // the activity sets its theme before setContentView: the light toolbar title is ToolbarTitleTextAppearanceLight (white)
        AppToolbar("Minimal", if (p.dark) p.textPrimary else Color.White, nav = R.drawable.abc_ic_ab_back_mtrl_am_alpha, navTint = Color.White,
            onNav = { app.back() })
        // one preference row: paddingStart/End 16 dp, text block padding 16 dp top and bottom, title 16 sp, summary 14 sp, CheckBox at the end
        Row(Modifier.fillMaxWidth().tap(null) { app.switchNight(!p.dark) }.padding(horizontal = 16.dp), verticalAlignment = ViewCenterVertically) {
            Column(Modifier.weight(1f).padding(vertical = 16.dp)) {
                ViewText("Night Mode", 16f, p.textPrimary)
                ViewText(if (p.dark != Defect.on("d9-summary")) "Night mode is on" else "Night mode is off", 14f, p.textSecondary)
            }
            Drawn(if (p.dark) R.drawable.abc_btn_check_to_on_mtrl_015 else R.drawable.abc_btn_check_to_on_mtrl_000,
                Modifier.size(32.dp), tint = if (p.dark) p.accent else p.textSecondary, centred = true)
        }
        Box(Modifier.fillMaxWidth().height(1.dp).background(p.divider))
    }
}

// ---------------------------------------------------------------- about (fragment_about.xml)

@Composable
fun AboutScreen(app: AppState) {
    val p = app.palette
    Column(Modifier.fillMaxSize().background(p.background)) {
        AppToolbar("Minimal", if (p.dark) p.textPrimary else Color.White, nav = R.drawable.abc_ic_ab_back_mtrl_am_alpha, navTint = Color.White,
            onNav = { app.back() })
        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
            Drawn(R.mipmap.ic_launcher, Modifier.padding(top = 50.dp).size(100.dp))
            ViewText("Minimal", 24f, p.viewDefaultText, Modifier.fillMaxWidth(), hGravity = HGravity.Center)
            ViewText("Version: 0.1", 14f, p.viewDefaultText, Modifier.padding(top = 4.dp).fillMaxWidth(), hGravity = HGravity.Center)
            ViewText("Made by Avjinder", 20f, p.viewDefaultText, Modifier.padding(top = 16.dp).fillMaxWidth(), hGravity = HGravity.Center)
            ViewText("You can contact me at", 16f, p.viewDefaultText, Modifier.padding(top = 4.dp).fillMaxWidth(), hGravity = HGravity.Center)
            ViewText("avisekhon2@gmail.com", 16f, p.accent, Modifier.padding(top = 4.dp))
        }
    }
}

// ---------------------------------------------------------------- reminder (fragment_reminder.xml)

@Composable
fun ReminderScreen(app: AppState, item: ToDo) {
    val p = app.palette
    val m = Palette.manifest
    Box(Modifier.fillMaxSize().background(m.background)) {
        Column(Modifier.fillMaxSize()) {
            // the toolbar's title view is created by setSupportActionBar after the fragment's setTheme: light textColorPrimary in light mode
            AppToolbar("Minimal", p.textPrimary)
            // toDoReminderTextViewBody: 150 dp, gravity center|start, paddingLeft 16 dp; the TextView itself is the node
            ViewText(item.text, 20f, Color.White, Modifier.fillMaxWidth().height(150.dp).background(m.primary), vGravity = VGravity.Center,
                pad = listOf(16.dp, 0.dp, 0.dp, 0.dp))
            // toDoReminderLinearLayout: paddingTop 24 dp, horizontal, baselineAligned; margins outside the weights
            Row(Modifier.fillMaxWidth().padding(top = 24.dp)) {
                Spacer(Modifier.width(16.dp))
                Row(Modifier.weight(1.5f).alignByBaseline().semantics { contentDescription = "Snooze" }.padding(8.dp)) {
                    // drawableLeft (24 dp, centred on the content height), drawablePadding 8 dp, text at the top (gravity start)
                    Drawn(if (p.dark) R.drawable.ic_snooze_white_24dp else R.drawable.ic_snooze_black_24dp, Modifier.size(24.dp))
                    ViewText("Snooze", 16f, if (p.dark) Color.White else Color(Palette.SECONDARY_TEXT), Modifier.padding(start = 8.dp), semanticsLabel = null)
                }
                Spacer(Modifier.width(4.dp))
                MaterialSpinner("10 Minutes", Modifier.weight(1.5f).alignByBaseline())
                Spacer(Modifier.width(16.dp))
            }
        }
        // Remove: alignParentBottom, match_parent, button_pressed_background (colorPrimary), 14 sp medium caps, min height 48 dp; the Button is the node
        FloorCenter(Modifier.align(Alignment.BottomCenter).fillMaxWidth().heightIn(min = 48.dp)
            .background(if (Defect.on("d10-remove-colour")) p.accent else m.primary).semantics { contentDescription = "REMOVE" }, horizontal = true) {
            ViewText("REMOVE", 14f, Color.White, typeface = Medium, semanticsLabel = null)
        }
    }
}

/** MaterialSpinner 1.1.0: padding top 4 + 12 + 8 dp (floating label spacings), bottom 8 + 4 dp (underline spacings); the selected item
 *  (spinner_text_view: 16 sp, secondary_text) at the top padding; a 1 dp line over the full width 8 dp below the content; a 12 dp arrow
 *  whose right edge is 8 dp from the end and whose top is 8 dp below the top padding. baseColor = textColorSecondary of the theme. */
@Composable
fun MaterialSpinner(selected: String, modifier: Modifier) {
    // baseColor = colorControlNormal read in the constructor, under the inflation (manifest, dark) theme. On API 21+ AppCompat points it
    // at ?android:textColorSecondary, whose platform selector is colorForeground at secondaryContentAlpha (0.7 dark)
    val line = Palette.manifest.textSecondary
    Box(modifier) {
        Column(Modifier.fillMaxWidth().padding(top = 24.dp)) {
            // the theme's spinner background (spinner_background_material) has paddingEnd 48 dp; MaterialSpinner keeps it as padding
            ViewText(selected, 16f, Color(Palette.SECONDARY_TEXT), Modifier.padding(end = 48.dp).fillMaxWidth())
            Spacer(Modifier.height(8.dp))
            Box(Modifier.fillMaxWidth().height(1.dp).background(line))
            Spacer(Modifier.height(3.dp))
        }
        Canvas(Modifier.align(Alignment.TopEnd).padding(top = 32.dp, end = 8.dp).size(12.dp, 6.dp)) {
            drawPath(Path().apply { moveTo(0f, 0f); lineTo(size.width, 0f); lineTo(size.width / 2, size.height); close() }, line)
        }
    }
}
