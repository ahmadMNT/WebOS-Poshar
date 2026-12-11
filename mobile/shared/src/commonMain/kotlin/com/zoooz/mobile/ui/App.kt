/** The whole app: which screen is showing, and the bar along the bottom. */
package com.zoooz.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import coil3.ImageLoader
import coil3.compose.setSingletonImageLoaderFactory
import coil3.network.ktor3.KtorNetworkFetcherFactory
import coil3.svg.SvgDecoder
import com.zoooz.mobile.Platform
import com.zoooz.mobile.SystemBack
import com.zoooz.mobile.data.Episode
import com.zoooz.mobile.data.Item
import com.zoooz.mobile.data.Kind
import com.zoooz.mobile.data.Library
import com.zoooz.mobile.data.SourceType
import com.zoooz.mobile.data.Store
import com.zoooz.mobile.data.addLatest
import com.zoooz.mobile.data.isFavorite
import com.zoooz.mobile.data.removeLatest
import com.zoooz.mobile.data.toggleFavorite
import com.zoooz.mobile.player.PlayerScreen
import com.zoooz.mobile.text.Word

sealed interface Screen {
    data object Settings : Screen
    data class AddSource(val type: SourceType) : Screen
    data class Search(val kind: Kind?) : Screen
    data class Details(val item: Item) : Screen
    data class Playing(
        val item: Item,
        val episode: Episode? = null,
        val episodes: List<Episode> = emptyList(),
        /** The channels that previous and next move through. */
        val queue: List<Item> = emptyList(),
    ) : Screen
}

enum class Tab(val word: Word) { HOME(Word.HOME), MOVIES(Word.MOVIES), SERIES(Word.SERIES), LIVE(Word.LIVE_TV), FAVORITES(Word.FAVORITES) }

private val Tab.icon: ImageVector
    get() = when (this) {
        Tab.HOME -> Icons.home
        Tab.MOVIES -> Icons.movies
        Tab.SERIES -> Icons.series
        Tab.LIVE -> Icons.liveTv
        Tab.FAVORITES -> Icons.heart
    }

class MenuChoice(val label: String, val icon: ImageVector, val action: () -> Unit)

/** The choices that appear after pressing and holding something. */
class Menu(val title: String, val choices: List<MenuChoice>)

class AppState(val platform: Platform) {
    val store = Store(platform)
    var tab by mutableStateOf(Tab.HOME)
    val stack = mutableStateListOf<Screen>()
    var menu by mutableStateOf<Menu?>(null)

    /** Raised to make screens load the playlist again. */
    var generation by mutableStateOf(0)
        private set
    private val libraries = mutableMapOf<String, Library>()

    val data get() = store.data
    val saved get() = store.data.saved

    fun library(): Library {
        val source = data.active ?: error("No playlist")
        return libraries.getOrPut(source.id) { Library(source) }
    }

    fun reload() {
        data.active?.let { libraries.remove(it.id) }
        generation++
    }

    fun push(screen: Screen) {
        stack.add(screen)
    }

    fun pop() {
        stack.removeLastOrNull()
    }

    /** A channel starts playing; a movie or series shows its page first. */
    fun open(item: Item, queue: List<Item> = emptyList()) {
        if (item.kind == Kind.LIVE) play(item, queue = queue.filter { it.kind == Kind.LIVE })
        else push(Screen.Details(item))
    }

    fun play(item: Item, episode: Episode? = null, episodes: List<Episode> = emptyList(), queue: List<Item> = emptyList()) {
        store.updateSaved { addLatest(item) }
        push(Screen.Playing(item, episode, episodes, queue))
    }
}

/** Returns what to do when a title is pressed and held. */
@Composable
fun itemMenu(app: AppState, inLatest: Boolean = false): (Item) -> Unit {
    val language = LocalLanguage.current
    return { item ->
        val favorite = app.saved.isFavorite(item)
        app.menu = Menu(
            item.name,
            listOfNotNull(
                MenuChoice(
                    (if (favorite) Word.REMOVE_FAVORITE else Word.ADD_FAVORITE).text(language),
                    if (favorite) Icons.heartFull else Icons.heart,
                ) { app.store.updateSaved { toggleFavorite(item) } },
                if (inLatest) MenuChoice(Word.REMOVE_LATEST.text(language), Icons.close) {
                    app.store.updateSaved { removeLatest(item) }
                } else null,
            ),
        )
    }
}

@Composable
fun App(platform: Platform) {
    setSingletonImageLoaderFactory { context ->
        ImageLoader.Builder(context).components {
            add(KtorNetworkFetcherFactory())
            // Some providers send channel logos as SVG.
            add(SvgDecoder.Factory())
        }.build()
    }
    val app = remember { AppState(platform) }
    val data = app.data
    AppTheme(data.theme, data.language) {
        val top = app.stack.lastOrNull()
        SystemBack(enabled = top != null || app.tab != Tab.HOME) {
            if (app.stack.isNotEmpty()) app.pop() else app.tab = Tab.HOME
        }
        val states = rememberSaveableStateHolder()
        val source = data.active?.id
        when {
            top is Screen.Playing -> PlayerScreen(app, top)
            top != null -> states.SaveableStateProvider("screen ${app.stack.size} ${top.hashCode()}") {
                Box(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding()) {
                    when (top) {
                        Screen.Settings -> SettingsScreen(app)
                        is Screen.AddSource -> AddSourceScreen(app, top.type)
                        is Screen.Search -> SearchScreen(app, top.kind)
                        is Screen.Details -> DetailsScreen(app, top.item)
                        is Screen.Playing -> {}
                    }
                }
            }
            source == null -> WelcomeScreen(app)
            else -> Column(Modifier.fillMaxSize()) {
                Box(Modifier.weight(1f).fillMaxWidth().statusBarsPadding()) {
                    states.SaveableStateProvider("tab ${app.tab} $source ${app.generation}") {
                        when (app.tab) {
                            Tab.HOME -> HomeScreen(app)
                            Tab.MOVIES -> BrowseScreen(app, Kind.MOVIE)
                            Tab.SERIES -> BrowseScreen(app, Kind.SERIES)
                            Tab.LIVE -> BrowseScreen(app, Kind.LIVE)
                            Tab.FAVORITES -> FavoritesScreen(app)
                        }
                    }
                }
                BottomBar(app)
            }
        }
        app.menu?.let { menu -> MenuDialog(menu) { app.menu = null } }
    }
}

@Composable
private fun BottomBar(app: AppState) {
    val colors = LocalPalette.current
    Row(Modifier.fillMaxWidth().background(colors.panel).navigationBarsPadding().padding(top = 8.dp, bottom = 6.dp)) {
        Tab.entries.forEach { tab ->
            val chosen = tab == app.tab
            val color = if (chosen) colors.light else colors.muted
            Column(
                Modifier.weight(1f).clickable { app.tab = tab }.padding(vertical = 3.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Icon(tab.icon, null, Modifier.size(23.dp), tint = color)
                Text(
                    t(tab.word),
                    Modifier.padding(top = 3.dp),
                    color = color,
                    fontSize = 11.sp,
                    fontWeight = if (chosen) FontWeight.Bold else FontWeight.Normal,
                    maxLines = 1,
                )
            }
        }
    }
}

@Composable
private fun MenuDialog(menu: Menu, onClose: () -> Unit) {
    val colors = LocalPalette.current
    Dialog(onDismissRequest = onClose) {
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(colors.panel).padding(vertical = 12.dp)) {
            Text(menu.title, Modifier.padding(horizontal = 22.dp, vertical = 8.dp), color = colors.light, fontWeight = FontWeight.Bold, maxLines = 2)
            menu.choices.forEach { choice ->
                Row(
                    Modifier.fillMaxWidth().clickable { onClose(); choice.action() }.padding(horizontal = 22.dp, vertical = 15.dp),
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(choice.icon, null, Modifier.size(22.dp), tint = colors.text)
                    Text(choice.label, color = colors.text)
                }
            }
        }
    }
}
