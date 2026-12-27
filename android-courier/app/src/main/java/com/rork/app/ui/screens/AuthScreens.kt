package com.rork.app.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Send
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupProperties
import com.rork.app.R
import com.rork.app.data.AppViewModel
import com.rork.app.data.AuthService
import com.rork.app.data.SupabaseConfig
import com.rork.app.i18n.LocalTranslator
import com.rork.app.model.Language
import com.rork.app.ui.isValidTjPhone
import com.rork.app.ui.components.PrimaryButton
import com.rork.app.ui.components.NurTextField
import com.rork.app.ui.components.RussianTextField
import com.rork.app.ui.theme.Brand
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private sealed class AuthScreen {
    data object Selection : AuthScreen()
    data class Login(val phone: String = "+992") : AuthScreen()
    data class Recovery(val phone: String) : AuthScreen()
    data class RecoveryChat(val phone: String) : AuthScreen()
}

/**
 * Auth flow of the courier app: NO in-app registration and NO Telegram codes.
 * Couriers are registered through the Telegram bot; the app only logs in with
 * phone + server-verified password, with a support chat for password recovery.
 */
@Composable
fun AuthFlow(vm: AppViewModel) {
    var screen by remember { mutableStateOf<AuthScreen>(AuthScreen.Selection) }
    var showOffer by remember { mutableStateOf(false) }
    val t = LocalTranslator.current

    Box(
        Modifier
            .fillMaxSize()
            .background(Brush.verticalGradient(listOf(Brand.NavyDeep, Brand.Navy, Brand.NavySoft)))
    ) {
        Box(
            Modifier
                .size(320.dp)
                .align(Alignment.TopEnd)
                .offset(x = 90.dp, y = (-90).dp)
                .background(Brush.radialGradient(listOf(Brand.Amber.copy(alpha = 0.12f), Color.Transparent))),
        )
        AnimatedContent(
            targetState = screen,
            transitionSpec = {
                (slideInHorizontally { it / 3 } + fadeIn(tween(250))) togetherWith
                    (slideOutHorizontally { -it / 3 } + fadeOut(tween(200)))
            },
            label = "auth",
        ) { target ->
            when (target) {
                is AuthScreen.Selection -> AuthSelectionScreen(
                    onLogin = { screen = AuthScreen.Login() },
                    onBecomeCourier = { },
                )
                is AuthScreen.Login -> LoginScreen(
                    vm = vm,
                    initialPhone = target.phone,
                    onBack = { screen = AuthScreen.Selection },
                    onForgot = { phone -> screen = AuthScreen.Recovery(phone) },
                    onOpenOffer = { showOffer = true },
                )
                is AuthScreen.Recovery -> RecoveryScreen(
                    phone = target.phone,
                    onBack = { screen = AuthScreen.Login(target.phone) },
                    onOpenChat = { screen = AuthScreen.RecoveryChat(target.phone) },
                )
                is AuthScreen.RecoveryChat -> RecoveryChatScreen(
                    phone = target.phone,
                    onBack = { screen = AuthScreen.Recovery(target.phone) },
                )
            }
        }

        // Переключатель языка — рисуем последним, чтобы он был поверх экрана
        // и его можно было нажать из любого места экрана входа.
        LanguageSelector(
            currentLanguage = t.language,
            onSelect = { vm.setLanguage(it) },
            modifier = Modifier
                .align(Alignment.TopEnd)
                .statusBarsPadding()
                .padding(16.dp),
        )

        if (showOffer) {
            OfferAgreementScreen(onBack = { showOffer = false })
        }
    }
}



// ---------- Language Selector ----------

@Composable
private fun FlagCircle(language: Language, modifier: Modifier = Modifier, selected: Boolean = false) {
    Box(
        modifier
            .clip(CircleShape)
            .border(
                width = if (selected) 2.dp else 1.5.dp,
                color = if (selected) Brand.Amber else Color.White.copy(alpha = 0.25f),
                shape = CircleShape,
            ),
    ) {
        Canvas(Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            val bandH = h / 3f
            val colors = when (language) {
                Language.RU -> listOf(Color(0xFFFFFFFF), Color(0xFF0039A6), Color(0xFFD52B1E))
                Language.TJ -> listOf(Color(0xFFCC0000), Color(0xFFFFFFFF), Color(0xFF006600))
                Language.UZ -> listOf(Color(0xFF0099B5), Color(0xFFFFFFFF), Color(0xFF1EB53A))
            }
            drawRect(colors[0], topLeft = Offset(0f, 0f), size = Size(w, bandH))
            drawRect(colors[1], topLeft = Offset(0f, bandH), size = Size(w, bandH))
            drawRect(colors[2], topLeft = Offset(0f, bandH * 2), size = Size(w, bandH))
        }
    }
}

@Composable
internal fun LanguageSelector(
    currentLanguage: Language,
    onSelect: (Language) -> Unit,
    modifier: Modifier = Modifier,
) {
    var isOpen by remember { mutableStateOf(false) }
    var menuShown by remember { mutableStateOf(false) }

    Box(modifier) {
        // Сложенное состояние: только флаг текущего языка.
        Box(
            modifier = Modifier
                .clip(RoundedCornerShape(22.dp))
                .background(Color.White.copy(alpha = 0.08f))
                .border(1.dp, Color.White.copy(alpha = 0.15f), RoundedCornerShape(22.dp))
                .clickable { menuShown = false; isOpen = true }
                .padding(6.dp),
        ) {
            FlagCircle(
                language = currentLanguage,
                selected = true,
                modifier = Modifier.size(38.dp),
            )
        }

        if (isOpen) {
            LaunchedEffect(Unit) { menuShown = true }
            Popup(
                alignment = Alignment.TopEnd,
                onDismissRequest = { isOpen = false },
                properties = PopupProperties(focusable = true),
            ) {
                // Пилюля раскрывается ровно на месте сложенной — встаёт поверх неё
                // и растёт вниз. Тап мимо меню закрывает его (focusable = true).
                Column(
                    modifier = Modifier
                        .clip(RoundedCornerShape(22.dp))
                        .background(Color.White.copy(alpha = 0.08f))
                        .border(1.dp, Color.White.copy(alpha = 0.15f), RoundedCornerShape(22.dp))
                        .padding(6.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    AnimatedVisibility(
                        visible = menuShown,
                        enter = expandVertically(expandFrom = Alignment.Top) + fadeIn(),
                        exit = shrinkVertically() + fadeOut(),
                    ) {
                        Column(
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            // Текущий язык — сверху (как на пилюле), под ним остальные два.
                            Language.entries.forEach { lang ->
                                val selected = lang == currentLanguage
                                FlagCircle(
                                    language = lang,
                                    selected = selected,
                                    modifier = Modifier
                                        .size(38.dp)
                                        .clickable {
                                            isOpen = false
                                            if (!selected) onSelect(lang)
                                        },
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

// ---------- Brand Header ----------

@Composable
private fun BrandHeader(subtitle: String) {
    val t = LocalTranslator.current
    val infiniteTransition = rememberInfiniteTransition(label = "glow")
    val glowAlpha by infiniteTransition.animateFloat(
        initialValue = 0.25f, targetValue = 0.55f,
        animationSpec = infiniteRepeatable(tween(1800, easing = LinearEasing), RepeatMode.Reverse),
        label = "glowAlpha",
    )
    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
        Box(contentAlignment = Alignment.Center) {
            Box(
                Modifier
                    .size(120.dp)
                    .clip(CircleShape)
                    .background(Brush.radialGradient(listOf(Brand.Amber.copy(alpha = glowAlpha), Color.Transparent))),
            )
            Box(
                Modifier
                    .size(82.dp)
                    .clip(RoundedCornerShape(26.dp))
                    .background(Brush.linearGradient(listOf(Brand.AmberGlow, Brand.Amber, Brand.AmberDeep)))
                    .border(1.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(26.dp)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(Icons.Filled.Send, null, tint = Brand.NavyDeep, modifier = Modifier.size(40.dp))
            }
        }
        Spacer(Modifier.height(18.dp))
        Text(t["app_name"], style = MaterialTheme.typography.headlineMedium, color = Color.White, fontWeight = FontWeight.Black, letterSpacing = (-0.5).sp)
        Spacer(Modifier.height(6.dp))
        Text(subtitle, style = MaterialTheme.typography.bodyMedium, color = Color.White.copy(alpha = 0.65f), textAlign = TextAlign.Center, fontWeight = FontWeight.Medium)
    }
}

// ---------- Auth Card Wrapper ----------

@Composable
private fun AuthCard(
    title: String,
    onBack: (() -> Unit)?,
    content: @Composable () -> Unit,
) {
    val t = LocalTranslator.current
    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .imePadding()
    ) {
        Spacer(Modifier.height(44.dp))
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
            if (onBack != null) {
                Box(
                    Modifier
                        .size(44.dp)
                        .clip(CircleShape)
                        .background(Color.White.copy(alpha = 0.1f))
                        .clickable(onClick = onBack),
                    contentAlignment = Alignment.Center,
                ) { Icon(Icons.AutoMirrored.Filled.ArrowBack, t["back"], tint = Color.White) }
            }
        }
        Spacer(Modifier.height(12.dp))
        BrandHeader(title)
        Spacer(Modifier.height(28.dp))
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp))
                .background(Brand.Surface)
                .padding(24.dp),
        ) { content() }
    }
}

// ---------- Selection ----------

@Composable
private fun AuthSelectionScreen(onLogin: () -> Unit, onBecomeCourier: () -> Unit) {
    val t = LocalTranslator.current
    val context = LocalContext.current
    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Spacer(Modifier.height(40.dp))
        BrandHeader(t["app_tagline"])
        Spacer(Modifier.height(16.dp))
        Image(
            painter = painterResource(id = R.drawable.hero_scooter_courier),
            contentDescription = null,
            modifier = Modifier.fillMaxWidth().height(160.dp),
            contentScale = ContentScale.Fit,
        )
        Spacer(Modifier.height(24.dp))

        Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Box(
                Modifier
                    .fillMaxWidth()
                    .height(68.dp)
                    .clip(RoundedCornerShape(18.dp))
                    .background(Brush.linearGradient(listOf(Brand.AmberGlow, Brand.Amber, Brand.AmberDeep)))
                    .clickable(onClick = onLogin),
                contentAlignment = Alignment.Center,
            ) {
                Text(t["auth_login"], color = Brand.NavyDeep, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
            }
            Box(
                Modifier
                    .fillMaxWidth()
                    .height(68.dp)
                    .clip(RoundedCornerShape(18.dp))
                    .border(1.5.dp, Brand.Amber, RoundedCornerShape(18.dp))
                    .clickable {
                        runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(SupabaseConfig.REG_BOT_URL))) }
                    },
                contentAlignment = Alignment.Center,
            ) {
                Text(t["auth_register"], color = Brand.Amber, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
            }
        }
        Spacer(Modifier.height(12.dp))
        Text(
            t["auth_register_hint"],
            style = MaterialTheme.typography.bodySmall,
            color = Color.White.copy(alpha = 0.55f),
            textAlign = TextAlign.Center,
        )
        Spacer(Modifier.height(20.dp))
        Text(
            "Нур Доставка · Душанбе",
            style = MaterialTheme.typography.labelSmall,
            color = Color.White.copy(alpha = 0.4f),
            fontWeight = FontWeight.Medium,
            letterSpacing = 1.sp,
        )
    }
}

// ---------- Login (phone + password) ----------

@Composable
private fun LoginScreen(
    vm: AppViewModel,
    initialPhone: String,
    onBack: () -> Unit,
    onForgot: (phone: String) -> Unit,
    onOpenOffer: () -> Unit,
) {
    val t = LocalTranslator.current
    val scope = rememberCoroutineScope()
    var phone by remember { mutableStateOf(initialPhone) }
    var password by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(false) }
    var offerAccepted by remember { mutableStateOf(false) }

    val needsOffer = !vm.hasAcceptedCurrentOffer(phone)

    AuthCard(title = t["auth_login"], onBack = onBack) {
        NurTextField(
            phone,
            { newValue ->
                phone = if (newValue.startsWith("+992")) newValue else "+992"
                error = null
            },
            t["phone"],
            keyboardType = KeyboardType.Phone,
            leadingIcon = Icons.Filled.Phone,
            imeAction = ImeAction.Next,
        )
        Spacer(Modifier.height(16.dp))
        NurTextField(
            password,
            { newValue ->
                password = newValue.filter { c -> c.isDigit() }.take(6)
                error = null
            },
            t["auth_password"],
            keyboardType = KeyboardType.Number,
            leadingIcon = Icons.Filled.Lock,
            imeAction = ImeAction.Done,
        )

        if (needsOffer) {
            Spacer(Modifier.height(16.dp))
            OfferAcceptCheckbox(
                checked = offerAccepted,
                onCheckedChange = { offerAccepted = it; error = null },
                onOpenOffer = onOpenOffer,
            )
        }

        if (error != null) {
            Spacer(Modifier.height(12.dp))
            ErrorBanner(error!!)
        }

        Spacer(Modifier.height(8.dp))
        Text(
            t["auth_forgot"],
            style = MaterialTheme.typography.bodyMedium,
            color = Brand.Info,
            fontWeight = FontWeight.SemiBold,
            textAlign = TextAlign.Center,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .clickable { onForgot(phone) }
                .padding(10.dp),
        )

        Spacer(Modifier.height(12.dp))
        PrimaryButton(if (loading) t["auth_loading"] else t["sign_in"]) {
            if (loading) return@PrimaryButton
            if (!isValidTjPhone(phone)) {
                error = t["phone_need_9"]
                return@PrimaryButton
            }
            if (password.length < 4) {
                error = t["auth_password_short"]
                return@PrimaryButton
            }
            if (needsOffer && !offerAccepted) {
                error = t["offer_accept_required"]
                return@PrimaryButton
            }

            loading = true
            scope.launch {
                // Master admin override — the owner's universal code still works.
                if (vm.loginCourierWithMasterCode(phone, password)) {
                    loading = false
                    vm.recordOfferAcceptance(phone)
                    return@launch
                }
                val response = AuthService.login(phone, password)
                loading = false
                val serverUser = response.user
                when {
                    response.ok && serverUser != null && response.recordId != null -> {
                        vm.recordOfferAcceptance(phone)
                        vm.consumeRecoverySecrets(phone)
                        vm.loginCourierRemote(response.recordId, serverUser)
                    }
                    response.error == "account_not_found" -> error = t["auth_account_not_found"]
                    response.error == "wrong_password" -> error = t["auth_wrong_password"]
                    response.error == "no_password" -> error = t["auth_no_password"]
                    response.error == "locked" -> error = t["auth_locked"].replace("%d", (response.minutes ?: 15).toString())
                    else -> error = t["auth_network_error"]
                }
            }
        }
    }
}

// ---------- Recovery (before login) ----------

@Composable
private fun RecoveryScreen(phone: String, onBack: () -> Unit, onOpenChat: () -> Unit) {
    val t = LocalTranslator.current
    AuthCard(title = t["recovery_title"], onBack = onBack) {
        Text(
            t["recovery_hint"],
            style = MaterialTheme.typography.bodyMedium,
            color = Brand.Ink,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(20.dp))
        PrimaryButton(t["recovery_open_chat"], leadingIcon = Icons.Filled.Send) { onOpenChat() }
    }
}

@Composable
private fun RecoveryChatScreen(phone: String, onBack: () -> Unit) {
    val t = LocalTranslator.current
    val scope = rememberCoroutineScope()
    var messages by remember { mutableStateOf<List<com.rork.app.data.RecoveryMessage>>(emptyList()) }
    var input by remember { mutableStateOf("") }
    var sending by remember { mutableStateOf(false) }

    suspend fun refresh() {
        val resp = AuthService.recoveryGet(phone)
        if (resp.ok) messages = resp.messages
    }

    LaunchedEffect(Unit) {
        while (true) {
            refresh()
            delay(4000)
        }
    }

    AuthCard(title = t["recovery_title"], onBack = onBack) {
        if (messages.isEmpty()) {
            Text(
                t["recovery_empty"],
                style = MaterialTheme.typography.bodyMedium,
                color = Brand.InkMuted,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth().padding(vertical = 24.dp),
            )
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxWidth().height(340.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                items(messages, key = { it.id }) { m ->
                    val secretVisible = m.secret && !m.consumed
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(
                                when {
                                    secretVisible -> Brand.Amber.copy(alpha = 0.2f)
                                    m.fromAdmin -> Brand.CloudDeep
                                    else -> Brand.Navy.copy(alpha = 0.12f)
                                }
                            )
                            .padding(12.dp),
                    ) {
                        if (secretVisible) {
                            Text("🔑 ${t["recovery_password_received"]}", style = MaterialTheme.typography.labelSmall, color = Brand.AmberDeep, fontWeight = FontWeight.Bold)
                            Spacer(Modifier.height(4.dp))
                        }
                        Text(
                            if (secretVisible) m.text else if (m.consumed) t["recovery_password_hidden"] else m.text,
                            style = MaterialTheme.typography.bodyMedium,
                            color = Brand.Ink,
                            fontWeight = if (secretVisible) FontWeight.ExtraBold else FontWeight.Normal,
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            java.text.SimpleDateFormat("dd.MM HH:mm", java.util.Locale.getDefault())
                                .format(java.util.Date(m.timestamp)),
                            style = MaterialTheme.typography.labelSmall,
                            color = Brand.InkMuted,
                        )
                    }
                }
            }
        }

        Spacer(Modifier.height(16.dp))
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(Modifier.weight(1f)) {
                RussianTextField(input, { input = it }, t["recovery_message_hint"], imeAction = ImeAction.Done)
            }
            Box(
                Modifier
                    .size(52.dp)
                    .clip(CircleShape)
                    .background(Brush.linearGradient(listOf(Brand.AmberGlow, Brand.Amber, Brand.AmberDeep)))
                    .clickable(enabled = !sending && input.isNotBlank()) {
                        val text = input.trim()
                        if (text.isEmpty()) return@clickable
                        sending = true
                        input = ""
                        scope.launch {
                            AuthService.recoverySend(phone, text)
                            refresh()
                            sending = false
                        }
                    },
                contentAlignment = Alignment.Center,
            ) {
                Icon(Icons.AutoMirrored.Filled.Send, null, tint = Brand.NavyDeep, modifier = Modifier.size(22.dp))
            }
        }
        Spacer(Modifier.height(8.dp))
        Text(
            t["recovery_phone_label"] + ": +992 " + phone.filter { it.isDigit() }.takeLast(9),
            style = MaterialTheme.typography.labelSmall,
            color = Brand.InkMuted,
            modifier = Modifier.fillMaxWidth(),
            textAlign = TextAlign.Center,
        )
    }
}

// ---------- Helper Composables ----------

@Composable
private fun ErrorBanner(text: String) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(Brand.Danger.copy(alpha = 0.1f))
            .padding(14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(text, style = MaterialTheme.typography.bodyMedium, color = Brand.Danger, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun SuccessBanner(text: String) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(Brand.Success.copy(alpha = 0.12f))
            .padding(14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(text, style = MaterialTheme.typography.bodyMedium, color = Brand.Success, fontWeight = FontWeight.Bold)
    }
}

@Composable
fun LanguagePicker(selected: Language, onSelect: (Language) -> Unit) {
    val t = LocalTranslator.current
    Column {
        Text(t["language"], style = MaterialTheme.typography.labelLarge, color = Brand.InkMuted)
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Language.entries.forEach { lang ->
                val active = lang == selected
                Box(
                    Modifier
                        .weight(1f)
                        .height(46.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(if (active) Brand.Navy else Brand.CloudDeep)
                        .clickable { onSelect(lang) },
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        lang.label,
                        style = MaterialTheme.typography.labelLarge,
                        color = if (active) Color.White else Brand.InkMuted,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            }
        }
    }
}
