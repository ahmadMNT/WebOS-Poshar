@file:OptIn(ExperimentalForeignApi::class)

package com.zoooz.mobile.player

import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.UIKitInteropProperties
import androidx.compose.ui.viewinterop.UIKitView
import kotlinx.cinterop.ExperimentalForeignApi
import platform.UIKit.UIApplication
import platform.UIKit.UIDevice
import platform.UIKit.UIUserInterfaceIdiomPad
import platform.UIKit.UIInterfaceOrientationMaskLandscape
import platform.UIKit.UIInterfaceOrientationMaskPortrait
import platform.UIKit.UIScreen
import platform.UIKit.UIWindow
import platform.UIKit.UIWindowScene
import platform.UIKit.UIWindowSceneGeometryPreferencesIOS
import platform.UIKit.setNeedsUpdateOfSupportedInterfaceOrientations

@OptIn(ExperimentalComposeUiApi::class)
@Composable
actual fun VideoSurface(player: VideoPlayer, subtitleScale: Float, modifier: Modifier) {
    val ios = player as IosVideoPlayer
    UIKitView(
        factory = { ios.view },
        modifier = modifier,
        update = { ios.setSubtitleScale(subtitleScale) },
        // Touches belong to the player's gestures, not to the video view.
        properties = UIKitInteropProperties(interactionMode = null),
    )
}

/** Which way the iPhone may be held right now. The app delegate asks this. */
object Orientation {
    var landscape = false
        private set

    fun turn(toLandscape: Boolean) {
        landscape = toLandscape
        // An iPad stays the way it is held.
        if (UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPad) return
        val scene = UIApplication.sharedApplication.connectedScenes.filterIsInstance<UIWindowScene>().firstOrNull() ?: return
        (scene.windows.firstOrNull() as? UIWindow)?.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
        val mask = if (toLandscape) UIInterfaceOrientationMaskLandscape else UIInterfaceOrientationMaskPortrait
        scene.requestGeometryUpdateWithPreferences(UIWindowSceneGeometryPreferencesIOS(interfaceOrientations = mask), errorHandler = null)
    }
}

@Composable
actual fun PlayerWindow() {
    DisposableEffect(Unit) {
        Orientation.turn(true)
        UIApplication.sharedApplication.idleTimerDisabled = true
        onDispose {
            Orientation.turn(false)
            UIApplication.sharedApplication.idleTimerDisabled = false
        }
    }
}

/** iPhone has one brightness for the whole screen, so the old value is put back afterwards. */
@Composable
actual fun rememberBrightness(): Brightness {
    val brightness = remember {
        object : Brightness {
            val before = UIScreen.mainScreen.brightness

            // Kept here rather than read back from the system: the simulator ignores changes,
            // which would leave the level bar stuck.
            private var current = before.toFloat()

            override var level: Float
                get() = current
                set(value) {
                    current = value
                    UIScreen.mainScreen.brightness = value.toDouble()
                }
        }
    }
    DisposableEffect(Unit) {
        onDispose { UIScreen.mainScreen.brightness = brightness.before }
    }
    return brightness
}
