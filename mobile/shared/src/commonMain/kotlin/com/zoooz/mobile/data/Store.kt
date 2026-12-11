package com.zoooz.mobile.data

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.zoooz.mobile.Platform
import kotlinx.serialization.json.Json

/** The saved data, kept as one piece of JSON on the phone. Screens redraw when it changes. */
class Store(private val platform: Platform) {
    private val json = Json {
        ignoreUnknownKeys = true
        coerceInputValues = true
    }

    var data by mutableStateOf(load())
        private set

    private fun load(): AppData = platform.readSaved()?.let { text ->
        runCatching { json.decodeFromString<AppData>(text) }.getOrNull()
    } ?: AppData()

    fun update(change: (AppData) -> AppData) {
        data = change(data)
        platform.writeSaved(json.encodeToString(data))
    }

    /** Changes what is saved for the playlist in use. */
    fun updateSaved(change: SourceData.() -> SourceData) {
        val id = data.active?.id ?: return
        update { it.copy(perSource = it.perSource + (id to (it.perSource[id] ?: SourceData()).change())) }
    }
}
