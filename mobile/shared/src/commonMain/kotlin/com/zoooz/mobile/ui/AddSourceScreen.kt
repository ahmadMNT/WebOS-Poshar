/** First run, and the form for adding a playlist. */
package com.zoooz.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.zoooz.mobile.data.Library
import com.zoooz.mobile.data.Source
import com.zoooz.mobile.data.SourceType
import com.zoooz.mobile.data.addSource
import com.zoooz.mobile.data.normalizeServer
import com.zoooz.mobile.text.Word
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlin.random.Random

@Composable
fun WelcomeScreen(app: AppState) {
    val colors = LocalPalette.current
    Column(
        Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().verticalScroll(rememberScrollState()).padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp, Alignment.CenterVertically),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(t(Word.WELCOME), fontFamily = headingFont(), fontSize = 34.sp, lineHeight = 42.sp, textAlign = TextAlign.Center)
        Text(t(Word.WELCOME_TEXT), color = colors.muted, textAlign = TextAlign.Center)
        listOf(
            Triple(SourceType.M3U, Word.M3U_LINK, Word.ONE_PLAYLIST),
            Triple(SourceType.XTREAM, Word.XTREAM_LOGIN, Word.THREE_FIELDS),
        ).forEach { (type, title, text) ->
            Column(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(colors.panel)
                    .border(1.dp, colors.line, RoundedCornerShape(18.dp))
                    .clickable { app.push(Screen.AddSource(type)) }.padding(20.dp),
            ) {
                Text(t(title), fontSize = 18.sp, color = colors.light)
                Text(t(text), Modifier.padding(top = 4.dp), color = colors.muted, fontSize = 14.sp)
            }
        }
        LanguageChoices(app)
    }
}

@Composable
private fun Field(value: String, onChange: (String) -> Unit, label: String, type: KeyboardType = KeyboardType.Text, secret: Boolean = false) {
    OutlinedTextField(
        value,
        onChange,
        Modifier.fillMaxWidth(),
        label = { Text(label) },
        singleLine = true,
        shape = RoundedCornerShape(16.dp),
        keyboardOptions = KeyboardOptions(keyboardType = type, autoCorrectEnabled = false),
        visualTransformation = if (secret) PasswordVisualTransformation() else VisualTransformation.None,
    )
}

@Composable
fun AddSourceScreen(app: AppState, type: SourceType) {
    var name by rememberSaveable { mutableStateOf("") }
    var url by rememberSaveable { mutableStateOf("") }
    var server by rememberSaveable { mutableStateOf("") }
    var username by rememberSaveable { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<Throwable?>(null) }
    var missing by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val m3u = type == SourceType.M3U
    val defaultName = t(if (m3u) Word.MY_PLAYLIST else Word.MY_ACCOUNT)

    fun connect() {
        missing = if (m3u) url.isBlank() else server.isBlank() || username.isBlank() || password.isBlank()
        if (missing || busy) return
        busy = true
        error = null
        scope.launch {
            val link = url.trim()
            val source = Source(
                id = "s" + Random.nextLong().toString(36),
                type = type,
                name = name.trim().ifEmpty { defaultName },
                url = if (!m3u || "://" in link) link else "http://$link",
                server = if (m3u) "" else normalizeServer(server),
                username = username.trim(),
                password = password.trim(),
            )
            try {
                Library(source).test()
                app.store.update { it.addSource(source) }
                app.stack.clear()
                app.tab = Tab.HOME
            } catch (e: CancellationException) {
                throw e
            } catch (e: Throwable) {
                error = e
            } finally {
                busy = false
            }
        }
    }

    Column(
        Modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        BackButton({ app.pop() })
        Heading(t(if (m3u) Word.M3U_LINK else Word.XTREAM_LOGIN))
        Field(name, { name = it }, t(Word.NAME_OPTIONAL))
        if (m3u) {
            Field(url, { url = it }, t(Word.PLAYLIST_ADDRESS), KeyboardType.Uri)
        } else {
            Field(server, { server = it }, t(Word.SERVER), KeyboardType.Uri)
            Field(username, { username = it }, t(Word.USERNAME), KeyboardType.Ascii)
            Field(password, { password = it }, t(Word.PASSWORD), KeyboardType.Password, secret = true)
        }
        if (missing) Text(t(Word.FILL_ALL), color = LocalPalette.current.light)
        error?.let { Text(errorText(it), color = LocalPalette.current.light) }
        GoldButton(t(if (busy) Word.CONNECTING else Word.CONNECT), { connect() }, Modifier.fillMaxWidth(), enabled = !busy)
    }
}
