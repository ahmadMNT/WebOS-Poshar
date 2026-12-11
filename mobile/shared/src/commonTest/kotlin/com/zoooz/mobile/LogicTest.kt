package com.zoooz.mobile

import com.zoooz.mobile.data.ALL
import com.zoooz.mobile.data.AppData
import com.zoooz.mobile.data.Category
import com.zoooz.mobile.data.Episode
import com.zoooz.mobile.data.FAVORITES
import com.zoooz.mobile.data.Item
import com.zoooz.mobile.data.Kind
import com.zoooz.mobile.data.LATEST
import com.zoooz.mobile.data.Source
import com.zoooz.mobile.data.SourceData
import com.zoooz.mobile.data.SourceType
import com.zoooz.mobile.data.addLatest
import com.zoooz.mobile.data.addSource
import com.zoooz.mobile.data.buildM3uLibrary
import com.zoooz.mobile.data.categoryList
import com.zoooz.mobile.data.latestOf
import com.zoooz.mobile.data.normalizeServer
import com.zoooz.mobile.data.parseM3u
import com.zoooz.mobile.data.removeSource
import com.zoooz.mobile.data.resumePosition
import com.zoooz.mobile.data.saveProgress
import com.zoooz.mobile.data.searchItems
import com.zoooz.mobile.data.seriesResume
import com.zoooz.mobile.data.toEpisodes
import com.zoooz.mobile.data.toItem
import com.zoooz.mobile.data.togglePin
import com.zoooz.mobile.player.formatTime
import com.zoooz.mobile.player.nearEnd
import com.zoooz.mobile.player.seekTarget
import com.zoooz.mobile.player.slideBrightness
import com.zoooz.mobile.text.Language
import com.zoooz.mobile.text.Word
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

private fun movie(id: String, name: String = id) = Item(id, Kind.MOVIE, name, "1")

private val account = Source("a", SourceType.XTREAM, "A", server = "http://host:80", username = "u", password = "p w")

class LogicTest {
    @Test
    fun playlistIsSplitIntoChannelsMoviesAndSeries() {
        val library = buildM3uLibrary(
            parseM3u(
                """
                #EXTM3U
                #EXTINF:-1 tvg-logo="http://x/l.png" group-title="News, World",News One
                http://x/live/1.m3u8
                #EXTINF:-1 group-title="Action",Big Film
                http://x/movie/2.mkv
                #EXTINF:-1 group-title="Drama",The Show S01E02
                http://x/series/4.mp4
                #EXTINF:-1 group-title="Drama",The Show S01E01
                http://x/series/3.mp4
                #EXTINF:-1,Broken
                not a link
                """.trimIndent(),
            ),
        )
        val live = library.catalogs.getValue(Kind.LIVE)
        assertEquals("News One", live.items.single().name)
        assertEquals("News, World", live.categories.single().name)
        assertEquals("Big Film", library.catalogs.getValue(Kind.MOVIE).items.single().name)
        val show = library.catalogs.getValue(Kind.SERIES).items.single()
        assertEquals(listOf(1, 2), library.episodes.getValue(show.id).map { it.number })
    }

    @Test
    fun xtreamAnswersAreReadEvenWhenTypesVary() {
        assertEquals("http://host:8080", normalizeServer(" host:8080/player_api.php?username=x "))
        val raw = Json.parseToJsonElement("""{"stream_id": 7, "name": "Film", "category_id": 3, "container_extension": "mkv", "rating": 0}""")
        val item = toItem(account, Kind.MOVIE, raw.jsonObject)!!
        assertEquals("http://host:80/movie/u/p%20w/7.mkv", item.url)
        assertEquals("3", item.categoryId)
        assertNull(item.rating)
        val episodes = toEpisodes(
            account,
            Json.parseToJsonElement("""{"2":[{"id":"9","episode_num":"1","season":2}],"1":[{"id":"8","episode_num":1,"season":1}]}"""),
        )
        assertEquals(listOf("8", "9"), episodes.map { it.id })
    }

    @Test
    fun latestKeepsTwentyWithoutRepeats() {
        var data = SourceData()
        repeat(25) { data = data.addLatest(movie("$it")) }
        data = data.addLatest(movie("10"))
        assertEquals(20, data.latestOf(Kind.MOVIE).size)
        assertEquals("10", data.recent.first().id)
        assertEquals(1, data.recent.count { it.id == "10" })
    }

    @Test
    fun categoriesStartWithBuiltInListsThenPins() {
        val categories = listOf(Category("1", "Action"), Category("2", "Drama"))
        val pinned = SourceData().togglePin(Kind.MOVIE, "2").pinned.getValue(Kind.MOVIE)
        assertEquals(listOf(ALL, FAVORITES, LATEST, "2", "1"), categoryList(categories, pinned).map { it.id })
    }

    @Test
    fun resumeSkipsBarelyStartedAndFinished() {
        val data = SourceData().saveProgress("a", 3.0, 100.0).saveProgress("b", 50.0, 100.0).saveProgress("c", 99.0, 100.0)
        assertEquals(0.0, data.resumePosition("a"))
        assertEquals(50.0, data.resumePosition("b"))
        assertEquals(0.0, data.resumePosition("c"))
    }

    @Test
    fun finishedEpisodeMovesOnToTheNextOne() {
        val episodes = listOf(Episode("1", "One", 1, 1, "u1"), Episode("2", "Two", 1, 2, "u2"))
        val watched = SourceData(lastEpisode = mapOf("show" to "1")).saveProgress("1", 99.0, 100.0)
        assertEquals("2", watched.seriesResume("show", episodes)?.episode?.id)
        assertNull(SourceData().seriesResume("show", episodes))
    }

    @Test
    fun removingThePlaylistInUseChoosesAnother() {
        val data = AppData().addSource(account).addSource(account.copy(id = "b"))
        assertEquals("b", data.active?.id)
        assertEquals("a", data.removeSource("b").active?.id)
    }

    @Test
    fun arabicSearchForgivesSpelling() {
        val items = listOf(movie("1", "أَحلام ٢٠٢٤"), movie("2", "Other"))
        assertEquals(listOf("1"), searchItems(items, "احلام 2024").map { it.id })
        assertTrue(searchItems(items, "").isEmpty())
    }

    @Test
    fun playerNumbers() {
        assertEquals("1:01:05", formatTime(3665.0))
        assertEquals(0.0, seekTarget(5.0, -10.0, 100.0))
        assertEquals(100.0, seekTarget(95.0, 10.0, 100.0))
        assertTrue(nearEnd(95.0, 100.0))
        assertFalse(nearEnd(50.0, 100.0))
    }

    @Test
    fun slidingUpIsBrighterAndDownIsDarker() {
        assertTrue(slideBrightness(0.5f, -100f, 1000f) > 0.5f)
        assertTrue(slideBrightness(0.5f, 100f, 1000f) < 0.5f)
        assertEquals(1f, slideBrightness(0.9f, -2000f, 1000f))
        assertEquals(0f, slideBrightness(0.1f, 2000f, 1000f))
    }

    @Test
    fun wordsAreFilledInForBothLanguages() {
        assertEquals("Season 2", Word.SEASON.text(Language.EN, "n" to 2))
        assertEquals("الموسم 2", Word.SEASON.text(Language.AR, "n" to 2))
    }
}
