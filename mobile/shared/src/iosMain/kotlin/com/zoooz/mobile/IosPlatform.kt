package com.zoooz.mobile

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.window.ComposeUIViewController
import com.zoooz.mobile.player.IosVideoPlayer
import com.zoooz.mobile.player.VideoPlayer
import com.zoooz.mobile.ui.App
import com.zoooz.mobile.ui.PairLinks
import platform.Foundation.NSUserDefaults
import platform.UIKit.UIApplication
import platform.UIKit.UIUserInterfaceStyle
import platform.UIKit.UIViewController
import platform.UIKit.UIWindow
import platform.UIKit.UIWindowScene

private object IosPlatform : Platform {
    override fun readSaved(): String? = NSUserDefaults.standardUserDefaults.stringForKey("zoooz")

    override fun writeSaved(text: String) {
        NSUserDefaults.standardUserDefaults.setObject(text, forKey = "zoooz")
    }

    override fun createPlayer(): VideoPlayer = IosVideoPlayer()
}

/** The screen the iPhone app shows. */
fun MainViewController(): UIViewController = ComposeUIViewController { App(IosPlatform) }

/** The link in the TV's QR code, scanned with the iPhone's camera. */
fun openLink(url: String) {
    PairLinks.pending = url
}

/** iPhones have no Back button; every screen has its own. */
@Composable
actual fun SystemBack(enabled: Boolean, onBack: () -> Unit) {
}

/** The window's style also sets the keyboard to match. */
@Composable
actual fun StatusBarIcons(lightPage: Boolean) {
    LaunchedEffect(lightPage) {
        val style = if (lightPage) UIUserInterfaceStyle.UIUserInterfaceStyleLight else UIUserInterfaceStyle.UIUserInterfaceStyleDark
        UIApplication.sharedApplication.connectedScenes.filterIsInstance<UIWindowScene>()
            .flatMap { it.windows }.filterIsInstance<UIWindow>()
            .forEach { it.overrideUserInterfaceStyle = style }
    }
}

/** Gets the text of the QR code the camera read. */
interface QrResult {
    fun found(text: String)
}

/** The camera screen is written in Swift, with the iPhone's own camera code. It registers itself here at start. */
interface QrScanner {
    fun scan(prompt: String, denied: String, result: QrResult)
}

object QrScanners {
    var scanner: QrScanner? = null
}

@Composable
actual fun rememberQrScanner(prompt: String, denied: String, onScanned: (String) -> Unit): () -> Unit {
    val latest by rememberUpdatedState(onScanned)
    return remember(prompt, denied) {
        val start: () -> Unit = {
            QrScanners.scanner?.scan(prompt, denied, object : QrResult {
                override fun found(text: String) = latest(text)
            })
        }
        start
    }
}
