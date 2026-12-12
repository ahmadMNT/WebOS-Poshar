package com.zoooz.mobile

import android.app.Activity
import android.content.Context
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat
import com.zoooz.mobile.player.AndroidVideoPlayer
import com.zoooz.mobile.player.VideoPlayer
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions

class AndroidPlatform(private val context: Context) : Platform {
    private val prefs = context.getSharedPreferences("zoooz", Context.MODE_PRIVATE)

    override fun readSaved(): String? = prefs.getString("data", null)

    override fun writeSaved(text: String) {
        prefs.edit().putString("data", text).apply()
    }

    override fun createPlayer(): VideoPlayer = AndroidVideoPlayer(context)
}

@Composable
actual fun SystemBack(enabled: Boolean, onBack: () -> Unit) {
    BackHandler(enabled, onBack)
}

@Composable
actual fun StatusBarIcons(lightPage: Boolean) {
    val view = LocalView.current
    SideEffect {
        val window = (view.context as? Activity)?.window ?: return@SideEffect
        val bars = WindowCompat.getInsetsController(window, view)
        bars.isAppearanceLightStatusBars = lightPage
        bars.isAppearanceLightNavigationBars = lightPage
    }
}

/** The library's camera screen asks for the camera itself and closes as soon as it reads a code. */
@Composable
actual fun rememberQrScanner(prompt: String, denied: String, onScanned: (String) -> Unit): () -> Unit {
    val launcher = rememberLauncherForActivityResult(ScanContract()) { result -> result.contents?.let(onScanned) }
    return remember(prompt) {
        val start: () -> Unit = {
            launcher.launch(
                ScanOptions().setDesiredBarcodeFormats(ScanOptions.QR_CODE).setPrompt(prompt).setBeepEnabled(false).setOrientationLocked(false),
            )
        }
        start
    }
}
