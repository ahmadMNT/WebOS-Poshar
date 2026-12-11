package com.zoooz.mobile.player

fun formatTime(seconds: Double): String {
    val total = if (seconds.isFinite()) seconds.toLong().coerceAtLeast(0) else 0
    val h = total / 3600
    val m = (total % 3600) / 60
    val s = (total % 60).toString().padStart(2, '0')
    return if (h > 0) "$h:${m.toString().padStart(2, '0')}:$s" else "$m:$s"
}

/** Where a skip lands, kept inside the video. */
fun seekTarget(position: Double, delta: Double, duration: Double): Double =
    (position + delta).coerceIn(0.0, maxOf(0.0, duration))

/**
 * Brightness after the finger moved by [dragY] pixels (down is positive) on a screen [height] tall.
 * Sliding over most of the screen goes from darkest to brightest.
 */
fun slideBrightness(level: Float, dragY: Float, height: Float): Float =
    (level - dragY / maxOf(1f, height) * 1.2f).coerceIn(0f, 1f)

/** The "Next episode" button appears this close to the end (less for very short videos). */
fun nearEnd(position: Double, duration: Double): Boolean =
    duration > 0 && duration - position <= minOf(60.0, duration * 0.1)
