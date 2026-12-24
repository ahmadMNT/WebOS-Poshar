package com.zoooz.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.SingletonImageLoader
import coil3.compose.LocalPlatformContext
import com.zoooz.mobile.data.Appearance
import com.zoooz.mobile.data.CardShape
import com.zoooz.mobile.data.ChannelLayout
import com.zoooz.mobile.data.SKIP_CHOICES
import com.zoooz.mobile.data.SourceType
import com.zoooz.mobile.data.SubtitleSize
import com.zoooz.mobile.data.TitlePlace
import com.zoooz.mobile.data.ViewSize
import com.zoooz.mobile.data.Kind
import com.zoooz.mobile.data.removeSource
import com.zoooz.mobile.text.Language
import com.zoooz.mobile.text.Word

@Composable
private fun Section(title: String, content: @Composable () -> Unit) {
    val colors = LocalPalette.current
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(colors.panel).padding(14.dp)) {
        Text(title, Modifier.padding(bottom = 10.dp), color = colors.muted, fontSize = 13.sp)
        content()
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Choices(content: @Composable () -> Unit) {
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { content() }
}

@Composable
private fun SizeChoices(sizes: List<ViewSize>, chosen: ViewSize, onChoose: (ViewSize) -> Unit) {
    Choices {
        sizes.forEach { size ->
            val word = when (size) {
                ViewSize.SMALL -> Word.SMALL
                ViewSize.NORMAL -> Word.MEDIUM
                ViewSize.LARGE -> Word.LARGE
                ViewSize.HUGE -> Word.EXTRA_LARGE
            }
            Chip(t(word), size == chosen, { onChoose(size) })
        }
    }
}

@Composable
fun LanguageChoices(app: AppState) {
    Choices {
        Chip("English", app.data.language == Language.EN, { app.store.update { it.copy(language = Language.EN) } })
        Chip("العربية", app.data.language == Language.AR, { app.store.update { it.copy(language = Language.AR) } })
    }
}

@Composable
fun SettingsScreen(app: AppState) {
    val colors = LocalPalette.current
    val data = app.data
    Column(Modifier.fillMaxSize()) {
        Row(Modifier.padding(horizontal = 14.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            BackButton({ app.pop() })
            Heading(t(Word.SETTINGS), Modifier.padding(start = 12.dp))
        }
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(start = 14.dp, end = 14.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Section(t(Word.LANGUAGE)) { LanguageChoices(app) }
            Section(t(Word.APPEARANCE)) {
                Choices {
                    Appearance.entries.forEach { appearance ->
                        Chip(
                            t(if (appearance == Appearance.LIGHT) Word.LIGHT else Word.DARK),
                            data.appearance == appearance,
                            { app.store.update { it.copy(appearance = appearance) } },
                        )
                    }
                }
            }
            Section(t(Word.COLOR)) {
                Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                    PALETTES.forEach { palette ->
                        Box(
                            Modifier.size(38.dp)
                                .border(2.dp, if (data.theme == palette.id) colors.text else colors.panel, CircleShape)
                                .padding(4.dp).clip(CircleShape).background(paletteFor(palette.id, data.appearance).main)
                                .clickable(onClickLabel = palette.id) { app.store.update { it.copy(theme = palette.id) } },
                        )
                    }
                }
            }
            Section(t(Word.SKIP_TIME)) {
                Choices {
                    SKIP_CHOICES.forEach { seconds ->
                        Chip(
                            if (seconds < 60) t(Word.SECONDS, "n" to seconds) else t(Word.MINUTES, "n" to seconds / 60),
                            data.skipSeconds == seconds,
                            { app.store.update { it.copy(skipSeconds = seconds) } },
                        )
                    }
                }
            }
            Section(t(Word.SUBTITLE_SIZE)) {
                Choices {
                    SubtitleSize.entries.forEach { size ->
                        val word = when (size) {
                            SubtitleSize.SMALL -> Word.SMALL
                            SubtitleSize.MEDIUM -> Word.MEDIUM
                            SubtitleSize.LARGE -> Word.LARGE
                        }
                        Chip(t(word), data.subtitleSize == size, { app.store.update { it.copy(subtitleSize = size) } })
                    }
                }
            }
            Section(t(Word.TAB_SIZE)) {
                SizeChoices(ViewSize.entries, data.tabSize) { size -> app.store.update { it.copy(tabSize = size) } }
            }
            // A phone has no room for the biggest cards: they would be one to a row.
            val sizes = if (LocalWide.current) ViewSize.entries else ViewSize.entries - ViewSize.HUGE
            Section(t(Word.ITEM_SIZE)) {
                SizeChoices(sizes, data.itemSize) { size -> app.store.update { it.copy(itemSize = size) } }
            }
            Section(t(Word.ITEM_SHAPE)) {
                Choices {
                    CardShape.entries.forEach { shape ->
                        Chip(t(if (shape == CardShape.TALL) Word.TALL else Word.WIDE), data.cardShape == shape, { app.store.update { it.copy(cardShape = shape) } })
                    }
                }
            }
            Section(t(Word.TITLE_SIZE)) {
                SizeChoices(ViewSize.entries, data.titleSize) { size -> app.store.update { it.copy(titleSize = size) } }
            }
            Section(t(Word.TITLE_PLACE)) {
                Choices {
                    TitlePlace.entries.forEach { place ->
                        Chip(t(if (place == TitlePlace.ON) Word.ON_IMAGE else Word.UNDER_IMAGE), data.titlePlace == place, { app.store.update { it.copy(titlePlace = place) } })
                    }
                }
            }
            Section(t(Word.CHANNEL_LAYOUT)) {
                Choices {
                    ChannelLayout.entries.forEach { layout ->
                        Chip(
                            t(if (layout == ChannelLayout.GRID) Word.GRID else Word.LIST),
                            data.channelLayout == layout,
                            { app.store.update { it.copy(channelLayout = layout) } },
                        )
                    }
                }
            }
            Section(t(Word.HOME_RECENT)) {
                // Tick any of them; with none ticked the row is hidden.
                listOf(Kind.MOVIE to Word.MOVIES, Kind.SERIES to Word.SERIES, Kind.LIVE to Word.LIVE_TV).forEach { (kind, word) ->
                    val on = kind in data.recentKinds
                    Row(
                        Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp))
                            .clickable { app.store.update { it.copy(recentKinds = if (on) it.recentKinds - kind else it.recentKinds + kind) } },
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Checkbox(
                            on, null,
                            Modifier.padding(end = 4.dp),
                            colors = CheckboxDefaults.colors(checkedColor = LocalPalette.current.accent, uncheckedColor = LocalPalette.current.muted, checkmarkColor = LocalPalette.current.ink),
                        )
                        Text(t(word))
                    }
                }
            }
            Section(t(Word.NEW_BANNER)) {
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable { app.store.update { it.copy(newBanner = !it.newBanner) } },
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Checkbox(
                        data.newBanner, null,
                        Modifier.padding(end = 4.dp),
                        colors = CheckboxDefaults.colors(checkedColor = LocalPalette.current.accent, uncheckedColor = LocalPalette.current.muted, checkmarkColor = LocalPalette.current.ink),
                    )
                    Text(t(Word.NEW_BANNER_HELP), color = LocalPalette.current.muted, fontSize = 13.sp)
                }
            }
            Section(t(Word.YOUTUBE_TAB)) {
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable {
                        if (data.youtubeTab && app.tab == Tab.YOUTUBE) app.tab = Tab.HOME
                        app.store.update { it.copy(youtubeTab = !it.youtubeTab) }
                    },
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Checkbox(
                        data.youtubeTab, null,
                        Modifier.padding(end = 4.dp),
                        colors = CheckboxDefaults.colors(checkedColor = LocalPalette.current.accent, uncheckedColor = LocalPalette.current.muted, checkmarkColor = LocalPalette.current.ink),
                    )
                    Text(t(Word.YOUTUBE_TAB_HELP), color = LocalPalette.current.muted, fontSize = 13.sp)
                }
            }
            Section(t(Word.PLAYLISTS)) {
                var removing by remember { mutableStateOf<String?>(null) }
                data.sources.forEach { source ->
                    val active = source.id == data.active?.id
                    Row(
                        Modifier.fillMaxWidth().clickable { app.store.update { it.copy(activeId = source.id) } }.padding(vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(source.name, color = if (active) colors.accent else colors.text)
                            Text(
                                t(if (source.type == SourceType.M3U) Word.M3U_LINK else Word.XTREAM_LOGIN) +
                                    if (active) " · ${t(Word.IN_USE)}" else "",
                                color = colors.muted, fontSize = 12.sp,
                            )
                        }
                        TextButton({ app.push(Screen.AddSource(source.type, source.id)) }) { Text(t(Word.EDIT)) }
                        TextButton({
                            if (removing == source.id) app.store.update { it.removeSource(source.id) } else removing = source.id
                        }) {
                            Text(t(if (removing == source.id) Word.CONFIRM_REMOVE else Word.REMOVE))
                        }
                    }
                }
                Column(Modifier.padding(top = 8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Chip(t(Word.ADD_M3U), false, { app.push(Screen.AddSource(SourceType.M3U)) })
                    Chip(t(Word.ADD_XTREAM), false, { app.push(Screen.AddSource(SourceType.XTREAM)) })
                    Chip(t(Word.RELOAD), false, {
                        app.reload()
                        app.stack.clear()
                        app.tab = Tab.HOME
                    })
                }
            }
            Section(t(Word.IMAGE_CACHE)) {
                val context = LocalPlatformContext.current
                var cleared by remember { mutableStateOf(0) }
                val bytes = remember(cleared) { SingletonImageLoader.get(context).diskCache?.size ?: 0L }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(t(Word.SIZE_MB, "size" to (bytes + 524_288) / 1_048_576), Modifier.weight(1f))
                    TextButton({
                        val loader = SingletonImageLoader.get(context)
                        loader.memoryCache?.clear()
                        loader.diskCache?.clear()
                        cleared++
                    }) { Text(t(Word.CLEAR)) }
                }
            }
        }
    }
}
