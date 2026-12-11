package com.zoooz.mobile.ui

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.addPathNodes
import androidx.compose.ui.unit.dp

/** The same icons as the mockup, drawn on a 24×24 grid. */
object Icons {
    private fun icon(outline: String? = null, solid: String? = null): ImageVector {
        val builder = ImageVector.Builder(defaultWidth = 24.dp, defaultHeight = 24.dp, viewportWidth = 24f, viewportHeight = 24f)
        if (solid != null) builder.addPath(addPathNodes(solid), fill = SolidColor(Color.Black))
        if (outline != null) {
            builder.addPath(
                addPathNodes(outline),
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 1.9f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            )
        }
        return builder.build()
    }

    private const val HEART = "M12 20s-8-4.9-8-11a4.4 4.4 0 0 1 8-2.6A4.4 4.4 0 0 1 20 9c0 6.1-8 11-8 11z"

    val search = icon("M4 11a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M20 20l-3.8-3.8")
    val settings = icon(
        "M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M12 2.5l1.6 2.7 3.1-.5.5 3.1 2.8 1.6-1.4 2.6 1.4 2.6-2.8 1.6-.5 3.1-3.1-.5L12 21.5l-1.6-2.7-3.1.5-.5-3.1L4 14.6 5.4 12 4 9.4l2.8-1.6.5-3.1 3.1.5z",
    )
    val heart = icon(HEART)
    val heartFull = icon(outline = HEART, solid = HEART)
    val play = icon(solid = "M7 4.5v15l12-7.5z")
    val pause = icon(solid = "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z")
    val back = icon("M15 5l-7 7 7 7")
    val close = icon("M6 6l12 12M18 6L6 18")
    val pin = icon("M9 4h6l-1 6 3 3H7l3-3zM12 13v7")
    val episodes = icon("M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5")
    val restart = icon("M5 5v5h5M5.5 10a7 7 0 1 1 1 6")
    val previous = icon(outline = "M6 5v14", solid = "M18 5v14L8 12z")
    val next = icon(outline = "M18 5v14", solid = "M6 5v14l10-7z")
    val subtitles = icon("M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM7 11h4M14 11h3M7 15h7")
    val audio = icon("M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11")
    val pictureInPicture = icon(
        outline = "M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z",
        solid = "M12 12h7v5h-7z",
    )
    val forward = icon(solid = "M3 5.5v13l9-6.5zM12 5.5v13l9-6.5z")
    val rewind = icon(solid = "M21 5.5v13l-9-6.5zM12 5.5v13l-9-6.5z")
    val sun = icon(
        "M7.5 12a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8",
    )
    val home = icon("M4 11l8-7 8 7v9h-5v-6H9v6H4z")
    val movies = icon("M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM8 5v14M16 5v14M3 12h18")
    val series = icon("M5 8h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM6 5h12M8 2.5h8")
    val liveTv = icon("M5 6h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM8 3l4 3 4-3")
}
