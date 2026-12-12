package com.zoooz.mobile

import androidx.compose.runtime.Composable
import com.zoooz.mobile.player.VideoPlayer

/** What each phone system has to provide. */
interface Platform {
    fun readSaved(): String?
    fun writeSaved(text: String)
    fun createPlayer(): VideoPlayer
}

/** Dark clock and battery icons on a light page, light ones on a dark page. */
@Composable
expect fun StatusBarIcons(lightPage: Boolean)

/**
 * Opens the camera and hands back the text of the first QR code it reads. The returned function starts it.
 * [prompt] is the hint shown over the camera and [denied] what to say when the camera is not allowed.
 */
@Composable
expect fun rememberQrScanner(prompt: String, denied: String, onScanned: (String) -> Unit): () -> Unit

/** Android's Back button or gesture. iPhones have none, so screens also show a back button. */
@Composable
expect fun SystemBack(enabled: Boolean, onBack: () -> Unit)
