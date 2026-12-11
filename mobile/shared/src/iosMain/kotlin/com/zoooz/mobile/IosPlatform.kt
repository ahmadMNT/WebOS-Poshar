package com.zoooz.mobile

import androidx.compose.runtime.Composable
import androidx.compose.ui.window.ComposeUIViewController
import com.zoooz.mobile.player.IosVideoPlayer
import com.zoooz.mobile.player.VideoPlayer
import com.zoooz.mobile.ui.App
import platform.Foundation.NSUserDefaults
import platform.UIKit.UIViewController

private object IosPlatform : Platform {
    override fun readSaved(): String? = NSUserDefaults.standardUserDefaults.stringForKey("zoooz")

    override fun writeSaved(text: String) {
        NSUserDefaults.standardUserDefaults.setObject(text, forKey = "zoooz")
    }

    override fun createPlayer(): VideoPlayer = IosVideoPlayer()
}

/** The screen the iPhone app shows. */
fun MainViewController(): UIViewController = ComposeUIViewController { App(IosPlatform) }

/** iPhones have no Back button; every screen has its own. */
@Composable
actual fun SystemBack(enabled: Boolean, onBack: () -> Unit) {
}
