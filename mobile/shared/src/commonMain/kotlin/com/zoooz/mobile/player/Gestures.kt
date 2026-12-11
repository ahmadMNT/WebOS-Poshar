package com.zoooz.mobile.player

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.changedToUp
import androidx.compose.ui.input.pointer.pointerInput
import kotlin.math.abs

class PlayerGestures(
    val onTap: () -> Unit,
    /** [right] is true for the right half of the screen. */
    val onDoubleTap: (right: Boolean) -> Unit,
    /** True while a finger rests on the screen, false when it lifts. */
    val onHold: (Boolean) -> Unit,
    /** The finger moved [dragY] pixels, down being positive, on a screen [height] pixels tall. */
    val onSlide: (dragY: Float, height: Float) -> Unit,
)

private enum class Start { LIFTED, SLID, MOVED_AWAY }

/**
 * All the video gestures in one place, so they can't set each other off:
 * a tap, a double tap, pressing and holding, or sliding up and down.
 */
fun Modifier.playerGestures(gestures: () -> PlayerGestures): Modifier = pointerInput(Unit) {
    awaitEachGesture {
        val down = awaitFirstDown()
        // Null means the finger stayed put long enough to count as holding.
        val start: Start? = withTimeoutOrNull(viewConfiguration.longPressTimeoutMillis) {
            var result: Start? = null
            while (result == null) {
                val change = awaitPointerEvent().changes.firstOrNull { it.id == down.id }
                if (change == null) {
                    result = Start.MOVED_AWAY
                } else if (change.changedToUp()) {
                    change.consume()
                    result = Start.LIFTED
                } else {
                    val moved = change.position - down.position
                    if (moved.getDistance() > viewConfiguration.touchSlop) {
                        result = if (abs(moved.y) > abs(moved.x)) Start.SLID else Start.MOVED_AWAY
                    }
                }
            }
            result
        }
        when (start) {
            null -> {
                gestures().onHold(true)
                try {
                    do {
                        val event = awaitPointerEvent()
                        event.changes.forEach { it.consume() }
                    } while (event.changes.any { it.pressed })
                } finally {
                    gestures().onHold(false)
                }
            }
            Start.SLID -> {
                while (true) {
                    val change = awaitPointerEvent().changes.firstOrNull { it.id == down.id }
                    if (change == null || !change.pressed) break
                    gestures().onSlide(change.position.y - change.previousPosition.y, size.height.toFloat())
                    change.consume()
                }
            }
            Start.LIFTED -> {
                val second = withTimeoutOrNull(viewConfiguration.doubleTapTimeoutMillis) { awaitFirstDown() }
                if (second == null) {
                    gestures().onTap()
                } else {
                    val up = waitForUpOrCancellation()
                    if (up != null) {
                        up.consume()
                        gestures().onDoubleTap(second.position.x > size.width / 2)
                    }
                }
            }
            Start.MOVED_AWAY -> {}
        }
    }
}
