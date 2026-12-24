package com.zoooz.mobile.data

import kotlinx.serialization.Serializable

/** The orders Movies and Series can be put in. Without one they stay as the provider sent them. */
@Serializable
enum class Order { AZ, ZA, OLDEST, NEWEST }

private const val ACCENTED = "àáâãäåçèéêëìíîïñòóôõöùúûüýÿ"
private const val PLAIN = "aaaaaaceeeeiiiinooooouuuuyy"
private val DIGITS = Regex("\\d+")

/** What a name is compared by. */
private fun nameKey(name: String): String {
    val plain = normalize(name)
        .map { c -> ACCENTED.indexOf(c).let { if (it < 0) c else PLAIN[it] } }
        .joinToString("")
        .dropWhile { !it.isLetterOrDigit() } // "[4K] Name" goes under 4, not before everything else
    return DIGITS.replace(plain) { it.value.padStart(6, '0') } // Rocky 2 before Rocky 10
}

/** Playlists that say when a title was added. M3U ones don't. */
fun hasDates(items: List<Item>) = items.any { (it.added ?: 0) > 0 }

fun List<Item>.inOrder(order: Order?): List<Item> = when (order) {
    null -> this
    Order.AZ -> byName { it.sortedBy { (key, _) -> key } }
    Order.ZA -> byName { it.sortedByDescending { (key, _) -> key } }
    // Added in the same second: providers hand out numbers in order.
    Order.OLDEST -> byDate(compareBy<Item> { it.added }.thenBy { it.id.toLongOrNull() ?: 0 })
    Order.NEWEST -> byDate(compareByDescending<Item> { it.added }.thenByDescending { it.id.toLongOrNull() ?: 0 })
}

private fun List<Item>.byName(sort: (List<Pair<String, Item>>) -> List<Pair<String, Item>>) =
    sort(map { nameKey(it.name) to it }).map { it.second }

/** Titles without a date come last either way. */
private fun List<Item>.byDate(comparator: Comparator<Item>): List<Item> {
    val (dated, undated) = partition { (it.added ?: 0) > 0 }
    return dated.sortedWith(comparator) + undated
}
