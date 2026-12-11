package com.zoooz.mobile.data

data class M3uEntry(val name: String, val url: String, val logo: String? = null, val group: String? = null)

private val ATTRIBUTE = Regex("""([\w-]+)="([^"]*)"""")
private val SCHEME = Regex("^[a-z][a-z0-9+.-]*://", RegexOption.IGNORE_CASE)

/** The name starts after the first comma that is not inside a quoted attribute. */
private fun splitExtinf(line: String): Pair<String, String> {
    var quoted = false
    line.forEachIndexed { i, c ->
        if (c == '"') quoted = !quoted
        else if (c == ',' && !quoted) return line.substring(0, i) to line.substring(i + 1).trim()
    }
    return line to ""
}

fun parseM3u(text: String): List<M3uEntry> {
    val entries = mutableListOf<M3uEntry>()
    var pending: M3uEntry? = null
    for (raw in text.lineSequence()) {
        val line = raw.removePrefix("﻿").trim()
        if (line.isEmpty()) continue
        when {
            line.startsWith("#EXTINF") -> {
                val (attributes, name) = splitExtinf(line)
                val found = ATTRIBUTE.findAll(attributes)
                    .associate { it.groupValues[1].lowercase() to it.groupValues[2].trim() }
                pending = M3uEntry(
                    name = name.ifEmpty { found["tvg-name"].orEmpty() }.ifEmpty { "Unnamed" },
                    url = "",
                    logo = found["tvg-logo"]?.ifEmpty { null },
                    group = found["group-title"]?.ifEmpty { null },
                )
            }
            line.startsWith("#EXTGRP:") -> {
                val current = pending
                if (current != null && current.group == null) {
                    pending = current.copy(group = line.substring(8).trim().ifEmpty { null })
                }
            }
            !line.startsWith("#") -> {
                val current = pending
                if (current != null && SCHEME.containsMatchIn(line)) entries.add(current.copy(url = line))
                pending = null
            }
        }
    }
    return entries
}

private val VIDEO_FILE = Regex("""\.(mp4|mkv|avi|mov|m4v|wmv|flv|webm)(\?|$)""", RegexOption.IGNORE_CASE)
private val VIDEO_FOLDER = Regex("/(movie|series)/", RegexOption.IGNORE_CASE)
private val EPISODE = Regex("""^(.*?)[\s._-]*\bS(\d{1,2})[\s._-]*E(\d{1,3})\b""", RegexOption.IGNORE_CASE)

class M3uLibrary(val catalogs: Map<Kind, Catalog>, val episodes: Map<String, List<Episode>>)

/** Splits playlist entries into live channels, movies and series. */
fun buildM3uLibrary(entries: List<M3uEntry>): M3uLibrary {
    val items = Kind.entries.associateWith { mutableListOf<Item>() }
    val groups = Kind.entries.associateWith { linkedMapOf<String, Category>() }
    val episodes = linkedMapOf<String, MutableList<Episode>>()

    fun categoryFor(kind: Kind, group: String?): String {
        val name = group ?: "Other"
        groups.getValue(kind).getOrPut(name) { Category(name, name) }
        return name
    }

    for (entry in entries) {
        val isVideo = VIDEO_FILE.containsMatchIn(entry.url) || VIDEO_FOLDER.containsMatchIn(entry.url)
        val episode = if (isVideo) EPISODE.find(entry.name) else null
        val show = episode?.groupValues?.get(1)?.trim().orEmpty()

        if (episode != null && show.isNotEmpty()) {
            val id = "show:${show.lowercase()}"
            if (id !in episodes) {
                episodes[id] = mutableListOf()
                items.getValue(Kind.SERIES).add(
                    Item(id, Kind.SERIES, show, categoryFor(Kind.SERIES, entry.group), image = entry.logo),
                )
            }
            episodes.getValue(id).add(
                Episode(
                    id = entry.url,
                    title = entry.name,
                    season = episode.groupValues[2].toInt(),
                    number = episode.groupValues[3].toInt(),
                    url = entry.url,
                    image = entry.logo,
                ),
            )
        } else {
            val kind = if (isVideo) Kind.MOVIE else Kind.LIVE
            val list = items.getValue(kind)
            list.add(
                Item(
                    id = entry.url,
                    kind = kind,
                    name = entry.name,
                    categoryId = categoryFor(kind, entry.group),
                    image = entry.logo,
                    url = entry.url,
                    number = if (kind == Kind.LIVE) list.size + 1 else null,
                ),
            )
        }
    }

    return M3uLibrary(
        catalogs = Kind.entries.associateWith { Catalog(groups.getValue(it).values.toList(), items.getValue(it)) },
        episodes = episodes.mapValues { (_, list) -> list.sortedWith(compareBy({ it.season }, { it.number })) },
    )
}
