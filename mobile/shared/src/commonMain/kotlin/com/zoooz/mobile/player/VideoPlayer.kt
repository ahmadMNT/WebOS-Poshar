package com.zoooz.mobile.player

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier

data class Track(val id: String, val label: String, val selected: Boolean)

data class PlayerState(
    /** Seconds. [duration] is 0 for live streams. */
    val position: Double = 0.0,
    val duration: Double = 0.0,
    /** The stream opened and can be shown. */
    val ready: Boolean = false,
    /** Playing, or about to once enough has loaded. */
    val playing: Boolean = true,
    val buffering: Boolean = true,
    val failed: Boolean = false,
    val ended: Boolean = false,
    val audio: List<Track> = emptyList(),
    val subtitles: List<Track> = emptyList(),
    val inPictureInPicture: Boolean = false,
)

/** The phone's own video player: ExoPlayer on Android, AVPlayer on iPhone. */
abstract class VideoPlayer {
    var state by mutableStateOf(PlayerState())
        protected set

    abstract fun load(url: String, startAt: Double)

    /** Reads the player's current position and tracks into [state]. */
    abstract fun refresh()
    abstract fun play()
    abstract fun pause()
    abstract fun seekTo(seconds: Double)
    abstract fun setSpeed(speed: Float)
    abstract fun selectAudio(id: String)

    /** Null turns subtitles off. */
    abstract fun selectSubtitle(id: String?)
    abstract val canPictureInPicture: Boolean
    abstract fun enterPictureInPicture()
    abstract fun release()
}

@Composable
expect fun VideoSurface(player: VideoPlayer, subtitleScale: Float, modifier: Modifier)

/** While this is on screen the phone is sideways, stays awake and hides its bars. */
@Composable
expect fun PlayerWindow()

interface Brightness {
    /** 0 is darkest, 1 is brightest. */
    var level: Float
}

/** The screen's brightness; whatever it was comes back when the player closes. */
@Composable
expect fun rememberBrightness(): Brightness
