package dev.rewriteanything.driftnote

// React Native layout in Compose: Yoga's float layout and pixel-grid snapping.
//
// Why this exists. Yoga (RN's layout engine) keeps sizes as floats (8 dp = 22.5 px at 2.8125 px/dp) and
// snaps only at the end, per node and relative to its parent (roundLayoutResultsToPixelGrid in
// yoga/algorithm/PixelGrid.cpp): the offset inside the parent is rounded half up (0.0001 tolerance), and
// for a text node (Paragraph, YGNodeTypeText) the offset is rounded DOWN, so a text with a fractional
// top sits up to 1 px higher than a box would. Compose rounds every Dp to px on its own, so x.5 px sizes
// all round the same way and a page drifts 1 to 3 px against RN. Constraints only carry ints, so a
// modifier cannot fix this: the containers have to keep the float sizes themselves.
//
// What it does. `RNView` is a flexbox container for the subset RN apps use (row or column, gap, padding,
// flex grow, align-items, justify-content, wrap, scroll). Float sizes in px flow up from the children
// (RNNode.fracW/fracH, read through parent data); every child is placed at the snapped float offset.
// Text leaves (`Modifier.rnLeaf(text = true)`) take part with their measured pixel size.
//
// Sources: facebook/yoga PixelGrid.cpp, CalculateLayout.cpp (react-native/ReactCommon/yoga/yoga/algorithm);
// see mappings/layout-rules.md for the evidence.
//
// Limits (documented, not hidden): a child's int size is round(float size), not
// round(absRight) - round(absLeft) as in Yoga, so a background can differ by one pixel from RN's; row
// `stretch` is treated as `start`; no shrink, no absolute positioning, no min/max except `minWidth`;
// the scroll offset is a whole number of pixels (only the first viewport is compared). Borders are drawn inside the
// box but only take layout space when `LocalRNBorderInset` provides true (RN: padding + borderWidth).
import androidx.compose.foundation.border
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.rememberScrollableState
import androidx.compose.foundation.gestures.scrollable
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.statusBars
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.ParentDataModifier
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.math.floor
import kotlin.math.max

/** YGRoundValueToPixelGrid for one value: half rounds up, 0.0001 px tolerance (Yoga's inexactEquals). */
fun rnRound(px: Float): Float = floor(px + 0.5f + 0.0001f)

/** The same for a text node's offset: anything that is not a whole pixel rounds down. */
fun rnRoundText(px: Float): Float {
    val whole = rnRound(px)
    return if (kotlin.math.abs(px - whole) < 0.0001f) whole else floor(px)
}

private fun rnRoundInt(px: Float): Int = rnRound(px).toInt()

enum class RNAlign { Stretch, Start, Center, End }

enum class RNJustify { Start, Center, End, SpaceBetween }

/** Padding in dp. Use `rnPad(16.dp)`, `rnPad(h = 16.dp, v = 8.dp)` or name the sides. */
data class RNPad(val start: Dp = 0.dp, val top: Dp = 0.dp, val end: Dp = 0.dp, val bottom: Dp = 0.dp)

fun rnPad(all: Dp) = RNPad(all, all, all, all)

fun rnPad(h: Dp = 0.dp, v: Dp = 0.dp) = RNPad(h, v, h, v)

/** Float layout state of one node. `fracW/fracH` go up to the parent, `assign*` come down from it. */
class RNNode {
    var fracW = 0f
    var fracH = 0f
    var assignW = Float.NaN
    var assignH = Float.NaN
    var fixedW = Float.NaN
    var fixedH = Float.NaN
    var flex = 0f
    var selfAlign: RNAlign? = null
    var leaf = false
    var text = false
    var shrink = false
    var mL = 0f
    var mT = 0f
    var mR = 0f
    var mB = 0f
    /** Unrounded absolute top in px, set by the parent right before it measures this node (NaN = unknown). */
    var absY = Float.NaN
}

private class RNData(val node: RNNode) : ParentDataModifier {
    override fun Density.modifyParentData(parentData: Any?): Any = node
}

private val LocalInRN = compositionLocalOf { false }

/** Opt in (provide `true` at the root) when borders must take layout space like RN's: padding + borderWidth. Off by default. */
val LocalRNBorderInset = compositionLocalOf { false }

/** Opt-in: stretched children of a content-sized column take the width of its widest child (Yoga). Off keeps older ports unchanged. */
val LocalRNRestretch = compositionLocalOf { false }

/**
 * Opt-in: Yoga rounds every frame from absolute positions (`round(top + height) - round(top)`), so two cards with the same
 * content can differ by a pixel. With this on, heights and child offsets of column stacks are rounded that way.
 */
val LocalRNAbsRound = compositionLocalOf { false }

/**
 * Makes a plain composable (a text, an `AndroidView`) a leaf of an `RNView`: its measured pixel size is
 * its float size. `text = true` marks an RN `<Text>` (offsets round down). `flex` is RN `flex: n`, `alignSelf` RN `alignSelf`.
 */
@Composable
fun Modifier.rnLeaf(flex: Float = 0f, alignSelf: RNAlign? = null, text: Boolean = false, margin: RNPad = RNPad(), shrink: Boolean = false): Modifier {
    val node = remember { RNNode() }
    node.setMargin(margin, LocalDensity.current.density)
    node.leaf = true
    node.text = text
    node.shrink = shrink
    node.flex = flex
    node.selfAlign = alignSelf
    return this.then(RNData(node))
}

private fun RNNode.setMargin(m: RNPad, sc: Float) {
    mL = m.start.value * sc
    mT = m.top.value * sc
    mR = m.end.value * sc
    mB = m.bottom.value * sc
}

/** The status bar height in px as a Dp, for `rnPad(top = ...)`: RN's `useSafeAreaInsets().top`. */
@Composable
fun rnStatusBarTop(): Dp {
    val d = LocalDensity.current
    return with(d) { WindowInsets.statusBars.getTop(d).toDp() }
}

/** One pixel in dp (RN `StyleSheet.hairlineWidth` on this screen). */
@Composable
fun rnHairline(): Dp = with(LocalDensity.current) { 1f.toDp() }

@Composable
fun RNView(
    modifier: Modifier = Modifier,
    row: Boolean = false,
    gap: Dp = 0.dp,
    pad: RNPad = RNPad(),
    align: RNAlign = RNAlign.Stretch,
    justify: RNJustify = RNJustify.Start,
    width: Dp = Dp.Unspecified,
    height: Dp = Dp.Unspecified,
    minWidth: Dp = Dp.Unspecified,
    margin: RNPad = RNPad(),
    flex: Float = 0f,
    alignSelf: RNAlign? = null,
    wrap: Boolean = false,
    scroll: Boolean = false,
    /** Round the float size to whole pixels before the parent stacks it (RN lists that stack measured heights). */
    snap: Boolean = false,
    shape: Shape? = null,
    background: Color = Color.Unspecified,
    border: Dp = 0.dp,
    borderColor: Color = Color.Transparent,
    behind: (DrawScope.(widthPx: Float, heightPx: Float) -> Unit)? = null,
    content: @Composable () -> Unit,
) {
    val inRN = LocalInRN.current
    val restretch = LocalRNRestretch.current
    val absRound = LocalRNAbsRound.current
    val density = LocalDensity.current
    val sc = density.density
    val node = remember { RNNode() }
    node.flex = flex
    node.selfAlign = alignSelf
    node.setMargin(margin, sc)
    node.fixedW = if (width == Dp.Unspecified) Float.NaN else width.value * sc
    node.fixedH = if (height == Dp.Unspecified) Float.NaN else height.value * sc
    val minW = if (minWidth == Dp.Unspecified) 0f else minWidth.value * sc
    // RN borders sit inside the box and take layout space: they add to the padding (Yoga: padding + border).
    val bw = if (border > 0.dp && LocalRNBorderInset.current) border.value * sc else 0f
    val padL = pad.start.value * sc + bw
    val padT = pad.top.value * sc + bw
    val padR = pad.end.value * sc + bw
    val padB = pad.bottom.value * sc + bw
    val gapPx = gap.value * sc

    var scrollPx by remember { mutableIntStateOf(0) }
    var maxScroll = 0
    var deco = modifier
    if (scroll) {
        deco = deco.clipToBounds().scrollable(
            orientation = Orientation.Vertical,
            state = rememberScrollableState { d ->
                val old = scrollPx
                scrollPx = (old - d.toInt()).coerceIn(0, maxScroll)
                (old - scrollPx).toFloat()
            },
        )
    }
    if (shape != null) deco = deco.clip(shape)
    if (background != Color.Unspecified) deco = deco.background(background, shape ?: androidx.compose.ui.graphics.RectangleShape)
    if (border > 0.dp && shape != null) deco = deco.border(border, borderColor, shape)
    if (behind != null) deco = deco.drawBehind { behind(size.width, size.height) }

    CompositionLocalProvider(LocalInRN provides true) {
        Layout(content, deco.then(RNData(node))) { measurables, c ->
            val myAbsY = if (!absRound) Float.NaN else if (!inRN) 0f else node.absY
            val useAbs = !myAbsY.isNaN()
            var fw = if (node.assignW.isNaN()) node.fixedW else node.assignW
            var fh = if (node.assignH.isNaN()) node.fixedH else node.assignH
            if (!inRN) {
                if (fw.isNaN() && c.hasBoundedWidth) fw = c.maxWidth.toFloat()
                if (fh.isNaN() && c.hasBoundedHeight) fh = c.maxHeight.toFloat()
            }
            val innerW = fw - padL - padR
            val innerH = fh - padT - padB
            val mainFixed = if (row) innerW else innerH
            val crossFixed = if (row) innerH else innerW
            val n = measurables.size
            val nodes = Array(n) { measurables[it].parentData as? RNNode }
            val placeables = arrayOfNulls<Placeable>(n)
            val fm = FloatArray(n)
            val fc = FloatArray(n)

            fun constraintsFor(aw: Float, ah: Float, maxMain: Float): Constraints {
                val maxWf = if (aw.isNaN()) (if (row && !maxMain.isNaN()) maxMain else innerW) else aw
                val maxHf = if (ah.isNaN()) (if (!row && !maxMain.isNaN()) maxMain else innerH) else ah
                val unboundedMain = scroll && !row
                val minWi = if (aw.isNaN()) 0 else rnRoundInt(aw)
                val maxWi = if (aw.isNaN()) (if (maxWf.isNaN()) Constraints.Infinity else floor(maxWf).toInt().coerceAtLeast(0)) else minWi
                val minHi = if (ah.isNaN()) 0 else rnRoundInt(ah)
                val maxHi = if (ah.isNaN()) (if (maxHf.isNaN() || unboundedMain) Constraints.Infinity else floor(maxHf).toInt().coerceAtLeast(0)) else minHi
                return Constraints(minWi, maxWi.coerceAtLeast(minWi), minHi, maxHi.coerceAtLeast(minHi))
            }

            fun measureKid(i: Int, assignMain: Float, assignCross: Float, maxMain: Float = Float.NaN) {
                val kn = nodes[i]
                val mMain = if (kn == null) 0f else if (row) kn.mL + kn.mR else kn.mT + kn.mB
                val mCross = if (kn == null) 0f else if (row) kn.mT + kn.mB else kn.mL + kn.mR
                val crossFixedKid = kn != null && !(if (row) kn.fixedH else kn.fixedW).isNaN()
                val cross = if (kn == null || crossFixedKid || kn.ownsCross(align, row)) Float.NaN else assignCross - mCross
                val main = assignMain - mMain
                val aw = if (row) main else cross
                val ah = if (row) cross else main
                if (kn != null) {
                    kn.assignW = aw
                    kn.assignH = ah
                }
                val p = measurables[i].measure(constraintsFor(aw, ah, maxMain))
                placeables[i] = p
                val w = when {
                    kn == null -> p.width.toFloat()
                    kn.leaf -> if (kn.assignW.isNaN()) p.width.toFloat() else kn.assignW
                    else -> kn.fracW
                }
                val h = when {
                    kn == null -> p.height.toFloat()
                    kn.leaf -> if (kn.assignH.isNaN()) p.height.toFloat() else kn.assignH
                    else -> kn.fracH
                }
                fm[i] = (if (row) w else h) + mMain
                fc[i] = (if (row) h else w) + mCross
            }

            val offX = FloatArray(n)
            val offY = FloatArray(n)
            var ownW: Float
            var ownH: Float

            if (wrap) {
                for (i in 0 until n) measureKid(i, Float.NaN, Float.NaN)
                var x = 0f
                var y = 0f
                var lineH = 0f
                var maxX = 0f
                for (i in 0 until n) {
                    if (x > 0f && x + fm[i] > innerW + 0.0001f) {
                        y += lineH + gapPx
                        x = 0f
                        lineH = 0f
                    }
                    offX[i] = padL + x
                    offY[i] = padT + y
                    x += fm[i] + gapPx
                    lineH = max(lineH, fc[i])
                    maxX = max(maxX, x - gapPx)
                }
                val contentH = y + lineH
                ownW = if (fw.isNaN()) maxX + padL + padR else fw
                ownH = if (fh.isNaN()) contentH + padT + padB else fh
            } else {
                // Children with a fixed or content size first, then the flex children share what is left.
                var used = 0f
                var flexTotal = 0f
                // Yoga: a content-sized column of text children is as wide as its widest child, and all of them stretch to it.
                // (Intrinsic widths: Compose allows only one measure() per child.)
                val crossEff = if (restretch && !row && crossFixed.isNaN() && n > 1 && nodes.all { it?.text == true && it.flex <= 0f }) {
                    (0 until n).maxOf { measurables[it].maxIntrinsicWidth(Int.MAX_VALUE) + ((nodes[it]?.mL ?: 0f) + (nodes[it]?.mR ?: 0f)).toInt() }.toFloat()
                } else crossFixed
                var flexSeen = false
                for (i in 0 until n) {
                    val f = nodes[i]?.flex ?: 0f
                    if (nodes[i]?.shrink == true) flexSeen = true
                    if (f > 0f) {
                        flexSeen = true
                        nodes[i]?.absY = Float.NaN
                        flexTotal += f
                    } else if (nodes[i]?.shrink != true) {
                        nodes[i]?.absY = if (useAbs && !row && !flexSeen) myAbsY + padT + used + gapPx * i + (nodes[i]?.mT ?: 0f) else Float.NaN
                        measureKid(i, Float.NaN, crossEff)
                        used += fm[i]
                    }
                }
                val gaps = if (n > 1) gapPx * (n - 1) else 0f
                // RN `flexShrink: 1`: the content size, but never more than what the others leave.
                for (i in 0 until n) {
                    if (nodes[i]?.shrink == true && (nodes[i]?.flex ?: 0f) <= 0f) {
                        measureKid(i, Float.NaN, crossFixed, if (mainFixed.isNaN()) Float.NaN else max(0f, mainFixed - used - gaps))
                        used += fm[i]
                    }
                }
                val remaining = if (mainFixed.isNaN()) 0f else max(0f, mainFixed - used - gaps)
                for (i in 0 until n) {
                    val f = nodes[i]?.flex ?: 0f
                    if (f > 0f) {
                        // every earlier sibling is measured by now (non-flex first, then shrink, then flex in order)
                        nodes[i]?.absY = if (useAbs && !row) myAbsY + padT + (0 until i).sumOf { fm[it].toDouble() }.toFloat() + gapPx * i + (nodes[i]?.mT ?: 0f) else Float.NaN
                        measureKid(i, if (mainFixed.isNaN()) Float.NaN else remaining * f / flexTotal, crossFixed)
                        used += fm[i]
                    }
                }
                val contentMain = used + gaps
                val contentCross = fc.maxOrNull() ?: 0f
                val ownMain = if (mainFixed.isNaN()) contentMain else mainFixed
                val ownCross = if (crossFixed.isNaN()) contentCross else crossFixed
                val free = ownMain - contentMain
                val start = when (justify) {
                    RNJustify.Start, RNJustify.SpaceBetween -> 0f
                    RNJustify.Center -> free / 2
                    RNJustify.End -> free
                }
                val step = gapPx + if (justify == RNJustify.SpaceBetween && n > 1) free / (n - 1) else 0f
                var pos = (if (row) padL else padT) + start
                for (i in 0 until n) {
                    val a = nodes[i]?.selfAlign ?: align
                    val crossStart = if (row) padT else padL
                    val co = when (a) {
                        RNAlign.Stretch, RNAlign.Start -> crossStart
                        RNAlign.Center -> crossStart + (ownCross - fc[i]) / 2
                        RNAlign.End -> crossStart + ownCross - fc[i]
                    }
                    val kn = nodes[i]
                    val mS = if (kn == null) 0f else if (row) kn.mL else kn.mT
                    val mC = if (kn == null) 0f else if (row) kn.mT else kn.mL
                    if (row) {
                        offX[i] = pos + mS
                        offY[i] = co + mC
                    } else {
                        offX[i] = co + mC
                        offY[i] = pos + mS
                    }
                    pos += fm[i] + step
                }
                ownW = if (fw.isNaN()) (if (row) contentMain else contentCross) + padL + padR else fw
                ownH = if (fh.isNaN()) (if (row) contentCross else contentMain) + padT + padB else fh
                if (scroll && !row) maxScroll = max(0, rnRoundInt(contentMain + padT + padB - ownH))
            }
            ownW = max(ownW, minW)
            if (snap && !useAbs) {
                ownW = rnRound(ownW)
                ownH = rnRound(ownH)
            }
            node.fracW = ownW
            node.fracH = ownH
            val w = rnRoundInt(ownW).coerceIn(c.minWidth, c.maxWidth)
            val h = (if (useAbs) (rnRound(myAbsY + ownH) - rnRound(myAbsY)).toInt() else rnRoundInt(ownH)).coerceIn(c.minHeight, c.maxHeight)
            layout(w, h) {
                for (i in 0 until n) {
                    val t = nodes[i]?.text == true
                    val x = if (t) rnRoundText(offX[i]) else rnRound(offX[i])
                    val y = if (t) rnRoundText(offY[i]) else if (useAbs) rnRound(myAbsY + offY[i]) - rnRound(myAbsY) else rnRound(offY[i])
                    placeables[i]?.place(x.toInt(), y.toInt() - scrollPx)
                }
            }
        }
    }
}

/** A child that is not stretched (centred, start or end aligned, or in a row) keeps its own cross size. */
private fun RNNode.ownsCross(align: RNAlign, row: Boolean): Boolean {
    val a = selfAlign ?: align
    return a != RNAlign.Stretch || row
}
