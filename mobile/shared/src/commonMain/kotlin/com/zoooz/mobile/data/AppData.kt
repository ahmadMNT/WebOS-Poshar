/** Everything the app remembers, as plain data plus pure functions that change it. */
package com.zoooz.mobile.data

import com.zoooz.mobile.text.Language
import kotlinx.serialization.Serializable

const val LATEST_LIMIT = 20
const val ROW_LIMIT = 20
val SKIP_CHOICES = listOf(5, 10, 15, 30, 60, 120, 300)

const val ALL = "@all"
const val FAVORITES = "@favorites"
const val LATEST = "@latest"

@Serializable
data class Progress(val position: Double, val duration: Double)

@Serializable
data class SourceData(
    val favorites: List<Item> = emptyList(),
    /** Opened items, newest first, all sections together. Home shows all or only the series. */
    val recent: List<Item> = emptyList(),
    /** Latest opened in each section. */
    val latest: Map<Kind, List<Item>> = emptyMap(),
    val pinned: Map<Kind, List<String>> = emptyMap(),
    /** Where each movie or episode was left, in seconds. */
    val progress: Map<String, Progress> = emptyMap(),
    /** For each series, the episode watched last. */
    val lastEpisode: Map<String, String> = emptyMap(),
    /** Titles opened from search, newest first. Shown before anything is typed. */
    val searched: List<Item> = emptyList(),
)

@Serializable
enum class SubtitleSize(val scale: Float) { SMALL(0.75f), MEDIUM(1f), LARGE(1.4f) }

@Serializable
enum class Appearance { DARK, LIGHT }

/** How big titles, the cards they sit on, or the tabs are drawn. */
@Serializable
enum class ViewSize(val titleScale: Float, val itemScale: Float, val tabScale: Float) {
    SMALL(.88f, .7f, .88f), NORMAL(1f, 1f, 1f), LARGE(1.2f, 1.3f, 1.2f), HUGE(1.45f, 1.6f, 1.4f)
}

@Serializable
enum class ChannelLayout { LIST, GRID }

/** Cards like posters, or like a picture from the film. */
@Serializable
enum class CardShape { TALL, WIDE }

/** Whether a card's title lies on its picture or below it. */
@Serializable
enum class TitlePlace { ON, UNDER }

@Serializable
data class AppData(
    val sources: List<Source> = emptyList(),
    val activeId: String? = null,
    /** The ids of a Theme and a ThemeColor, see ui/Theme.kt. No color: the one the theme was designed in. */
    val theme: String = "classic",
    val color: String = "",
    val appearance: Appearance = Appearance.DARK,
    val skipSeconds: Int = 10,
    val language: Language = Language.EN,
    val subtitleSize: SubtitleSize = SubtitleSize.MEDIUM,
    val titleSize: ViewSize = ViewSize.NORMAL,
    val itemSize: ViewSize = ViewSize.NORMAL,
    val cardShape: CardShape = CardShape.WIDE,
    val titlePlace: TitlePlace = TitlePlace.ON,
    /** The tabs, icon and text together, and the buttons in the top bar. */
    val tabSize: ViewSize = ViewSize.NORMAL,
    /** How Live TV shows its channels. The list also says what is on now. */
    val channelLayout: ChannelLayout = ChannelLayout.LIST,
    /** A NEW corner on favorite series whose newest episode has not been watched. */
    val newBanner: Boolean = true,
    /** The order picked in Movies and in Series. */
    val order: Map<Kind, Order> = emptyMap(),
    /** Whether Favorites and YouTube have a tab. */
    val favoritesTab: Boolean = true,
    val youtubeTab: Boolean = true,
    /** The kinds Home's "Recently opened" row holds, as ticked in Settings. */
    val recentKinds: Set<Kind> = setOf(Kind.SERIES),
    /** The TV this phone is a remote for. */
    val tv: TvLink? = null,
    val perSource: Map<String, SourceData> = emptyMap(),
) {
    val active: Source? get() = sources.firstOrNull { it.id == activeId } ?: sources.firstOrNull()
    val saved: SourceData get() = active?.let { perSource[it.id] } ?: SourceData()
}

fun AppData.addSource(source: Source) = copy(sources = sources + source, activeId = source.id)

/** A playlist with new details. It keeps its id, so favorites, pins and progress stay with it. */
fun AppData.replaceSource(source: Source) = copy(sources = sources.map { if (it.id == source.id) source else it })

fun AppData.removeSource(id: String): AppData {
    val left = sources.filter { it.id != id }
    return copy(
        sources = left,
        activeId = if (activeId == id) left.firstOrNull()?.id else activeId,
        perSource = perSource - id,
    )
}

fun SourceData.isFavorite(item: Item) = favorites.any { it.key == item.key }

fun SourceData.toggleFavorite(item: Item) =
    copy(favorites = if (isFavorite(item)) favorites.filter { it.key != item.key } else listOf(item) + favorites)

private fun List<Item>.withFirst(item: Item) = (listOf(item) + filter { it.key != item.key }).take(LATEST_LIMIT)

fun SourceData.latestOf(kind: Kind) = latest[kind].orEmpty()

/** Most recently opened first, without duplicates, at most 20 for each section. */
fun SourceData.addLatest(item: Item) = copy(
    latest = latest + (item.kind to latestOf(item.kind).withFirst(item)),
    recent = recent.withFirst(item),
)

/** What Home's "Recently opened" row holds: what was opened, of the kinds that are ticked. */
fun SourceData.homeRecent(show: Set<Kind>) = recent.filter { it.kind in show }

fun SourceData.removeLatest(item: Item) = copy(
    latest = latest + (item.kind to latestOf(item.kind).filter { it.key != item.key }),
    recent = recent.filter { it.key != item.key },
)

fun SourceData.addSearched(item: Item) = copy(searched = searched.withFirst(item))

fun SourceData.pinnedOf(kind: Kind) = pinned[kind].orEmpty()

fun SourceData.togglePin(kind: Kind, categoryId: String): SourceData {
    val current = pinnedOf(kind)
    val next = if (categoryId in current) current - categoryId else current + categoryId
    return copy(pinned = pinned + (kind to next))
}

fun SourceData.saveProgress(id: String, position: Double, duration: Double) =
    copy(progress = progress + (id to Progress(position, duration)))

data class CategoryEntry(val id: String, val name: String, val pinned: Boolean = false, val builtIn: Boolean = false)

/** Order: All, Favorites, Latest, pinned categories, then everything else. The screen names the built-in ones. */
fun categoryList(categories: List<Category>, pinned: List<String>): List<CategoryEntry> {
    val byId = categories.associateBy { it.id }
    return listOf(ALL, FAVORITES, LATEST).map { CategoryEntry(it, "", builtIn = true) } +
        pinned.mapNotNull { byId[it] }.map { CategoryEntry(it.id, it.name, pinned = true) } +
        categories.filter { it.id !in pinned }.map { CategoryEntry(it.id, it.name) }
}

fun SourceData.itemsInCategory(kind: Kind, items: List<Item>, categoryId: String): List<Item> = when (categoryId) {
    FAVORITES -> favorites.filter { it.kind == kind }
    LATEST -> latestOf(kind)
    ALL -> items
    else -> items.filter { it.categoryId == categoryId }
}

fun SourceData.isFinished(id: String): Boolean {
    val at = progress[id] ?: return false
    return at.duration > 0 && at.position > at.duration * 0.95
}

/** The episode was started at some point, even if only for a moment. */
fun SourceData.episodeOpened(seriesId: String, episodeId: String) = lastEpisode[seriesId] == episodeId || progress.containsKey(episodeId)

/** Position to resume from, or 0 when barely started or nearly finished. */
fun SourceData.resumePosition(id: String): Double {
    val at = progress[id] ?: return 0.0
    return if (at.position < 5 || isFinished(id)) 0.0 else at.position
}

data class SeriesResume(val episode: Episode, val position: Double)

/**
 * Where to continue a series: the episode watched last, or the one after it if that was finished.
 * Null when nothing has been watched, or the last episode of all is done.
 */
fun SourceData.seriesResume(seriesId: String, episodes: List<Episode>): SeriesResume? {
    var index = episodes.indexOfFirst { it.id == lastEpisode[seriesId] }
    if (index < 0) return null
    if (isFinished(episodes[index].id)) index++
    val episode = episodes.getOrNull(index) ?: return null
    return SeriesResume(episode, resumePosition(episode.id))
}

/** A row on Home: what was opened last (no category), or the newest of one category. */
data class HomeRow(val id: String, val items: List<Item>, val category: String? = null, val kind: Kind? = null)

/** Recently opened, then pinned categories, then the rest. Channels only when there is nothing else. */
fun homeRows(catalogs: Map<Kind, Catalog>, saved: SourceData, show: Set<Kind> = setOf(Kind.SERIES)): List<HomeRow> {
    val channelsOnly = catalogs[Kind.MOVIE]?.items.isNullOrEmpty() && catalogs[Kind.SERIES]?.items.isNullOrEmpty()

    fun rows(kind: Kind): List<Pair<Boolean, HomeRow>> {
        val catalog = catalogs[kind] ?: return emptyList()
        val byCategory = catalog.items.groupBy { it.categoryId }
        return catalog.categories.mapNotNull { category ->
            val items = byCategory[category.id] ?: return@mapNotNull null
            val row = HomeRow(
                id = "$kind:${category.id}",
                items = items.sortedByDescending { it.added ?: 0 }.take(ROW_LIMIT),
                category = category.name,
                kind = kind,
            )
            (category.id in saved.pinnedOf(kind)) to row
        }
    }

    val first = rows(if (channelsOnly) Kind.LIVE else Kind.MOVIE)
    val second = if (channelsOnly) emptyList() else rows(Kind.SERIES)
    // Movie and series categories take turns, so series aren't buried under every movie category.
    val mixed = (0 until maxOf(first.size, second.size)).flatMap { listOfNotNull(first.getOrNull(it), second.getOrNull(it)) }
    val (pinned, others) = mixed.partition { it.first }
    val opened = saved.homeRecent(show)
    val recent = if (opened.isEmpty()) emptyList() else listOf(HomeRow("recent", opened.take(ROW_LIMIT)))
    return recent + (pinned + others).map { it.second }
}
