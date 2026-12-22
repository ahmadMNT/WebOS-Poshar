package com.zoooz.mobile.data

import com.zoooz.mobile.text.Word
import io.ktor.client.HttpClient
import io.ktor.client.plugins.HttpRequestTimeoutException
import io.ktor.client.plugins.HttpTimeout
import io.ktor.client.request.get
import io.ktor.client.statement.bodyAsText
import io.ktor.http.isSuccess
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.IO
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement

/** An error the viewer should read. The screen translates it. */
class LoadError(val word: Word, vararg val values: Pair<String, String>) : Exception(word.name)

/** The only place the app talks to playlist servers. */
object Http {
    val client = HttpClient {
        install(HttpTimeout) {
            requestTimeoutMillis = 60_000
            connectTimeoutMillis = 20_000
            socketTimeoutMillis = 60_000
        }
    }

    suspend fun text(url: String): String = withContext(Dispatchers.IO) {
        try {
            val response = client.get(url)
            if (!response.status.isSuccess()) throw statusError(response.status.value)
            response.bodyAsText()
        } catch (e: LoadError) {
            throw e
        } catch (e: HttpRequestTimeoutException) {
            throw LoadError(Word.ERROR_SLOW)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            throw LoadError(Word.ERROR_REACH)
        }
    }

    private fun statusError(code: Int): LoadError {
        // 401, 403 and 511 to 513 are how servers say "no" to a username or password.
        val refused = code == 401 || code == 403 || code in 511..513
        return LoadError(if (refused) Word.ERROR_REFUSED else Word.ERROR_STATUS, "status" to code.toString())
    }

    suspend fun json(url: String): JsonElement {
        val body = text(url)
        return withContext(Dispatchers.Default) {
            try {
                Json.parseToJsonElement(body)
            } catch (e: Exception) {
                throw LoadError(Word.ERROR_ANSWER)
            }
        }
    }
}

/** One interface over both playlist types. Results are kept in memory until the app closes. */
class Library(private val source: Source) {
    private val lock = Mutex()
    private var playlist: M3uLibrary? = null
    private val catalogs = mutableMapOf<Kind, Catalog>()
    private val details = mutableMapOf<String, Details>()

    /** Guides by channel, each with the moment it should be asked for again. */
    private val guides = mutableMapOf<String, Pair<Long, List<Program>>>()
    private val guideTurns = Semaphore(3)

    // Only a successful result is remembered, so "Try again" really tries again.
    private suspend fun playlist(): M3uLibrary = lock.withLock {
        playlist ?: Http.text(source.url).let { text ->
            withContext(Dispatchers.Default) {
                val entries = parseM3u(text)
                if (entries.isEmpty()) throw LoadError(Word.ERROR_NO_CHANNELS)
                buildM3uLibrary(entries)
            }
        }.also { playlist = it }
    }

    suspend fun catalog(kind: Kind): Catalog {
        if (source.type == SourceType.M3U) return playlist().catalogs.getValue(kind)
        return catalogs[kind] ?: loadCatalog(source, kind, Http::json).also { catalogs[kind] = it }
    }

    suspend fun details(item: Item): Details {
        if (source.type == SourceType.M3U) {
            return Details(episodes = if (item.kind == Kind.SERIES) playlist().episodes[item.id].orEmpty() else emptyList())
        }
        return details[item.key] ?: loadDetails(source, item, Http::json).also { details[item.key] = it }
    }

    /** What is on a channel now and next. M3U playlists don't have it, and without it the channel still plays. */
    suspend fun guide(channel: Item, now: Long): List<Program> {
        if (source.type == SourceType.M3U) return emptyList()
        guides[channel.id]?.let { (until, programs) -> if (until > now) return programs }
        return guideTurns.withPermit {
            val programs = try {
                loadGuide(source, channel, Http::json)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                emptyList()
            }
            guides[channel.id] = minOf(now + 15 * 60, programs.lastOrNull()?.end ?: Long.MAX_VALUE) to programs
            programs
        }
    }

    /** Checks a playlist before saving it, so mistakes show up on the form. */
    suspend fun test() {
        if (source.type == SourceType.XTREAM) signIn(source, Http::json) else catalog(Kind.LIVE)
    }
}
