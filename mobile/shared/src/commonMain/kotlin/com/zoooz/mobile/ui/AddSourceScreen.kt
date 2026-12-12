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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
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
import com.zoooz.mobile.data.LoadError
import com.zoooz.mobile.data.Source
import com.zoooz.mobile.data.SourceType
import com.zoooz.mobile.data.addSource
import com.zoooz.mobile.data.replaceSource
import com.zoooz.mobile.data.exactly
import com.zoooz.mobile.data.normalizeServer
import com.zoooz.mobile.data.parseLogin
import com.zoooz.mobile.rememberQrScanner
import com.zoooz.mobile.text.Word
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlin.random.Random

@Composable
fun WelcomeScreen(app: AppState) = Centered { WelcomeContent(app) }

@Composable
private fun WelcomeContent(app: AppState) {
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
                Text(t(title), fontSize = 18.sp, color = colors.accent)
                Text(t(text), Modifier.padding(top = 4.dp), color = colors.muted, fontSize = 14.sp)
            }
        }
        Chip(t(Word.TV_REMOTE), false, { app.push(Screen.Remote) }, Icons.remote)
        LanguageChoices(app)
    }
}

@Composable
internal fun Field(
    value: String,
    onChange: (String) -> Unit,
    label: String,
    type: KeyboardType = KeyboardType.Text,
    secret: Boolean = false,
    exact: Boolean = true,
) {
    var shown by remember { mutableStateOf(false) }
    OutlinedTextField(
        value,
        onChange,
        Modifier.fillMaxWidth(),
        label = { Text(label) },
        singleLine = true,
        shape = RoundedCornerShape(16.dp),
        // Servers tell upper and lower case apart, so a keyboard that capitalizes the first letter would break a login.
        keyboardOptions = KeyboardOptions(
            capitalization = if (exact) KeyboardCapitalization.None else KeyboardCapitalization.Words,
            autoCorrectEnabled = false,
            keyboardType = type,
        ),
        visualTransformation = if (secret && !shown) PasswordVisualTransformation() else VisualTransformation.None,
        trailingIcon = if (secret) {
            { Icon(if (shown) Icons.eyeOff else Icons.eye, null, Modifier.clickable { shown = !shown }.padding(8.dp).size(36.dp)) }
        } else null,
    )
}

@Composable
fun AddSourceScreen(app: AppState, type: SourceType, editId: String? = null) {
    // Changing a saved playlist: the same form, filled in.
    val existing = remember(editId) { editId?.let { id -> app.data.sources.firstOrNull { it.id == id } } }
    var name by rememberSaveable { mutableStateOf(existing?.name ?: "") }
    var url by rememberSaveable { mutableStateOf(existing?.url ?: "") }
    var server by rememberSaveable { mutableStateOf(existing?.server ?: "") }
    var username by rememberSaveable { mutableStateOf(existing?.username ?: "") }
    var password by remember { mutableStateOf(existing?.password ?: "") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<Throwable?>(null) }
    var missing by remember { mutableStateOf(false) }
    // What was sent, shown when the server refuses the login, so a typing slip is easy to see.
    var sent by remember { mutableStateOf<Source?>(null) }
    var scanProblem by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val m3u = type == SourceType.M3U
    // A QR code fills the form, so a login is never typed.
    val scan = rememberQrScanner(t(Word.SCAN_LOGIN_HINT), t(Word.CAMERA_DENIED)) { text ->
        val login = if (m3u) null else parseLogin(text)
        when {
            m3u && text.trim().startsWith("http", true) -> url = exactly(text)
            login != null -> {
                server = login.server
                username = login.username
                password = login.password
            }
            else -> scanProblem = true
        }
    }
    val defaultName = t(if (m3u) Word.MY_PLAYLIST else Word.MY_ACCOUNT)

    fun connect() {
        missing = if (m3u) url.isBlank() else server.isBlank() || username.isBlank() || password.isBlank()
        if (missing || busy) return
        busy = true
        error = null
        scope.launch {
            val link = url.trim()
            val source = Source(
                // A changed playlist keeps its id, so its favorites, pins and progress stay with it.
                id = existing?.id ?: ("s" + Random.nextLong().toString(36)),
                type = type,
                name = name.trim().ifEmpty { defaultName },
                url = if (!m3u || "://" in link) link else "http://$link",
                server = if (m3u) "" else normalizeServer(exactly(server)),
                username = exactly(username),
                password = exactly(password),
            )
            sent = source
            try {
                Library(source).test()
                if (existing == null) {
                    app.store.update { it.addSource(source) }
                    app.stack.clear()
                    app.tab = Tab.HOME
                } else {
                    val inUse = app.data.active?.id == source.id
                    app.store.update { it.replaceSource(source) }
                    app.forget(source.id)
                    if (inUse) {
                        app.reload()
                        app.stack.clear()
                        app.tab = Tab.HOME
                    } else {
                        app.pop()
                    }
                }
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
        Heading(t(if (existing != null) Word.EDIT_PLAYLIST else if (m3u) Word.M3U_LINK else Word.XTREAM_LOGIN))
        GoldButton(t(Word.SCAN_QR), { scanProblem = false; scan() }, Modifier.fillMaxWidth(), icon = Icons.qr)
        if (scanProblem) Text(t(Word.NOT_LOGIN_CODE), color = LocalPalette.current.accent)
        Field(name, { name = it }, t(Word.NAME_OPTIONAL), exact = false)
        if (m3u) {
            Field(url, { url = it }, t(Word.PLAYLIST_ADDRESS), KeyboardType.Uri)
        } else {
            Field(server, { server = it }, t(Word.SERVER), KeyboardType.Uri)
            Field(username, { username = it }, t(Word.USERNAME), KeyboardType.Ascii)
            Field(password, { password = it }, t(Word.PASSWORD), KeyboardType.Password, secret = true)
        }
        if (missing) Text(t(Word.FILL_ALL), color = LocalPalette.current.accent)
        error?.let { Text(errorText(it), color = LocalPalette.current.accent) }
        if ((error as? LoadError)?.word == Word.ERROR_REFUSED) {
            if (!m3u) {
                sent?.let {
                    Text(
                        t(Word.SENT_DETAILS, "server" to it.server, "user" to it.username, "count" to it.password.length, "first" to it.password.take(1)),
                        color = LocalPalette.current.muted, fontSize = 12.sp,
                    )
                }
            }
            Text(t(Word.REFUSED_TIP), color = LocalPalette.current.muted, fontSize = 12.sp)
        }
        GoldButton(
            t(if (existing != null) (if (busy) Word.SAVING else Word.SAVE) else if (busy) Word.CONNECTING else Word.CONNECT),
            { connect() }, Modifier.fillMaxWidth(), enabled = !busy,
        )
    }
}
