package com.zoooz.mobile.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.widthIn
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.zoooz.mobile.data.CardShape
import com.zoooz.mobile.data.TitlePlace

/** The screen is as wide as a tablet (600 dp or more), held either way. */
val LocalWide = compositionLocalOf { false }

/** Wide enough for the side bar and side-by-side panels: a tablet held sideways (900 dp or more). */
val LocalRail = compositionLocalOf { false }

/** How much bigger or smaller than usual the viewer wants titles, and the cards they sit on. */
val LocalTitleScale = compositionLocalOf { 1f }
val LocalItemScale = compositionLocalOf { 1f }

/** How much bigger or smaller the tabs are, and the round buttons that go with them. */
val LocalTabScale = compositionLocalOf { 1f }

/** Tall or wide cards, with the title on the picture or below it. */
val LocalCardShape = compositionLocalOf { CardShape.WIDE }
val LocalTitlePlace = compositionLocalOf { TitlePlace.ON }

@Composable
fun SizeProvider(content: @Composable () -> Unit) {
    BoxWithConstraints(Modifier.fillMaxSize()) {
        CompositionLocalProvider(LocalWide provides (maxWidth >= 600.dp), LocalRail provides (maxWidth >= 900.dp)) { content() }
    }
}

/** Keeps forms and settings a readable width on a big screen. A phone is not affected. */
@Composable
fun Centered(maxWidth: Dp = 560.dp, content: @Composable () -> Unit) {
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        Box(Modifier.widthIn(max = maxWidth).fillMaxHeight()) { content() }
    }
}
