/** The phone side of the remote: finding the TV, and the messages sent to it. */
package com.zoooz.mobile.data

import io.ktor.client.plugins.timeout
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.client.statement.bodyAsText
import io.ktor.http.decodeURLQueryComponent
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.IO
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonObjectBuilder
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

const val TV_PORT = 8765

/** A TV this phone is paired with. */
@Serializable
data class TvLink(val host: String, val port: Int = TV_PORT, val token: String, val name: String = "TV")

/**
 * Only addresses inside a home network are accepted, so a link from a web page
 * can't point the remote (and a typed password) at someone else's server.
 */
fun isHomeAddress(host: String): Boolean {
    if (host == "localhost") return true
    val parts = host.split('.').map { it.toIntOrNull() ?: return false }
    if (parts.size != 4 || parts.any { it !in 0..255 }) return false
    return parts[0] == 10 || parts[0] == 127 ||
        (parts[0] == 192 && parts[1] == 168) ||
        (parts[0] == 172 && parts[1] in 16..31) ||
        (parts[0] == 169 && parts[1] == 254)
}

/** Reads the link inside the TV's QR code: zoooz://pair?host=…&port=…&token=…&name=… */
fun parsePairLink(link: String): TvLink? {
    if (!link.startsWith("zoooz://pair?")) return null
    val values = link.substringAfter('?').split('&').filter { '=' in it }
        .associate { it.substringBefore('=') to it.substringAfter('=').decodeURLQueryComponent(plusIsSpace = false) }
    val host = values["host"] ?: return null
    val token = values["token"]?.takeIf { it.isNotEmpty() } ?: return null
    if (!isHomeAddress(host)) return null
    return TvLink(host, values["port"]?.toIntOrNull() ?: TV_PORT, token, values["name"] ?: "TV")
}

/** "192.168.1.20" or "192.168.1.20:8766", as typed from the TV screen. */
fun parseAddress(typed: String): Pair<String, Int>? {
    val text = typed.trim().removePrefix("http://").trimEnd('/')
    val host = text.substringBefore(':')
    val port = if (':' in text) text.substringAfter(':').toIntOrNull() ?: return null else TV_PORT
    return if (isHomeAddress(host)) host to port else null
}

@Serializable
data class TvTrack(val id: Int, val label: String = "", val selected: Boolean = false)

@Serializable
data class TvPlaying(
    val title: String,
    val subtitle: String = "",
    val live: Boolean = false,
    val paused: Boolean = false,
    val audio: List<TvTrack> = emptyList(),
    val subtitles: List<TvTrack> = emptyList(),
)

@Serializable
data class TvState(val name: String = "TV", val playing: TvPlaying? = null)

@Serializable
data class TvTitle(val id: String, val kind: String, val name: String, val group: String = "")

@Serializable
data class TvChannels(val recent: List<TvTitle> = emptyList(), val favorites: List<TvTitle> = emptyList())

@Serializable
data class TvPlaylist(
    val id: String,
    val name: String,
    val type: String,
    val active: Boolean = false,
    /** The link, or the Xtream server. The password never comes back from the TV. */
    val address: String = "",
    val username: String = "",
)

/**
 * Why the TV didn't do it. [reason] is "offline", "unauthorized", "code", "wait",
 * or a sentence from the TV to show as it is.
 */
class TvError(val reason: String) : Exception(reason)

private val json = Json { ignoreUnknownKeys = true }

private suspend fun send(host: String, port: Int, message: JsonObject, patience: Long): JsonElement = withContext(Dispatchers.IO) {
    val answer = try {
        val response = Http.client.post("http://$host:$port/remote") {
            timeout {
                connectTimeoutMillis = 4_000
                requestTimeoutMillis = patience
                socketTimeoutMillis = patience
            }
            setBody(message.toString())
        }
        json.parseToJsonElement(response.bodyAsText()).jsonObject
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        throw TvError("offline")
    }
    if (answer["ok"]?.jsonPrimitive?.boolean != true) throw TvError(answer["error"]?.jsonPrimitive?.content ?: "offline")
    answer.getValue("result")
}

/** Trades the code on the TV screen for the secret that later messages carry. */
suspend fun pairWithCode(host: String, port: Int, code: String): TvLink {
    val result = send(host, port, buildJsonObject {
        put("method", "pair")
        put("params", buildJsonObject { put("code", code.trim()) })
    }, 8_000).jsonObject
    return TvLink(host, port, result.getValue("token").jsonPrimitive.content, result["name"]?.jsonPrimitive?.content ?: "TV")
}

class TvClient(private val link: TvLink) {
    private suspend fun call(method: String, patience: Long = 8_000, params: JsonObjectBuilder.() -> Unit = {}): JsonElement =
        send(link.host, link.port, buildJsonObject {
            put("method", method)
            put("token", link.token)
            put("params", buildJsonObject(params))
        }, patience)

    suspend fun state(): TvState = json.decodeFromJsonElement(call("state"))
    suspend fun key(key: String) { call("key") { put("key", key) } }
    suspend fun section(section: String) { call("section") { put("section", section) } }
    suspend fun volume(change: String) { call("volume") { put("change", change) } }
    suspend fun pointer(action: String, dx: Float = 0f, dy: Float = 0f) {
        call("pointer") {
            put("action", action)
            put("dx", dx)
            put("dy", dy)
        }
    }
    /** A null [id] turns subtitles off. */
    suspend fun track(type: String, id: Int?) {
        call("track") {
            put("type", type)
            put("id", id)
        }
    }
    // Searching or loading a big playlist can take the TV a while.
    suspend fun channels(): TvChannels = json.decodeFromJsonElement(call("channels", 60_000))
    suspend fun search(query: String): List<TvTitle> = json.decodeFromJsonElement(call("search", 60_000) { put("query", query) })
    suspend fun play(title: TvTitle) {
        call("play", 60_000) {
            put("id", title.id)
            put("kind", title.kind)
        }
    }
    suspend fun playlists(): List<TvPlaylist> = json.decodeFromJsonElement(call("playlists"))
    suspend fun addPlaylist(type: SourceType, name: String, address: String, username: String, password: String) {
        call("addPlaylist", 70_000) {
            put("type", if (type == SourceType.M3U) "m3u" else "xtream")
            put("name", name)
            put("address", address)
            put("username", username)
            put("password", password)
        }
    }
    /** An empty [password] keeps the one the TV has. */
    suspend fun updatePlaylist(id: String, type: SourceType, name: String, address: String, username: String, password: String) {
        call("updatePlaylist", 70_000) {
            put("id", id)
            put("type", if (type == SourceType.M3U) "m3u" else "xtream")
            put("name", name)
            put("address", address)
            put("username", username)
            put("password", password)
        }
    }
    suspend fun removePlaylist(id: String) { call("removePlaylist") { put("id", id) } }
}
