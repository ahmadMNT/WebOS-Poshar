package com.zoooz.mobile.data

import com.zoooz.mobile.text.Word
import io.ktor.http.decodeURLQueryComponent
import io.ktor.http.encodeURLParameter
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlin.io.encoding.Base64
import kotlin.io.encoding.ExperimentalEncodingApi

typealias GetJson = suspend (String) -> JsonElement

/** Accepts what people actually type: no scheme, trailing slash, or a pasted player_api/get.php link. */
fun normalizeServer(input: String): String {
    var server = input.trim()
    if (!server.startsWith("http://", true) && !server.startsWith("https://", true)) server = "http://$server"
    server = server.replace(Regex("""/(player_api|get)\.php.*$""", RegexOption.IGNORE_CASE), "")
    return server.trimEnd('/')
}

/** Pasted text often carries spaces and invisible characters that no server accepts. */
fun exactly(text: String): String =
    text.filterNot { it.isWhitespace() || it.code in 0x200B..0x200F || it.code in 0x202A..0x202E || it.code == 0xFEFF }

class XtreamLogin(val server: String, val username: String, val password: String)

/**
 * A login held in a QR code. It can be the provider's link (player_api.php, get.php or a stream link with the
 * username and password in it), or lines such as "host: ...", "username: ...", "password: ...".
 */
fun parseLogin(text: String): XtreamLogin? = loginFromLink(text.trim()) ?: loginFromLines(text)

private fun loginFromLink(raw: String): XtreamLogin? {
    val match = Regex("""^(https?://[^/?#\s]+)([^?#\s]*)\??([^#\s]*)""", RegexOption.IGNORE_CASE).find(raw) ?: return null
    val (server, path, query) = match.destructured
    val params = query.split('&').filter { '=' in it }
        .associate { it.substringBefore('=').lowercase() to it.substringAfter('=').decodeURLQueryComponent(plusIsSpace = false) }
    var user = params["username"] ?: params["user"]
    var password = params["password"] ?: params["pass"]
    if (user == null || password == null) {
        // A stream link: http://host/live/USER/PASSWORD/123.ts
        val parts = path.trim('/').split('/')
        if (parts.size >= 3 && parts[0].lowercase() in setOf("live", "movie", "series")) {
            user = parts[1].decodeURLQueryComponent(plusIsSpace = false)
            password = parts[2].decodeURLQueryComponent(plusIsSpace = false)
        }
    }
    if (user.isNullOrBlank() || password.isNullOrBlank()) return null
    return XtreamLogin(normalizeServer(server), exactly(user), exactly(password))
}

private fun loginFromLines(text: String): XtreamLogin? {
    val values = text.lines().mapNotNull { line ->
        val found = Regex("""^\s*([A-Za-z ]+?)\s*[:=]\s*(.+?)\s*$""").find(line) ?: return@mapNotNull null
        found.groupValues[1].lowercase().trim() to found.groupValues[2]
    }.toMap()
    val host = values["host"] ?: values["server"] ?: values["url"] ?: values["portal"]
    val user = values["username"] ?: values["user"]
    val password = values["password"] ?: values["pass"]
    if (host.isNullOrBlank() || user.isNullOrBlank() || password.isNullOrBlank()) return null
    return XtreamLogin(normalizeServer(exactly(host)), exactly(user), exactly(password))
}

fun apiUrl(source: Source, action: String? = null, extra: Map<String, String> = emptyMap()): String {
    val params = buildMap {
        put("username", source.username)
        put("password", source.password)
        putAll(extra)
        if (action != null) put("action", action)
    }
    val query = params.entries.joinToString("&") { "${it.key}=${it.value.encodeURLParameter()}" }
    return "${source.server}/player_api.php?$query"
}

fun streamUrl(source: Source, folder: String, id: String, extension: String): String =
    "${source.server}/$folder/${source.username.encodeURLParameter()}/${source.password.encodeURLParameter()}/$id.$extension"

// Servers are loose with types, so everything is read defensively.
private fun JsonElement?.obj(): JsonObject = this as? JsonObject ?: JsonObject(emptyMap())
private fun JsonElement?.objects(): List<JsonObject> = (this as? JsonArray)?.filterIsInstance<JsonObject>().orEmpty()
private fun JsonElement?.raw(): String? = (this as? JsonPrimitive)?.takeIf { it !is JsonNull }?.content?.trim()
private fun JsonElement?.text(): String? = raw()?.takeIf { it.isNotEmpty() && it != "0" }
private fun JsonElement?.year(): String? = text()?.let { Regex("""(19|20)\d\d""").find(it)?.value }
private fun JsonElement?.firstImage(): String? = if (this is JsonArray) firstOrNull().text() else text()
private fun JsonElement?.int(): Int? = raw()?.toDoubleOrNull()?.toInt()?.takeIf { it != 0 }

suspend fun signIn(source: Source, getJson: GetJson) {
    val user = getJson(apiUrl(source)).obj()["user_info"].obj()
    if (user["auth"].raw() != "1") throw LoadError(Word.ERROR_REJECTED)
    val status = user["status"].text()
    if (status != null && !status.equals("active", true)) {
        throw LoadError(Word.ERROR_ACCOUNT, "status" to status.lowercase())
    }
}

private fun actions(kind: Kind) = when (kind) {
    Kind.LIVE -> "get_live_categories" to "get_live_streams"
    Kind.MOVIE -> "get_vod_categories" to "get_vod_streams"
    Kind.SERIES -> "get_series_categories" to "get_series"
}

fun toItem(source: Source, kind: Kind, raw: JsonObject): Item? {
    val id = raw[if (kind == Kind.SERIES) "series_id" else "stream_id"].raw()?.ifEmpty { null } ?: return null
    val item = Item(
        id = id,
        kind = kind,
        name = raw["name"].text() ?: "Unnamed",
        categoryId = raw["category_id"].raw().orEmpty(),
        image = raw[if (kind == Kind.SERIES) "cover" else "stream_icon"].text(),
        rating = raw["rating"].text(),
        added = (raw["added"] ?: raw["last_modified"]).raw()?.toLongOrNull(),
    )
    return when (kind) {
        Kind.LIVE -> item.copy(
            number = raw["num"].int(),
            url = streamUrl(source, "live", id, "m3u8"),
            altUrl = streamUrl(source, "live", id, "ts"),
        )
        Kind.MOVIE -> item.copy(
            url = streamUrl(source, "movie", id, raw["container_extension"].text() ?: "mp4"),
            year = (raw["year"] ?: raw["releasedate"]).year(),
        )
        Kind.SERIES -> item.copy(
            plot = raw["plot"].text(),
            genre = raw["genre"].text(),
            year = (raw["releaseDate"] ?: raw["release_date"]).year(),
            backdrop = raw["backdrop_path"].firstImage(),
        )
    }
}

suspend fun loadCatalog(source: Source, kind: Kind, getJson: GetJson): Catalog = coroutineScope {
    val (categoryAction, itemAction) = actions(kind)
    val categories = async { getJson(apiUrl(source, categoryAction)) }
    val items = async { getJson(apiUrl(source, itemAction)) }
    Catalog(
        categories = categories.await().objects().map {
            Category(it["category_id"].raw().orEmpty(), it["category_name"].text() ?: "Other")
        },
        items = items.await().objects().mapNotNull { toItem(source, kind, it) },
    )
}

fun toEpisodes(source: Source, raw: JsonElement?): List<Episode> {
    // Most servers send { "1": [...], "2": [...] }, some send a plain array of arrays.
    val seasons: Collection<JsonElement> = when (raw) {
        is JsonObject -> raw.values
        is JsonArray -> raw
        else -> emptyList()
    }
    val episodes = mutableListOf<Episode>()
    for (season in seasons) {
        for (e in season.objects()) {
            val id = e["id"].raw()?.ifEmpty { null } ?: continue
            val number = e["episode_num"].int() ?: (episodes.size + 1)
            episodes.add(
                Episode(
                    id = id,
                    title = e["title"].text() ?: "Episode $number",
                    season = e["season"].int() ?: 1,
                    number = number,
                    url = streamUrl(source, "series", id, e["container_extension"].text() ?: "mp4"),
                    image = e["info"].obj()["movie_image"].text(),
                ),
            )
        }
    }
    return episodes.sortedWith(compareBy({ it.season }, { it.number }))
}

suspend fun loadDetails(source: Source, item: Item, getJson: GetJson): Details {
    if (item.kind == Kind.LIVE) return Details()
    val series = item.kind == Kind.SERIES
    val data = getJson(
        apiUrl(
            source,
            if (series) "get_series_info" else "get_vod_info",
            mapOf((if (series) "series_id" else "vod_id") to item.id),
        ),
    ).obj()
    val info = data["info"].obj()
    return Details(
        plot = (info["plot"] ?: info["description"]).text(),
        genre = info["genre"].text(),
        year = (info["releasedate"] ?: info["releaseDate"] ?: info["release_date"]).year(),
        rating = info["rating"].text(),
        duration = info["duration"].text(),
        backdrop = info["backdrop_path"].firstImage(),
        image = (info["movie_image"] ?: info["cover"]).text(),
        episodes = if (series) toEpisodes(source, data["episodes"]) else emptyList(),
    )
}

/** Guide titles arrive as base64 of UTF-8; a few servers send plain text. */
@OptIn(ExperimentalEncodingApi::class)
private fun decoded(raw: String): String = try {
    Base64.withPadding(Base64.PaddingOption.PRESENT_OPTIONAL).decode(raw).decodeToString(throwOnInvalidSequence = true).trim()
} catch (e: Exception) {
    raw
}

/** What is on a channel now and next. Empty when the provider has no guide for it. */
suspend fun loadGuide(source: Source, channel: Item, getJson: GetJson): List<Program> =
    getJson(apiUrl(source, "get_short_epg", mapOf("stream_id" to channel.id, "limit" to "6"))).obj()["epg_listings"].objects()
        .mapNotNull {
            val title = it["title"].text()?.let(::decoded).orEmpty()
            val start = it["start_timestamp"].raw()?.toLongOrNull() ?: return@mapNotNull null
            val end = it["stop_timestamp"].raw()?.toLongOrNull() ?: return@mapNotNull null
            if (title.isEmpty() || end <= start) null else Program(title, start, end)
        }
        .sortedBy { it.start }
