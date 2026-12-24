/** A highlighted title on top; below it what you opened last and the newest of each category. */
package com.zoooz.mobile.ui

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.zoooz.mobile.data.CardShape
import com.zoooz.mobile.data.Catalog
import com.zoooz.mobile.res.Res
import com.zoooz.mobile.res.logo
import org.jetbrains.compose.resources.painterResource
import com.zoooz.mobile.data.Details
import com.zoooz.mobile.data.HomeRow
import com.zoooz.mobile.data.Item
import com.zoooz.mobile.data.Kind
import com.zoooz.mobile.data.homeRows
import com.zoooz.mobile.data.isFavorite
import com.zoooz.mobile.data.episodeOpened
import com.zoooz.mobile.data.resumePosition
import com.zoooz.mobile.data.seriesResume
import com.zoooz.mobile.data.toggleFavorite
import com.zoooz.mobile.text.Word
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

/** The title bar of the main screens, with search and settings. */
@Composable
fun TopBar(app: AppState, searchKind: Kind?, title: @Composable () -> Unit) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.weight(1f)) { title() }
        // On a wide screen the side bar already has these.
        if (!LocalRail.current) {
            // They grow with the tabs.
            val size = 42.dp * LocalTabScale.current
            RoundButton(Icons.remote, t(Word.TV_REMOTE), { app.push(Screen.Remote) }, size = size)
            Spacer(Modifier.width(10.dp))
            RoundButton(Icons.search, t(Word.SEARCH), { app.push(Screen.Search(searchKind)) }, size = size)
            Spacer(Modifier.width(10.dp))
            RoundButton(Icons.settings, t(Word.SETTINGS), { app.push(Screen.Settings) }, size = size)
        }
    }
}

@Composable
fun Heading(text: String, modifier: Modifier = Modifier) {
    Text(text, modifier, fontFamily = headingFont(), fontSize = 28.sp, color = LocalPalette.current.text, maxLines = 2)
}

@Composable
private fun Logo() {
    // The app icon itself, so the app and its icon match.
    Image(painterResource(Res.drawable.logo), "JPtv", Modifier.height(42.dp))
}

/** Movies and series; channels only when the playlist has nothing else. */
private suspend fun loadHome(app: AppState): Map<Kind, Catalog> {
    val library = app.library()
    val found = mutableMapOf<Kind, Catalog>()
    for (kind in listOf(Kind.MOVIE, Kind.SERIES)) {
        try {
            found[kind] = library.catalog(kind)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            // A provider without this section: the others still show.
        }
    }
    if (found.values.all { it.items.isEmpty() }) found[Kind.LIVE] = library.catalog(Kind.LIVE)
    return found
}

@Composable
fun HomeScreen(app: AppState) {
    val loader = rememberLoad(app.data.active?.id, app.generation) { loadHome(app) }
    when (val state = loader.state) {
        Load.Busy -> Loading(t(Word.LOADING_PLAYLIST))
        is Load.Failed -> Problem(errorText(state.error), loader.retry) { app.push(Screen.Settings) }
        is Load.Done -> {
            val saved = app.saved
            val rows = remember(state.value, saved.recent, saved.pinned, app.data.recentKinds) { homeRows(state.value, saved, app.data.recentKinds) }
            val hero = rows.firstOrNull()?.items?.firstOrNull()
            if (hero == null) {
                Problem(t(Word.EMPTY_PLAYLIST), { app.reload() }) { app.push(Screen.Settings) }
                return
            }
            // The id of the newest episode of each favorite series in the rows, found one by one in the background.
            var lasts by remember { mutableStateOf(emptyMap<String, String>()) }
            LaunchedEffect(rows, saved.favorites, app.data.newBanner) {
                if (!app.data.newBanner) return@LaunchedEffect
                val wanted = saved.favorites.filter { f ->
                    f.kind == Kind.SERIES && f.id !in lasts && rows.any { r -> r.category != null && r.items.any { it.id == f.id } }
                }
                for (series in wanted) {
                    val last = try {
                        app.library().details(series).episodes.lastOrNull()?.id.orEmpty()
                    } catch (e: CancellationException) {
                        throw e
                    } catch (e: Exception) {
                        // Without the episodes there is nothing to compare; no banner.
                        ""
                    }
                    lasts = lasts + (series.id to last)
                }
            }
            val menu = itemMenu(app)
            val recentMenu = itemMenu(app, inLatest = true)
            val wide = LocalWide.current
            val rail = LocalRail.current
            val scale = LocalItemScale.current
            val cardWidth = if (LocalCardShape.current == CardShape.TALL) (if (wide) 150.dp else 112.dp) else (if (wide) 210.dp else 150.dp)
            LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 16.dp, top = if (rail) 14.dp else 0.dp)) {
                if (!rail) item { TopBar(app, null) { Logo() } }
                item { Hero(app, hero, rows.first().items) }
                items(rows, key = { it.id }) { row ->
                    Column {
                        Text(rowTitle(row), Modifier.padding(start = 18.dp, end = 18.dp, top = 18.dp, bottom = 10.dp), fontWeight = FontWeight.Bold, fontSize = if (wide) 20.sp else 16.sp)
                        LazyRow(contentPadding = PaddingValues(horizontal = 18.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            items(row.items, key = { it.key }) { item ->
                                // Press and hold takes a title out of Recently opened.
                                val recent = row.category == null
                                Card(
                                    item, app.saved, { app.open(item, row.items) }, { if (recent) recentMenu(item) else menu(item) },
                                    Modifier.width(cardWidth * scale),
                                    isNew = !recent && app.data.newBanner && item.kind == Kind.SERIES && saved.isFavorite(item) &&
                                        lasts[item.id].orEmpty().isNotEmpty() && !saved.episodeOpened(item.id, lasts.getValue(item.id)),
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun rowTitle(row: HomeRow): String {
    val category = row.category ?: return t(Word.RECENTLY_OPENED)
    return when (row.kind) {
        Kind.LIVE -> "$category · ${t(Word.LIVE_TV)}"
        Kind.MOVIE -> "${t(Word.LATEST_IN, "name" to category)} · ${t(Word.MOVIES)}"
        else -> "${t(Word.LATEST_IN, "name" to category)} · ${t(Word.SERIES)}"
    }
}

/** "2024 · Adventure · ★ 7.8", from whatever the provider sends. */
fun metaLine(item: Item, details: Details?): String = listOfNotNull(
    details?.year ?: item.year,
    details?.genre ?: item.genre,
    (details?.rating ?: item.rating)?.let { "★ $it" },
    details?.duration,
).joinToString(" · ")

@Composable
private fun Hero(app: AppState, item: Item, neighbours: List<Item>) {
    val colors = LocalPalette.current
    val wide = LocalWide.current
    val details = rememberLoad(item.key, app.generation) { if (item.kind == Kind.LIVE) Details() else app.library().details(item) }
    val found = (details.state as? Load.Done)?.value
    val saved = app.saved
    val scope = rememberCoroutineScope()
    var resuming by remember { mutableStateOf(false) }
    val started = when (item.kind) {
        Kind.SERIES -> saved.lastEpisode[item.id] != null
        Kind.MOVIE -> saved.resumePosition(item.id) > 0
        Kind.LIVE -> false
    }

    /** Goes straight to the episode you were watching, like Resume on the series page. */
    fun resumeSeries() {
        if (resuming) return
        resuming = true
        scope.launch {
            try {
                val episodes = app.library().details(item).episodes
                val left = app.saved.seriesResume(item.id, episodes)
                // The viewer may have moved on while the episode list was loading.
                if (app.stack.isEmpty()) {
                    if (left != null) app.play(item, left.episode, episodes) else app.open(item)
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                // The series page shows the error and offers to try again.
                app.open(item)
            } finally {
                resuming = false
            }
        }
    }

    Box(Modifier.padding(horizontal = 14.dp).fillMaxWidth().height(if (wide) 420.dp else 320.dp).clip(RoundedCornerShape(24.dp)).clickable { app.open(item, neighbours) }) {
        Picture(found?.backdrop ?: item.backdrop ?: found?.image ?: item.image, item.name, Modifier.fillMaxSize(), contain = item.kind == Kind.LIVE, initials = false)
        // On white pages the fade starts higher, so the dark title has something light behind it.
        val fade = if (colors.isLight) {
            Brush.verticalGradient(.25f to Color.Transparent, .62f to colors.bg.copy(alpha = .9f), 1f to colors.bg)
        } else {
            Brush.verticalGradient(.35f to Color.Transparent, 1f to colors.bg.copy(alpha = .95f))
        }
        Box(Modifier.fillMaxSize().background(fade))
        Column(Modifier.align(Alignment.BottomStart).padding(18.dp)) {
            Text(item.name, fontFamily = headingFont(), fontSize = if (wide) 46.sp else 30.sp, lineHeight = if (wide) 52.sp else 36.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text(metaLine(item, found), Modifier.padding(top = 2.dp, bottom = 12.dp), color = colors.muted, fontSize = 13.sp, maxLines = 1)
            Row(verticalAlignment = Alignment.CenterVertically) {
                GoldButton(
                    t(if (started) Word.RESUME else Word.WATCH_NOW),
                    onClick = {
                        when {
                            item.kind == Kind.SERIES && started -> resumeSeries()
                            item.kind == Kind.SERIES -> app.open(item)
                            else -> app.play(item, queue = neighbours.filter { it.kind == Kind.LIVE })
                        }
                    },
                    modifier = if (wide) Modifier.width(260.dp) else Modifier.weight(1f),
                    icon = Icons.play,
                )
                Spacer(Modifier.width(10.dp))
                val favorite = saved.isFavorite(item)
                RoundButton(
                    if (favorite) Icons.heartFull else Icons.heart,
                    t(if (favorite) Word.REMOVE_FAVORITE else Word.ADD_FAVORITE),
                    { app.store.updateSaved { toggleFavorite(item) } },
                    size = 48.dp,
                )
            }
        }
    }
}
