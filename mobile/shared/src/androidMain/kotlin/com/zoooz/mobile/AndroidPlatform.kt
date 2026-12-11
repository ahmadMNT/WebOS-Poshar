package com.zoooz.mobile

import android.content.Context
import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import com.zoooz.mobile.player.AndroidVideoPlayer
import com.zoooz.mobile.player.VideoPlayer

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
