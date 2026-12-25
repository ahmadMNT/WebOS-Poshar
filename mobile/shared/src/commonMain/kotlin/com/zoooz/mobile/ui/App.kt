/** The whole app: which screen is showing, and the bar along the bottom. */
package com.zoooz.mobile.ui

import org.jetbrains.compose.resources.painterResource
import com.zoooz.mobile.res.logo
import com.zoooz.mobile.res.Res
import androidx.compose.ui.graphics.Color
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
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
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Constraints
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
import com.zoooz.mobile.data.AppData
import com.zoooz.mobile.data.SourceType
import com.zoooz.mobile.data.Store
import com.zoooz.mobile.data.addLatest
import com.zoooz.mobile.data.parsePairLink
import com.zoooz.mobile.data.isFavorite
import com.zoooz.mobile.data.removeLatest
import com.zoooz.mobile.data.toggleFavorite
import com.zoooz.mobile.player.PlayerScreen
import com.zoooz.mobile.text.Word
import com.zoooz.mobile.ui.remote.RemoteScreen

sealed interface Screen {
    data object Settings : Screen
    /** This phone as a remote for a TV. */
    data object Remote : Screen
    /** [edit] is the id of a saved playlist whose details are being changed. */
    data class AddSource(val type: SourceType, val edit: String? = null) : Screen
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

enum class Tab(val word: Word) { HOME(Word.HOME), MOVIES(Word.MOVIES), SERIES(Word.SERIES), LIVE(Word.LIVE_TV), FAVORITES(Word.FAVORITES), YOUTUBE(Word.YOUTUBE) }

fun AppData.shows(tab: Tab) = when (tab) {
    Tab.FAVORITES -> favoritesTab
    Tab.YOUTUBE -> youtubeTab
    else -> true
}

private val Tab.icon: ImageVector
    get() = when (this) {
        Tab.HOME -> Icons.home
        Tab.MOVIES -> Icons.movies
        Tab.SERIES -> Icons.series
        Tab.LIVE -> Icons.liveTv
        Tab.FAVORITES -> Icons.heart
        Tab.YOUTUBE -> Icons.youtube
    }

class MenuChoice(val label: String, val icon: ImageVector?, val action: () -> Unit)

/** The choices that appear after pressing and holding something, or pressing a button that has several. */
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

    /** The tabs along the bottom. Favorites and YouTube can be hidden in Settings. */
    val tabs get() = Tab.entries.filter { data.shows(it) }

    fun library(): Library {
        val source = data.active ?: error("No playlist")
        return libraries.getOrPut(source.id) { Library(source) }
    }

    fun reload() {
        data.active?.let { libraries.remove(it.id) }
        generation++
    }

    /** What was loaded for this playlist is out of date, because its details changed. */
    fun forget(id: String) {
        libraries.remove(id)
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

/** Returns what to do when a title is pressed and held. In the lists of opened titles that takes it out of the list. */
@Composable
fun itemMenu(app: AppState, inLatest: Boolean = false): (Item) -> Unit {
    val language = LocalLanguage.current
    if (inLatest) return { item -> app.store.updateSaved { removeLatest(item) } }
    return { item ->
        val favorite = app.saved.isFavorite(item)
        app.menu = Menu(
            item.name,
            listOf(
                MenuChoice(
                    (if (favorite) Word.REMOVE_FAVORITE else Word.ADD_FAVORITE).text(language),
                    if (favorite) Icons.heartFull else Icons.heart,
                ) { app.store.updateSaved { toggleFavorite(item) } },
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
    AppTheme(data.look, data.lookColor, data.appearance, data.language) {
        SizeProvider {
        CompositionLocalProvider(
            LocalTitleScale provides data.titleSize.titleScale,
            LocalItemScale provides data.itemSize.itemScale,
            LocalTabScale provides data.tabSize.tabScale,
            LocalCardShape provides data.cardShape,
            LocalTitlePlace provides data.titlePlace,
        ) {
        val top = app.stack.lastOrNull()
        SystemBack(enabled = top != null || app.tab != Tab.HOME) {
            if (app.stack.isNotEmpty()) app.pop() else app.tab = Tab.HOME
        }
        val states = rememberSaveableStateHolder()
        val source = data.active?.id
        when {
            top is Screen.Playing -> AlwaysDark(data.look, data.lookColor) { PlayerScreen(app, top) }
            top != null -> states.SaveableStateProvider("screen ${app.stack.size} ${top.hashCode()}") {
                Box(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding()) {
                    when (top) {
                        Screen.Settings -> Centered { SettingsScreen(app) }
                        Screen.Remote -> Centered { RemoteScreen(app) }
                        is Screen.AddSource -> Centered { AddSourceScreen(app, top.type, top.edit) }
                        is Screen.Search -> Centered(720.dp) { SearchScreen(app, top.kind) }
                        is Screen.Details -> DetailsScreen(app, top.item)
                        is Screen.Playing -> {}
                    }
                }
            }
            source == null -> WelcomeScreen(app)
            else -> {
                val content: @Composable () -> Unit = {
                    states.SaveableStateProvider("tab ${app.tab} $source ${app.generation}") {
                        when (app.tab) {
                            Tab.HOME -> HomeScreen(app)
                            Tab.MOVIES -> BrowseScreen(app, Kind.MOVIE)
                            Tab.SERIES -> BrowseScreen(app, Kind.SERIES)
                            Tab.LIVE -> BrowseScreen(app, Kind.LIVE)
                            Tab.FAVORITES -> FavoritesScreen(app)
                            Tab.YOUTUBE -> YoutubeScreen(app)
                        }
                    }
                }
                if (LocalRail.current) {
                    // A tablet held sideways: the tabs go down the left edge.
                    Row(Modifier.fillMaxSize()) {
                        SideBar(app)
                        Box(Modifier.weight(1f).fillMaxHeight().statusBarsPadding()) { content() }
                    }
                } else {
                    Column(Modifier.fillMaxSize()) {
                        Box(Modifier.weight(1f).fillMaxWidth().statusBarsPadding()) { content() }
                        BottomBar(app)
                    }
                }
            }
        }
        app.menu?.let { menu -> MenuDialog(menu) { app.menu = null } }
        PairQuestion(app)
        }
        }
    }
}

/** A link from the TV's QR code that opened the app. */
object PairLinks {
    var pending by mutableStateOf<String?>(null)
}

/** Asks before pairing, since any web page could hold such a link. */
@Composable
private fun PairQuestion(app: AppState) {
    val raw = PairLinks.pending ?: return
    val link = parsePairLink(raw)
    if (link == null) {
        LaunchedEffect(raw) { PairLinks.pending = null }
        return
    }
    val language = LocalLanguage.current
    MenuDialog(
        Menu(
            Word.CONNECT_QUESTION.text(language, "host" to link.host),
            listOf(
                MenuChoice(Word.CONNECT.text(language), Icons.remote) {
                    app.store.update { it.copy(tv = link) }
                    if (app.stack.lastOrNull() != Screen.Remote) app.push(Screen.Remote)
                },
                MenuChoice(Word.CANCEL.text(language), Icons.close) {},
            ),
        ),
    ) { PairLinks.pending = null }
}

/** The bar the tabs sit on, and what is on it. Aurora's is black in light too. */
@Composable
private fun barColor(): Color = if (LocalTheme.current.tabs == TabStyle.BLOCK) Color(0xFF080705) else LocalPalette.current.panel

@Composable
private fun tabColor(chosen: Boolean): Color {
    val colors = LocalPalette.current
    return when {
        LocalTheme.current.tabs == TabStyle.BLOCK -> if (chosen) Color.White else Color(0xFFB9B8B5)
        chosen -> colors.accent
        else -> colors.muted
    }
}

/** What marks the open tab, besides its color. */
@Composable
private fun Modifier.tabMark(chosen: Boolean): Modifier {
    val colors = LocalPalette.current
    if (!chosen) return this
    return when (LocalTheme.current.tabs) {
        TabStyle.PLAIN -> this
        TabStyle.LINE -> drawBehind { drawRect(colors.accent, size = Size(size.width, 3.dp.toPx())) }
        TabStyle.PILL -> clip(CircleShape).background(colors.text.copy(alpha = .13f))
        TabStyle.BLOCK -> background(Color(0xFF262524))
    }
}

/** The tabs down the left edge on a wide screen, with search, remote and settings below them. */
@Composable
private fun SideBar(app: AppState) {
    val colors = LocalPalette.current
    val scale = app.data.tabSize.tabScale
    val searchKind = when (app.tab) {
        Tab.MOVIES -> Kind.MOVIE
        Tab.SERIES -> Kind.SERIES
        Tab.LIVE -> Kind.LIVE
        else -> null
    }
    Column(
        Modifier.fillMaxHeight().width(112.dp * scale.coerceAtLeast(1f)).background(barColor()).statusBarsPadding().navigationBarsPadding().padding(vertical = 18.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Image(painterResource(Res.drawable.logo), "JPtv", Modifier.height(36.dp))
        Spacer(Modifier.height(22.dp))
        // Big tabs can be taller than the screen, so they scroll.
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()), horizontalAlignment = Alignment.CenterHorizontally) {
            app.tabs.forEach { tab ->
                val chosen = tab == app.tab
                val color = tabColor(chosen)
                val plain = LocalTheme.current.tabs == TabStyle.PLAIN
                Column(
                    Modifier.padding(vertical = 3.dp).width(88.dp * scale).clip(corners(16.dp))
                        .then(if (plain) Modifier.background(if (chosen) colors.accent.copy(alpha = .16f) else Color.Transparent) else Modifier.tabMark(chosen))
                        .clickable { app.tab = tab }.padding(vertical = 10.dp * scale),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Icon(tab.icon, null, Modifier.size(24.dp * scale), tint = color)
                    Text(
                        t(tab.word),
                        Modifier.padding(top = 4.dp),
                        color = color,
                        fontSize = 12.sp * scale,
                        fontWeight = if (chosen) FontWeight.Bold else FontWeight.Normal,
                        maxLines = 1,
                    )
                }
            }
        }
        Spacer(Modifier.height(10.dp))
        RoundButton(Icons.search, t(Word.SEARCH), { app.push(Screen.Search(searchKind)) }, size = 42.dp * scale)
        Spacer(Modifier.height(10.dp))
        RoundButton(Icons.remote, t(Word.TV_REMOTE), { app.push(Screen.Remote) }, size = 42.dp * scale)
        Spacer(Modifier.height(10.dp))
        RoundButton(Icons.settings, t(Word.SETTINGS), { app.push(Screen.Settings) }, size = 42.dp * scale)
    }
}

@Composable
private fun BottomBar(app: AppState) {
    val scale = app.data.tabSize.tabScale
    TabRow(Modifier.fillMaxWidth().background(barColor()).navigationBarsPadding().padding(top = 8.dp, bottom = 6.dp)) {
        app.tabs.forEach { tab ->
            val chosen = tab == app.tab
            val color = tabColor(chosen)
            Column(
                Modifier.tabMark(chosen).clickable { app.tab = tab }.padding(horizontal = 3.dp, vertical = 3.dp * scale),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Icon(tab.icon, null, Modifier.size(23.dp * scale), tint = color)
                Text(
                    t(tab.word),
                    Modifier.padding(top = 3.dp),
                    color = color,
                    fontSize = 11.sp * scale,
                    fontWeight = if (chosen) FontWeight.Bold else FontWeight.Normal,
                    maxLines = 1,
                    softWrap = false,
                )
            }
        }
    }
}

/**
 * Tabs of the same width while their names fit. Bigger names take the room they need from
 * the shorter ones, and if even that is not enough the row scrolls sideways.
 */
@Composable
private fun TabRow(modifier: Modifier, tabs: @Composable () -> Unit) {
    Layout(tabs, modifier.horizontalScroll(rememberScrollState())) { measurables, constraints ->
        val even = constraints.minWidth / measurables.size
        val needed = measurables.map { it.maxIntrinsicWidth(Constraints.Infinity) }
        val spare = ((constraints.minWidth - needed.sum()) / needed.size).coerceAtLeast(0)
        val widths = if (needed.all { it <= even }) needed.map { even } else needed.map { it + spare }
        val placed = measurables.mapIndexed { i, tab -> tab.measure(Constraints.fixedWidth(widths[i])) }
        layout(maxOf(constraints.minWidth, widths.sum()), placed.maxOf { it.height }) {
            var x = 0
            placed.forEach { tab ->
                tab.placeRelative(x, 0)
                x += tab.width
            }
        }
    }
}

@Composable
private fun MenuDialog(menu: Menu, onClose: () -> Unit) {
    val colors = LocalPalette.current
    Dialog(onDismissRequest = onClose) {
        Column(Modifier.fillMaxWidth().clip(corners(22.dp)).background(colors.panel).padding(vertical = 12.dp)) {
            Text(menu.title, Modifier.padding(horizontal = 22.dp, vertical = 8.dp), color = colors.accent, fontWeight = FontWeight.Bold, maxLines = 2)
            menu.choices.forEach { choice ->
                Row(
                    Modifier.fillMaxWidth().clickable { onClose(); choice.action() }.padding(horizontal = 22.dp, vertical = 15.dp),
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    // Without an icon the label still lines up with the others.
                    if (choice.icon == null) Spacer(Modifier.size(22.dp)) else Icon(choice.icon, null, Modifier.size(22.dp), tint = colors.text)
                    Text(choice.label, color = colors.text)
                }
            }
        }
    }
}
