package com.zoooz.mobile.data

import kotlinx.serialization.Serializable

@Serializable
enum class Kind { LIVE, MOVIE, SERIES }

@Serializable
data class Item(
    val id: String,
    val kind: Kind,
    val name: String,
    val categoryId: String,
    val image: String? = null,
    /** Stream address. Series have none: their episodes do. */
    val url: String? = null,
    /** Second address for the same stream, tried when the first one fails. */
    val altUrl: String? = null,
    val number: Int? = null,
    val rating: String? = null,
    val year: String? = null,
    val genre: String? = null,
    val plot: String? = null,
    val backdrop: String? = null,
    /** Unix seconds, used to find the newest titles. */
    val added: Long? = null,
) {
    val key: String get() = "$kind:$id"
}

data class Category(val id: String, val name: String)

data class Catalog(val categories: List<Category> = emptyList(), val items: List<Item> = emptyList())

data class Episode(
    val id: String,
    val title: String,
    val season: Int,
    val number: Int,
    val url: String,
    val image: String? = null,
)

data class Details(
    val plot: String? = null,
    val genre: String? = null,
    val year: String? = null,
    val rating: String? = null,
    val duration: String? = null,
    val backdrop: String? = null,
    val image: String? = null,
    val episodes: List<Episode> = emptyList(),
)

/** One entry of a channel's program guide. Times are Unix seconds. */
data class Program(val title: String, val start: Long, val end: Long)

fun List<Program>.onAir(now: Long): Program? = firstOrNull { it.start <= now && it.end > now }

@Serializable
enum class SourceType { M3U, XTREAM }

@Serializable
data class Source(
    val id: String,
    val type: SourceType,
    val name: String,
    /** M3U only. */
    val url: String = "",
    /** Xtream only, as are the two below. */
    val server: String = "",
    val username: String = "",
    val password: String = "",
)
