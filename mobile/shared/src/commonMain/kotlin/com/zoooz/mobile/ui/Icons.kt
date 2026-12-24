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
    val order = icon("M7 4v16M3.5 16.5L7 20l3.5-3.5M13 6h8M13 12h6M13 18h4")
    val check = icon("M5 12.5l5 5L19.5 7")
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
    val eye = icon("M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0")
    val eyeOff = icon("M3 3l18 18M10.6 6.2A9.6 9.6 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.5 7.6A16 16 0 0 0 2 12s4 7 10 7a9.4 9.4 0 0 0 4-.9")
    val qr = icon("M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5M14 18h2.5M19 14h1M19 18h1M17.5 16h2")
    val remote = icon("M9 2h6a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM12 5v6M9 8h6M10 15h.5M13.5 15h.5M10 18h.5M13.5 18h.5")
    val up = icon("M5 15l7-7 7 7")
    val down = icon("M5 9l7 7 7-7")
    val right = icon("M9 5l7 7-7 7")
    val undo = icon("M9 7L4 12l5 5M4 12h11a5 5 0 0 1 5 5")
    val mute = icon("M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6")
    val dpad = icon("M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0")
    val pointer = icon("M6 3l13 9-6 1-3 6z")
    val home = icon("M4 11l8-7 8 7v9h-5v-6H9v6H4z")
    val movies = icon("M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM8 5v14M16 5v14M3 12h18")
    val series = icon("M5 8h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM6 5h12M8 2.5h8")
    val youtube = icon(outline = "M6 6h12a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z", solid = "M10 9v6l5.2-3z")
    val liveTv = icon("M5 6h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM8 3l4 3 4-3")
}
