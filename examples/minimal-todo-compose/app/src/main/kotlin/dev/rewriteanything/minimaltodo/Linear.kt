package dev.rewriteanything.minimaltodo

import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.unit.Constraints

/**
 * A vertical LinearLayout with LinearLayout's own weight arithmetic (LinearLayout.measureVertical): children with weight null are measured
 * first (wrap_content); the height left over is shared in order, each weighted child getting (int)(weight * remaining / remainingWeight),
 * with what is left carried to the next. Compose's Column rounds each share instead, which moves a child by a pixel.
 */
@Composable
fun LinearColumn(weights: List<Float?>, modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    Layout(content, modifier) { ms, c ->
        require(ms.size == weights.size) { "LinearColumn: ${ms.size} children, ${weights.size} weights" }
        val w = c.maxWidth
        val fixed = ms.mapIndexed { i, m -> if (weights[i] == null) m.measure(Constraints(minWidth = w, maxWidth = w)) else null }
        var remaining = c.maxHeight - fixed.sumOf { it?.height ?: 0 }
        var weightSum = weights.sumOf { (it ?: 0f).toDouble() }.toFloat()
        val placed = ms.mapIndexed { i, m ->
            fixed[i] ?: run {
                val share = (weights[i]!! * remaining / weightSum).toInt()
                remaining -= share
                weightSum -= weights[i]!!
                m.measure(Constraints.fixed(w, share.coerceAtLeast(0)))
            }
        }
        layout(w, c.maxHeight) {
            var y = 0
            placed.forEach { it.place(0, y); y += it.height }
        }
    }
}

/**
 * A horizontal LinearLayout's `center_vertical` (LinearLayout.layoutHorizontal): childTop = paddingTop + (childSpace - childHeight) / 2,
 * integer division. Compose's Alignment.CenterVertically rounds half up, one pixel lower whenever the leftover is odd.
 */
val ViewCenterVertically: Alignment.Vertical = Alignment.Vertical { size, space -> (space - size) / 2 }

/**
 * A horizontal LinearLayout with `gravity="center"` (LinearLayout.measureHorizontal / layoutHorizontal): children with weight null keep
 * their own width; the width left over is shared in order, each weighted child getting (int)(weight * remaining / remainingWeight), the
 * rest carried on; each child is centred vertically with integer division. Fixed-size margins go in as Spacers (weight null).
 */
@Composable
fun LinearRow(weights: List<Float?>, modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    Layout(content, modifier) { ms, c ->
        require(ms.size == weights.size) { "LinearRow: ${ms.size} children, ${weights.size} weights" }
        val h = c.maxHeight
        val fixed = ms.mapIndexed { i, m -> if (weights[i] == null) m.measure(Constraints(maxHeight = h)) else null }
        var remaining = c.maxWidth - fixed.sumOf { it?.width ?: 0 }
        var weightSum = weights.sumOf { (it ?: 0f).toDouble() }.toFloat()
        val placed = ms.mapIndexed { i, m ->
            fixed[i] ?: run {
                val share = (weights[i]!! * remaining / weightSum).toInt()
                remaining -= share
                weightSum -= weights[i]!!
                m.measure(Constraints(minWidth = share.coerceAtLeast(0), maxWidth = share.coerceAtLeast(0), maxHeight = h))
            }
        }
        layout(c.maxWidth, h) {
            var x = 0
            placed.forEach { it.place(x, (h - it.height) / 2); x += it.width }
        }
    }
}
