package com.zoooz.mobile.player

import android.app.PictureInPictureParams
import android.content.Context
import android.content.ContextWrapper
import android.content.pm.ActivityInfo
import android.os.Build
import android.provider.Settings
import android.util.Rational
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.annotation.OptIn
import androidx.annotation.RequiresApi
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.app.PictureInPictureModeChangedInfo
import androidx.core.util.Consumer
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.media3.common.util.UnstableApi
import androidx.media3.ui.PlayerView
import androidx.media3.ui.SubtitleView

private fun Context.activity(): ComponentActivity = when (this) {
    is ComponentActivity -> this
    is ContextWrapper -> baseContext.activity()
    else -> error("No activity")
}

/** [automatic] lets Android 12 and newer shrink the video by itself when the viewer goes Home. */
@RequiresApi(26)
private fun pipParams(automatic: Boolean): PictureInPictureParams {
    val params = PictureInPictureParams.Builder().setAspectRatio(Rational(16, 9))
    if (Build.VERSION.SDK_INT >= 31) params.setAutoEnterEnabled(automatic)
    return params.build()
}

@OptIn(UnstableApi::class)
@Composable
actual fun VideoSurface(player: VideoPlayer, subtitleScale: Float, modifier: Modifier) {
    val android = player as AndroidVideoPlayer
    val activity = LocalContext.current.activity()

    AndroidView(
        factory = { context ->
            PlayerView(context).apply {
                useController = false
                this.player = android.exo
            }
        },
        modifier = modifier,
        update = { it.subtitleView?.setFractionalTextSize(SubtitleView.DEFAULT_TEXT_SIZE_FRACTION * subtitleScale) },
        onRelease = { it.player = null },
    )

    if (!android.canPictureInPicture || Build.VERSION.SDK_INT < 26) return

    DisposableEffect(android) {
        android.onEnterPictureInPicture = { activity.enterPictureInPictureMode(pipParams(true)) }
        val mode = Consumer<PictureInPictureModeChangedInfo> {
            android.inPictureInPicture = it.isInPictureInPictureMode
            android.refresh()
        }
        // Before Android 12 the app has to ask for the little window as the viewer leaves.
        val leaving = Runnable {
            if (Build.VERSION.SDK_INT in 26..30 && android.state.playing && !android.state.failed) activity.enterPictureInPictureMode(pipParams(false))
        }
        // Closing the little window, or leaving without one, stops the video.
        val stopped = LifecycleEventObserver { _, event -> if (event == Lifecycle.Event.ON_STOP) android.pause() }
        activity.addOnPictureInPictureModeChangedListener(mode)
        activity.addOnUserLeaveHintListener(leaving)
        activity.lifecycle.addObserver(stopped)
        onDispose {
            activity.removeOnPictureInPictureModeChangedListener(mode)
            activity.removeOnUserLeaveHintListener(leaving)
            activity.lifecycle.removeObserver(stopped)
            activity.setPictureInPictureParams(pipParams(false))
        }
    }
    // Also while it is loading: a stream that pauses for a moment to catch up should still shrink.
    val playing = android.state.playing && !android.state.failed
    LaunchedEffect(playing) { activity.setPictureInPictureParams(pipParams(playing)) }
}

@Composable
actual fun PlayerWindow() {
    val activity = LocalContext.current.activity()
    DisposableEffect(Unit) {
        val orientation = activity.requestedOrientation
        activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        val bars = WindowCompat.getInsetsController(activity.window, activity.window.decorView)
        bars.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        bars.hide(WindowInsetsCompat.Type.systemBars())
        activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        onDispose {
            activity.requestedOrientation = orientation
            bars.show(WindowInsetsCompat.Type.systemBars())
            activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
    }
}

/** Changes only this app's window, so no permission is needed. */
@Composable
actual fun rememberBrightness(): Brightness {
    val activity = LocalContext.current.activity()
    val brightness = remember {
        object : Brightness {
            private var current =
                Settings.System.getInt(activity.contentResolver, Settings.System.SCREEN_BRIGHTNESS, 128) / 255f

            override var level: Float
                get() = current.coerceIn(0f, 1f)
                set(value) {
                    current = value
                    val window = activity.window
                    // Never fully black: the viewer couldn't see to slide it back.
                    window.attributes = window.attributes.apply { screenBrightness = value.coerceIn(0.02f, 1f) }
                }
        }
    }
    DisposableEffect(Unit) {
        onDispose {
            val window = activity.window
            window.attributes = window.attributes.apply { screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE }
        }
    }
    return brightness
}
