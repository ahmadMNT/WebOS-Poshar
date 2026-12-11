package com.zoooz.mobile.data

/**
 * Makes searching forgiving. Arabic names are written in several ways, so hamzas on alef,
 * ta marbuta, alef maqsura, vowel marks and Arabic digits all count as their plain form.
 */
fun normalize(text: String): String = buildString {
    for (c in text.lowercase()) {
        when (c) {
            in 'ً'..'ٟ', 'ٰ', 'ـ' -> {} // vowel marks and the stretching stroke
            'أ', 'إ', 'آ', 'ٱ' -> append('ا') // alef with hamza or madda → alef
            'ى', 'ئ' -> append('ي') // alef maqsura, ya with hamza → ya
            'ؤ' -> append('و') // waw with hamza → waw
            'ة' -> append('ه') // ta marbuta → ha
            in '٠'..'٩' -> append('0' + (c - '٠'))
            else -> append(c)
        }
    }
}.trim()

const val SEARCH_LIMIT = 120

/** Items whose name contains the query, up to the limit. */
fun searchItems(items: List<Item>, query: String, limit: Int = SEARCH_LIMIT): List<Item> {
    val wanted = normalize(query)
    if (wanted.isEmpty()) return emptyList()
    return items.asSequence().filter { wanted in normalize(it.name) }.take(limit).toList()
}
