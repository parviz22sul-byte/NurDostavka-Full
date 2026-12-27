package com.rork.app.ui.screens

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Camera
import androidx.compose.material.icons.filled.Chat
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.DeliveryDining
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Place
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.runtime.State
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.rork.app.data.AppViewModel
import com.rork.app.data.PhotoUpload
import com.rork.app.i18n.LocalTranslator
import com.rork.app.ui.containsPhoneNumber
import com.rork.app.model.DUSHANBE_LAT
import com.rork.app.model.DUSHANBE_LNG
import com.rork.app.model.DUSHANBE_PLACES
import com.rork.app.model.Language
import com.rork.app.model.Order
import com.rork.app.model.OrderStatus
import com.rork.app.model.Role
import com.rork.app.model.Pricing
import com.rork.app.model.Tariff
import com.rork.app.model.TransportType
import com.rork.app.model.User
import com.rork.app.model.haversineKm
import com.rork.app.model.estimateEtaMinutes
import kotlinx.coroutines.launch
import com.rork.app.ui.MapComingSoonBox
import com.rork.app.ui.color
import com.rork.app.ui.ensurePhonePrefix
import com.rork.app.ui.isValidTjPhone
import com.rork.app.ui.normalizePhoneInput
import com.rork.app.ui.components.AmberGradient
import com.rork.app.ui.components.BlueGradientV
import com.rork.app.ui.components.GoldGradient
import com.rork.app.ui.components.NavyGradient
import com.rork.app.ui.components.NurCard
import com.rork.app.ui.components.NurTextField
import com.rork.app.ui.components.PrimaryButton
import com.rork.app.ui.components.RussianTextField
import com.rork.app.ui.components.SectionTitle
import com.rork.app.ui.components.StatusChip
import com.rork.app.ui.formatDate
import com.rork.app.ui.labelKey
import com.rork.app.R
import com.rork.app.ui.theme.Brand

@Composable
fun SenderHome(vm: AppViewModel, user: User, onCreate: () -> Unit, onOpenLink: (String) -> Unit, onOpenOrder: (Order) -> Unit = {}, onOpenChat: (Order) -> Unit = {}, onCreateMultiOrder: () -> Unit = {}) {
    val t = LocalTranslator.current
    val orders by vm.orders.collectAsStateSafe()
    val lang by vm.language.collectAsStateSafe()
    val activeOrder = orders.firstOrNull {
        it.senderId == user.id &&
            it.status !in listOf(OrderStatus.COMPLETED, OrderStatus.CANCELLED) &&
            !it.deleted
    }
    val otherActive = orders.filter {
        it.senderId == user.id && it.id != activeOrder?.id &&
            it.status !in listOf(OrderStatus.COMPLETED, OrderStatus.CANCELLED) &&
            !it.deleted
    }
    val firstName = user.name.trim().split(" ").firstOrNull().orEmpty().ifEmpty { user.name }
    val hour = java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY)
    val greetKey = when {
        hour < 5 -> "greet_night"
        hour < 12 -> "greet_morning"
        hour < 18 -> "greet_day"
        else -> "greet_evening"
    }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        // Тёмно-синий хедер с градиентом — как на сайте: логотип, приветствие, золотая карточка и мульти-заказ.
        Box(
            Modifier
                .fillMaxWidth()
                .background(Brush.verticalGradient(listOf(Brand.NavyDeep, Brand.Navy, Brand.NavySoft)))
                .clip(RoundedCornerShape(bottomStart = 28.dp, bottomEnd = 28.dp)),
        ) {
            // декоративное золотое кольцо — как на сайте
            Box(
                Modifier
                    .align(Alignment.TopEnd)
                    .offset(x = 46.dp, y = (-28).dp)
                    .size(150.dp)
                    .clip(CircleShape)
                    .border(1.dp, Brand.Blue.copy(alpha = 0.22f), CircleShape),
            )
            Column {
                Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        Modifier.size(38.dp).clip(RoundedCornerShape(12.dp)).background(Brand.Blue),
                        contentAlignment = Alignment.Center,
                    ) { Icon(Icons.Filled.Inventory2, null, tint = Brand.NavyDeep, modifier = Modifier.size(20.dp)) }
                    Spacer(Modifier.width(10.dp))
                    Text(
                        t["app_name"],
                        style = MaterialTheme.typography.titleSmall,
                        color = Color.White,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.weight(1f),
                    )
                    LanguageSelector(currentLanguage = lang, onSelect = { vm.setLanguage(it) })
                }
                Text(
                    "${t[greetKey]},",
                    style = MaterialTheme.typography.bodyMedium,
                    color = Color.White.copy(alpha = 0.6f),
                    modifier = Modifier.padding(horizontal = 20.dp).padding(top = 14.dp),
                )
                Text(
                    "$firstName 👋",
                    style = MaterialTheme.typography.headlineMedium,
                    color = Color.White,
                    modifier = Modifier.padding(horizontal = 20.dp).padding(top = 2.dp),
                )

                Spacer(Modifier.height(20.dp))

                // Hero create-order card — gold, with the 3D scooter courier on the right.
                Box(
                    Modifier
                        .padding(horizontal = 20.dp)
                        .fillMaxWidth()
                        .heightIn(min = 185.dp)
                        .clip(RoundedCornerShape(28.dp))
                        .background(GoldGradient)
                        .clickable(onClick = onCreate)
                        .padding(horizontal = 18.dp, vertical = 18.dp),
                ) {
                    Row(
                        Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(
                            Modifier.weight(0.52f),
                            verticalArrangement = Arrangement.SpaceBetween,
                        ) {
                            if (lang == Language.RU) {
                                Column {
                                    Text(
                                        t["hero_deliver"],
                                        style = MaterialTheme.typography.titleLarge,
                                        color = Color.White,
                                        fontWeight = FontWeight.Bold,
                                        lineHeight = 26.sp,
                                    )
                                    Text(
                                        t["hero_anything"],
                                        style = MaterialTheme.typography.titleLarge,
                                        color = Color.White,
                                        fontWeight = FontWeight.Bold,
                                        lineHeight = 26.sp,
                                    )
                                    Text(
                                        t["hero_anywhere"],
                                        style = MaterialTheme.typography.titleLarge,
                                        color = Color.White,
                                        fontWeight = FontWeight.Bold,
                                        lineHeight = 26.sp,
                                    )
                                }
                            } else {
                                Text(
                                    t["quick_delivery_city"],
                                    style = MaterialTheme.typography.titleLarge,
                                    color = Color.White,
                                    fontWeight = FontWeight.Bold,
                                    lineHeight = 28.sp,
                                )
                            }
                            Spacer(Modifier.height(20.dp))
                            Row(
                                Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(Brand.NavyDeep)
                                    .padding(horizontal = 16.dp, vertical = 14.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.Center,
                            ) {
                                Icon(Icons.Filled.Add, null, tint = Brand.BlueGlow, modifier = Modifier.size(20.dp))
                                Spacer(Modifier.width(8.dp))
                                Text(t["create_order"], style = MaterialTheme.typography.titleMedium, color = Color.White, fontWeight = FontWeight.Bold)
                            }
                        }
                        Box(
                            Modifier.weight(0.48f).fillMaxHeight(),
                            contentAlignment = Alignment.BottomCenter,
                        ) {
                            Image(
                                painter = painterResource(id = R.drawable.hero_scooter_courier),
                                contentDescription = null,
                                modifier = Modifier
                                    .height(160.dp)
                                    .width(175.dp)
                                    .offset(y = 18.dp),
                                contentScale = ContentScale.Fit,
                            )
                        }
                    }
                }

                Spacer(Modifier.height(14.dp))

                // Multi-order card — translucent, inside the navy header like on the web.
                Box(
                    Modifier
                        .padding(horizontal = 20.dp)
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(28.dp))
                        .background(Color.White.copy(alpha = 0.07f))
                        .border(1.dp, Color.White.copy(alpha = 0.15f), RoundedCornerShape(28.dp))
                        .clickable(onClick = onCreateMultiOrder)
                        .padding(horizontal = 18.dp, vertical = 16.dp),
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            Modifier.size(44.dp).clip(RoundedCornerShape(14.dp))
                                .background(Color.White.copy(alpha = 0.1f)),
                            contentAlignment = Alignment.Center,
                        ) { Icon(Icons.Filled.Inventory2, null, tint = Brand.Amber, modifier = Modifier.size(22.dp)) }
                        Spacer(Modifier.width(14.dp))
                        Column(Modifier.weight(1f)) {
                            Text(t["multi_order_hint_title"], style = MaterialTheme.typography.titleSmall, color = Color.White, fontWeight = FontWeight.Bold)
                            Spacer(Modifier.height(4.dp))
                            Text(t["multi_order_hint_desc"], style = MaterialTheme.typography.bodySmall, color = Color.White.copy(alpha = 0.6f))
                        }
                        Spacer(Modifier.width(10.dp))
                        Icon(Icons.AutoMirrored.Filled.ArrowForward, null, tint = Color.White.copy(alpha = 0.9f), modifier = Modifier.size(20.dp))
                    }
                }
                Spacer(Modifier.height(24.dp))
            }
        }

        // Светлая часть страницы — активные заказы и соцсети.
        Column(Modifier.padding(20.dp)) {
            // Active order tracking card (shown when courier has taken or is about to take the order)
            if (activeOrder != null) {
                ActiveOrderCard(activeOrder, vm, onClick = { onOpenOrder(activeOrder) }, onChat = { onOpenChat(activeOrder) })
            }

            Spacer(Modifier.height(22.dp))
            SectionTitle(t["active_orders"])
            Spacer(Modifier.height(12.dp))
            if (activeOrder == null && otherActive.isEmpty()) {
                HomeEmpty()
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    otherActive.forEach { order -> OrderCard(order, onClick = { onOpenOrder(order) }) }
                }
            }

            Spacer(Modifier.height(24.dp))
            // Social links — only show buttons for links that admin has set
            val (igUrl, tgUrl, waUrl) = vm.socialLinksFor(Role.SENDER)
            if (igUrl.isNotBlank() || tgUrl.isNotBlank() || waUrl.isNotBlank()) {
                SectionTitle(t["our_socials"])
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (igUrl.isNotBlank()) {
                        SocialCard(SocialBrand.Instagram, t["social_ig_sub"], Modifier.weight(1f)) { onOpenLink(igUrl) }
                    }
                    if (tgUrl.isNotBlank()) {
                        SocialCard(SocialBrand.Telegram, t["social_tg_sub"], Modifier.weight(1f)) { onOpenLink(tgUrl) }
                    }
                    if (waUrl.isNotBlank()) {
                        SocialCard(SocialBrand.WhatsApp, t["social_wa_sub"], Modifier.weight(1f)) { onOpenLink(waUrl) }
                    }
                }
            }
            Spacer(Modifier.height(24.dp))
        }
    }
}

/** Пустое состояние активных заказов — белая карточка, как на сайте. */
@Composable
private fun HomeEmpty() {
    val t = LocalTranslator.current
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(24.dp))
            .background(Brand.Surface)
            .border(1.dp, Brand.Line, RoundedCornerShape(24.dp))
            .padding(horizontal = 24.dp, vertical = 40.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(Modifier.size(64.dp).clip(RoundedCornerShape(20.dp)).background(Brand.BlueSoft), contentAlignment = Alignment.Center) {
            Icon(Icons.Filled.Inventory2, null, tint = Brand.AmberDeep, modifier = Modifier.size(30.dp))
        }
        Spacer(Modifier.height(14.dp))
        Text(t["no_active_orders"], style = MaterialTheme.typography.titleMedium, color = Brand.Ink, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
        Spacer(Modifier.height(6.dp))
        Text(
            t["no_active_orders_sub"],
            style = MaterialTheme.typography.bodyMedium,
            color = Brand.InkMuted,
            textAlign = TextAlign.Center,
        )
    }
}

@Composable
private fun ActiveOrderCard(order: Order, vm: AppViewModel, onClick: () -> Unit, onChat: () -> Unit) {
    val t = LocalTranslator.current
    val hasCourier = order.courierId != null
    val users by vm.users.collectAsStateSafe()
    val courier = users.firstOrNull { it.id == order.courierId }
    val typeLabel = when (courier?.transportType) {
        com.rork.app.model.TransportType.WALK -> t["courier_walk"]
        com.rork.app.model.TransportType.MOTO -> t["courier_moto"]
        com.rork.app.model.TransportType.AUTO -> t["courier_auto"]
        null -> ""
    }
    val statusLabel = when (order.status) {
        OrderStatus.SEARCHING -> t["status_searching"]
        OrderStatus.FOUND, OrderStatus.GOING -> t["status_heading_to_pickup"]
        OrderStatus.PICKED_UP -> t["status_package_with_courier"]
        OrderStatus.IN_TRANSIT -> t["status_delivering"]
        OrderStatus.COMPLETED -> t["status_completed"]
        else -> t["status_searching"]
    }
    val transition = rememberInfiniteTransition(label = "pulse")
    val pulse by transition.animateFloat(
        initialValue = 0f, targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(1600, easing = LinearEasing), RepeatMode.Restart), label = "p",
    )

    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(28.dp))
            .background(Brand.Surface)
            .border(1.dp, Brand.Line, RoundedCornerShape(28.dp))
            .clickable(onClick = onClick)
            .padding(20.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.width(3.dp).height(16.dp).clip(RoundedCornerShape(2.dp)).background(Brand.Amber))
                Spacer(Modifier.width(8.dp))
                Text(t["active_order"], style = MaterialTheme.typography.titleSmall, color = Brand.Ink, fontWeight = FontWeight.Bold)
            }
            Text(order.number, style = MaterialTheme.typography.labelMedium, color = Brand.InkMuted, fontWeight = FontWeight.SemiBold)
        }
        Spacer(Modifier.height(14.dp))

        // Карта временно отключена — заглушка «скоро»
        Box(
            Modifier
                .fillMaxWidth()
                .height(160.dp)
                .clip(RoundedCornerShape(20.dp)),
        ) {
            MapComingSoonBox(modifier = Modifier.fillMaxSize(), showHint = false)
            // overlay label (non-interactive, above webview)
            Row(
                Modifier.align(Alignment.TopStart).padding(12.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(Brand.NavyDeep.copy(alpha = 0.7f))
                    .padding(horizontal = 10.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(Icons.Filled.DeliveryDining, null, tint = if (hasCourier) Brand.Amber else Color.White.copy(alpha = 0.6f), modifier = Modifier.size(14.dp))
                Spacer(Modifier.width(6.dp))
                Text(
                    if (hasCourier) t["live_tracking"] else t["status_searching"],
                    style = MaterialTheme.typography.labelSmall, color = Color.White, fontWeight = FontWeight.Medium,
                )
            }
            // live pulsing dot when courier is moving
            if (hasCourier && order.status != OrderStatus.COMPLETED) {
                Box(
                    Modifier.align(Alignment.BottomEnd).padding(12.dp)
                        .size((10f + pulse * 6f).dp)
                        .clip(CircleShape)
                        .background(Brand.Amber.copy(alpha = 0.9f - pulse * 0.6f)),
                )
            }
        }
        Spacer(Modifier.height(14.dp))

        // Courier info row + live ETA/distance panel
        if (hasCourier) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Box(
                    Modifier.size(40.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Brand.Amber, Brand.AmberDeep))),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        (order.courierName?.firstOrNull() ?: '?').toString().uppercase(),
                        color = Brand.NavyDeep, fontWeight = FontWeight.Black, style = MaterialTheme.typography.titleMedium,
                    )
                }
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(t["your_courier"], style = MaterialTheme.typography.labelSmall, color = Brand.InkMuted)
                    Text(
                        order.courierName ?: "",
                        style = MaterialTheme.typography.titleMedium, color = Brand.Ink, fontWeight = FontWeight.Bold,
                        maxLines = 1,
                    )
                    if (typeLabel.isNotBlank()) {
                        Text(typeLabel, style = MaterialTheme.typography.labelSmall, color = Brand.InkMuted)
                    }
                }
                Box(
                    Modifier.size(40.dp).clip(CircleShape).background(Brand.BlueSoft).clickable(onClick = onChat),
                    contentAlignment = Alignment.Center,
                ) { Icon(Icons.Filled.Chat, t["chat"], tint = Brand.BlueDeep, modifier = Modifier.size(20.dp)) }
            }
            Spacer(Modifier.height(10.dp))
            // Current delivery status row
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(10.dp).clip(CircleShape).background(Brand.Amber))
                Spacer(Modifier.width(10.dp))
                Text(statusLabel, style = MaterialTheme.typography.bodyMedium, color = Brand.Ink, fontWeight = FontWeight.SemiBold)
            }
            Spacer(Modifier.height(14.dp))
            LiveTrackingPanel(order)
        } else {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(10.dp).clip(CircleShape).background(Brand.Amber.copy(alpha = 0.4f + pulse * 0.4f)))
                Spacer(Modifier.width(8.dp))
                Text(t["courier_en_route"], style = MaterialTheme.typography.bodyMedium, color = Brand.InkMuted, fontWeight = FontWeight.Medium)
            }
        }
    }
}

/**
 * Live tracking panel — shows ETA + remaining distance + current status label.
 * Distance is computed from courier's live position to the relevant target
 * (pickup while heading there, dropoff after pickup).
 */
@Composable
private fun LiveTrackingPanel(order: Order) {
    val t = LocalTranslator.current
    val headingToDropoff = order.status == OrderStatus.PICKED_UP ||
        order.status == OrderStatus.IN_TRANSIT ||
        order.status == OrderStatus.DELIVERED
    val targetLat = if (headingToDropoff) order.toLat else order.fromLat
    val targetLng = if (headingToDropoff) order.toLng else order.fromLng
    val distanceKm = haversineKm(order.courierLat, order.courierLng, targetLat, targetLng)
    val etaMin = estimateEtaMinutes(distanceKm, order.tariff)

    val statusText = when (order.status) {
        OrderStatus.FOUND, OrderStatus.GOING -> t["heading_to_pickup"]
        OrderStatus.PICKED_UP, OrderStatus.IN_TRANSIT -> t["heading_to_dropoff"]
        OrderStatus.DELIVERED, OrderStatus.COMPLETED -> t["arrived"]
        else -> t["courier_en_route"]
    }

    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(Color.White.copy(alpha = 0.07f))
            .padding(14.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Column(horizontalAlignment = Alignment.Start) {
            Text(t["distance_left"], style = MaterialTheme.typography.labelSmall, color = Color.White.copy(alpha = 0.55f))
            Spacer(Modifier.height(4.dp))
            Text(
                if (distanceKm >= 1) String.format("%.1f %s", distanceKm, t["km"]) else "${(distanceKm * 1000).toInt()} ${t["m"]}",
                style = MaterialTheme.typography.titleLarge, color = Color.White, fontWeight = FontWeight.Bold,
            )
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(t["eta"], style = MaterialTheme.typography.labelSmall, color = Color.White.copy(alpha = 0.55f))
            Spacer(Modifier.height(4.dp))
            Text(
                "$etaMin ${t["min"]}",
                style = MaterialTheme.typography.titleLarge, color = Brand.Amber, fontWeight = FontWeight.Bold,
            )
        }
        Column(horizontalAlignment = Alignment.End) {
            Text(t["status"], style = MaterialTheme.typography.labelSmall, color = Color.White.copy(alpha = 0.55f))
            Spacer(Modifier.height(4.dp))
            Text(
                statusText,
                style = MaterialTheme.typography.bodyMedium, color = Color.White, fontWeight = FontWeight.SemiBold,
                textAlign = TextAlign.End,
            )
        }
    }
}

internal enum class SocialBrand { Instagram, Telegram, WhatsApp }

/** Иконка в стиле Instagram: скруглённый квадрат-рамка, объектив-круг и точка вспышки сверху справа. */
@Composable
internal fun InstagramGlyph(modifier: Modifier = Modifier) {
    Box(modifier.size(22.dp)) {
        Box(
            Modifier.fillMaxSize().border(1.8.dp, Color.White, RoundedCornerShape(7.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Box(Modifier.size(10.dp).border(1.8.dp, Color.White, CircleShape))
        }
        Box(
            Modifier.align(Alignment.TopEnd).padding(2.dp).size(3.dp).clip(CircleShape).background(Color.White),
        )
    }
}

/** Карточка соцсети: фирменная иконка сверху, название приложения и подпись снизу — три карточки в одном ряду. */
@Composable
private fun SocialCard(brand: SocialBrand, subtitle: String, modifier: Modifier = Modifier, onClick: () -> Unit) {
    val t = LocalTranslator.current
    Column(
        modifier
            .clip(RoundedCornerShape(20.dp))
            .background(Brand.Surface)
            .border(1.dp, Brand.Line, RoundedCornerShape(20.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 8.dp, vertical = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        when (brand) {
            SocialBrand.Instagram -> Box(
                Modifier.size(44.dp).clip(RoundedCornerShape(12.dp))
                    .background(Brush.linearGradient(listOf(Color(0xFFFEDA75), Color(0xFFD62976), Color(0xFF962FBF)))),
                contentAlignment = Alignment.Center,
            ) { InstagramGlyph() }
            SocialBrand.Telegram -> Box(
                Modifier.size(44.dp).clip(CircleShape).background(Color(0xFF229ED9)),
                contentAlignment = Alignment.Center,
            ) { Icon(Icons.Filled.Send, null, tint = Color.White, modifier = Modifier.size(22.dp)) }
            SocialBrand.WhatsApp -> Box(
                Modifier.size(44.dp).clip(CircleShape).background(Color(0xFF25D366)),
                contentAlignment = Alignment.Center,
            ) { Icon(Icons.Filled.Phone, null, tint = Color.White, modifier = Modifier.size(22.dp)) }
        }
        Spacer(Modifier.height(8.dp))
        Text(
            t["app_name"],
            style = MaterialTheme.typography.titleSmall,
            color = Brand.Ink,
            fontWeight = FontWeight.Bold,
            maxLines = 1,
        )
        Text(
            subtitle,
            style = MaterialTheme.typography.bodySmall,
            color = Color(0xFF64748B),
            fontWeight = FontWeight.Medium,
            maxLines = 1,
        )
    }
}

/** Finds the first popular place whose name matches [query] exactly (case-insensitive). */
internal fun resolvePlaceCoordinates(query: String): Pair<Double, Double>? {
    val trimmed = query.trim()
    if (trimmed.isBlank()) return null
    return DUSHANBE_PLACES.firstOrNull { (name, _) ->
        name.equals(trimmed, ignoreCase = true)
    }?.second
}

@Composable
fun CreateOrderScreen(vm: AppViewModel, onDone: () -> Unit) {
    val t = LocalTranslator.current
    val context = LocalContext.current
    val focusManager = LocalFocusManager.current
    val keyboardController = LocalSoftwareKeyboardController.current
    val tapInteractionSource = remember { MutableInteractionSource() }
    val scope = rememberCoroutineScope()
    val currentUser by vm.currentUser.collectAsStateSafe()
    val settings by vm.orderSettings.collectAsStateSafe()

    // Маршрут
    var from by remember { mutableStateOf("") }
    var to by remember { mutableStateOf("") }
    var fromLat by remember { mutableStateOf(DUSHANBE_LAT) }
    var fromLng by remember { mutableStateOf(DUSHANBE_LNG) }
    var toLat by remember { mutableStateOf(DUSHANBE_LAT) }
    var toLng by remember { mutableStateOf(DUSHANBE_LNG) }
    // Посылка
    var desc by remember { mutableStateOf("") }
    var weight by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }
    var photoPreview by remember { mutableStateOf<android.graphics.Bitmap?>(null) }
    var photoUrl by remember { mutableStateOf<String?>(null) }
    var photoUploading by remember { mutableStateOf(false) }
    var photoError by remember { mutableStateOf(false) }
    // Контакты
    var senderPhone by remember { mutableStateOf(ensurePhonePrefix(currentUser?.workPhone)) }
    var recipientName by remember { mutableStateOf("") }
    var recipientPhone by remember { mutableStateOf("+992") }
    var selectedTariff by remember { mutableStateOf(Tariff.WALK) }
    var error by remember { mutableStateOf<String?>(null) }
    var noteError by remember { mutableStateOf<String?>(null) }
    var pendingCaptureUri by remember { mutableStateOf<android.net.Uri?>(null) }

    fun syncCoords(address: String, isPickup: Boolean) {
        resolvePlaceCoordinates(address)?.let { (lat, lng) ->
            if (isPickup) { fromLat = lat; fromLng = lng } else { toLat = lat; toLng = lng }
        }
    }

    // Настоящее фото с камеры: снимок сжимается и уходит в облако — тот же путь, что на сайте.
    val takePicture = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        val uri = pendingCaptureUri
        if (ok && uri != null) {
            photoUploading = true
            photoError = false
            scope.launch {
                val (preview, url) = processAndUploadPhoto(context, uri)
                photoUploading = false
                if (url != null) {
                    photoPreview = preview
                    photoUrl = url
                } else {
                    photoError = true
                }
            }
        }
    }

    fun takePhoto() {
        runCatching {
            val dir = java.io.File(context.cacheDir, "order_photos").apply { mkdirs() }
            val file = java.io.File(dir, "parcel_${System.currentTimeMillis()}.jpg")
            val uri = androidx.core.content.FileProvider.getUriForFile(context, context.packageName + ".fileprovider", file)
            pendingCaptureUri = uri
            takePicture.launch(uri)
        }
    }

    val valid = from.trim().length > 2 &&
        to.trim().length > 2 &&
        desc.trim().length > 1 &&
        isValidTjPhone(senderPhone) &&
        isValidTjPhone(recipientPhone)

    Box(
        Modifier
            .fillMaxSize()
            .clickable(
                interactionSource = tapInteractionSource,
                indication = null,
                onClick = {
                    focusManager.clearFocus()
                    keyboardController?.hide()
                },
            ),
    ) {
        Column(
            Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
        ) {
        SectionTitle(t["route"])
        Spacer(Modifier.height(12.dp))
        FieldLabel(t["pickup_point"])
        RussianTextField(from, {
            from = it; error = null
            syncCoords(it, true)
        }, t["from_hint"], imeAction = ImeAction.Next)
        Spacer(Modifier.height(10.dp))
        PlaceChips { place -> from = place; error = null; syncCoords(place, true) }
        Spacer(Modifier.height(12.dp))
        FieldLabel(t["delivery_point"])
        RussianTextField(to, {
            to = it; error = null
            syncCoords(it, false)
        }, t["to_hint"], imeAction = ImeAction.Next)

        Spacer(Modifier.height(24.dp))
        SectionTitle(t["parcel_details"])
        Spacer(Modifier.height(12.dp))
        FieldLabel(t["what_carry"])
        RussianTextField(desc, { desc = it; error = null }, t["what_carry_hint"], imeAction = ImeAction.Next)
        Spacer(Modifier.height(12.dp))
        Row {
            Box(Modifier.weight(1f)) {
                NurTextField(weight, { weight = it.filter { c -> c.isDigit() || c == '.' }.take(6) }, t["weight_kg_optional"], keyboardType = KeyboardType.Number, imeAction = ImeAction.Next)
            }
            Spacer(Modifier.width(12.dp))
            // Фото посылки — настоящее, с камеры (как на сайте)
            Column {
                FieldLabel(t["photo"])
                if (photoPreview != null) {
                    Box {
                        Image(
                            bitmap = photoPreview!!.asImageBitmap(),
                            contentDescription = t["photo"],
                            modifier = Modifier.size(52.dp).clip(RoundedCornerShape(16.dp)),
                            contentScale = ContentScale.Crop,
                        )
                        Box(
                            Modifier.align(Alignment.TopEnd).padding(2.dp)
                                .size(18.dp).clip(CircleShape)
                                .background(Color.Black.copy(alpha = 0.6f))
                                .clickable { photoPreview = null; photoUrl = null; photoError = false },
                            contentAlignment = Alignment.Center,
                        ) { Text("×", color = Color.White, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold) }
                    }
                } else {
                    Box(
                        Modifier
                            .size(52.dp)
                            .clip(RoundedCornerShape(16.dp))
                            .background(Brand.Surface)
                            .border(1.dp, Brand.Line, RoundedCornerShape(16.dp))
                            .clickable(enabled = !photoUploading) { takePhoto() },
                        contentAlignment = Alignment.Center,
                    ) {
                        if (photoUploading) {
                            CircularProgressIndicator(color = Brand.BlueDeep, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                        } else {
                            Icon(Icons.Filled.Camera, t["add_photo_camera"], tint = Brand.InkMuted, modifier = Modifier.size(20.dp))
                        }
                    }
                }
                if (photoError) {
                    Spacer(Modifier.height(4.dp))
                    Text(t["photo_failed"], style = MaterialTheme.typography.labelSmall, color = Brand.Danger)
                }
            }
        }

        Spacer(Modifier.height(24.dp))
        SectionTitle(t["contacts_section"])
        Spacer(Modifier.height(12.dp))
        FieldLabel(t["your_phone_courier"])
        NurTextField(senderPhone, { newValue -> senderPhone = normalizePhoneInput(newValue); error = null }, t["phone"], keyboardType = KeyboardType.Phone, imeAction = ImeAction.Next)
        Spacer(Modifier.height(12.dp))
        FieldLabel(t["recipient_name_opt"])
        RussianTextField(recipientName, { recipientName = it }, t["recipient_name_hint"], imeAction = ImeAction.Next)
        Spacer(Modifier.height(12.dp))
        FieldLabel(t["recipient_phone"])
        NurTextField(recipientPhone, { newValue -> recipientPhone = normalizePhoneInput(newValue); error = null }, t["phone"], keyboardType = KeyboardType.Phone, imeAction = ImeAction.Next)
        Spacer(Modifier.height(12.dp))
        FieldLabel(t["comment_courier_opt"])
        RussianTextField(note, { note = it; noteError = null }, t["comment_hint"], singleLine = false, imeAction = ImeAction.Done)
        if (noteError != null) {
            Spacer(Modifier.height(6.dp))
            Text(noteError!!, color = Brand.Danger, style = MaterialTheme.typography.bodySmall)
        }

        Spacer(Modifier.height(24.dp))
        // Выбор тарифа: цены задаёт админ в панели; отправитель видит их здесь.
        SectionTitle(t["choose_tariff"])
        Spacer(Modifier.height(12.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            TariffCard(
                t["tariff_walk"], Pricing.priceOf(Tariff.WALK), TransportType.WALK.emoji,
                selected = selectedTariff == Tariff.WALK,
                modifier = Modifier.weight(1f),
                disabled = !Pricing.isEnabled(Tariff.WALK),
            ) { selectedTariff = Tariff.WALK; error = null }
            TariffCard(
                t["tariff_moto"], Pricing.priceOf(Tariff.MOTO), TransportType.MOTO.emoji,
                selected = selectedTariff == Tariff.MOTO,
                modifier = Modifier.weight(1f),
                disabled = !Pricing.isEnabled(Tariff.MOTO),
            ) { selectedTariff = Tariff.MOTO; error = null }
            TariffCard(
                t["tariff_auto"], Pricing.priceOf(Tariff.AUTO), TransportType.AUTO.emoji,
                selected = selectedTariff == Tariff.AUTO,
                modifier = Modifier.weight(1f),
                disabled = !Pricing.isEnabled(Tariff.AUTO),
            ) { selectedTariff = Tariff.AUTO; error = null }
        }
        Spacer(Modifier.height(10.dp))
        Text(t["cash_note"], style = MaterialTheme.typography.bodySmall, color = Brand.InkMuted)
        if (error != null) {
            Spacer(Modifier.height(12.dp))
            Text(error!!, color = Brand.Danger, style = MaterialTheme.typography.bodyMedium)
        }
        Spacer(Modifier.height(24.dp))
        PrimaryButton(
            "${t["order_pay"]} ${Pricing.priceOf(selectedTariff)} ${t["somoni"]}",
            enabled = valid && !photoUploading,
        ) {
            if (containsPhoneNumber(note)) {
                noteError = t["no_phone_in_text"]
                return@PrimaryButton
            }
            vm.createOrder(
                from, to, desc, weight, note, photoUrl,
                senderPhone, recipientPhone,
                fromLat, fromLng, toLat, toLng,
                selectedTariff,
                recipientName = recipientName.trim(),
            )
            onDone()
        }
        Spacer(Modifier.height(24.dp))
        }
    }
}

/** Подпись поля ввода — как на сайте. */
@Composable
private fun FieldLabel(text: String) {
    Text(
        text,
        style = MaterialTheme.typography.labelMedium,
        fontWeight = FontWeight.SemiBold,
        color = Brand.InkMuted,
        modifier = Modifier.padding(bottom = 6.dp),
    )
}

/** Быстрый выбор популярного места — чипы, как на сайте. */
@Composable
private fun PlaceChips(onPick: (String) -> Unit) {
    val places = listOf(
        "Центр города (площадь Дусти)",
        "ТЦ Корвон",
        "ТЦ Садбарг",
        "ТЦ Пойтахт",
        "Ж/Д Вокзал",
        "Аэропорт",
    )
    Row(
        Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        places.forEach { place ->
            Box(
                Modifier
                    .clip(RoundedCornerShape(50))
                    .background(Brand.Surface)
                    .border(1.dp, Brand.Line, RoundedCornerShape(50))
                    .clickable { onPick(place) }
                    .padding(horizontal = 14.dp, vertical = 8.dp),
            ) {
                Text(place, style = MaterialTheme.typography.labelMedium, color = Brand.Ink, fontWeight = FontWeight.Medium, maxLines = 1)
            }
        }
    }
}

/** Декодирует снимок, сжимает до 1280px JPEG и загружает в облако (тот же путь, что на сайте). */
private suspend fun processAndUploadPhoto(context: android.content.Context, uri: android.net.Uri): Pair<android.graphics.Bitmap?, String?> =
    kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
        val raw = runCatching {
            context.contentResolver.openInputStream(uri)?.use { android.graphics.BitmapFactory.decodeStream(it) }
        }.getOrNull() ?: return@withContext null to null
        val maxSide = 1280f
        val scale = minOf(1f, maxSide / maxOf(raw.width, raw.height))
        val scaled = if (scale < 1f) {
            android.graphics.Bitmap.createScaledBitmap(raw, (raw.width * scale).toInt(), (raw.height * scale).toInt(), true)
        } else raw
        val bytes = java.io.ByteArrayOutputStream().use { out ->
            scaled.compress(android.graphics.Bitmap.CompressFormat.JPEG, 82, out)
            out.toByteArray()
        }
        val dataUrl = "data:image/jpeg;base64," + android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP)
        val url = com.rork.app.data.PhotoUpload.upload(dataUrl)
        if (url != null) scaled to url else null to null
    }


@Composable
private fun TariffCard(title: String, price: Int, emoji: String, selected: Boolean, modifier: Modifier, disabled: Boolean = false, onClick: () -> Unit) {
    val t = LocalTranslator.current
    Column(
        modifier
            .height(136.dp)
            .clip(RoundedCornerShape(20.dp))
            .background(if (disabled) Brand.InkMuted.copy(alpha = 0.08f) else if (selected) Brand.Navy else Brand.Surface)
            .border(2.dp, if (disabled) Brand.InkMuted.copy(alpha = 0.15f) else if (selected) Brand.Blue else Brand.Line, RoundedCornerShape(20.dp))
            .then(if (disabled) Modifier else Modifier.clickable(onClick = onClick))
            .padding(horizontal = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Text(emoji, style = MaterialTheme.typography.headlineMedium, color = if (disabled) Brand.InkMuted.copy(alpha = 0.4f) else Color.Unspecified)
        Spacer(Modifier.height(8.dp))
        Text(title, style = MaterialTheme.typography.titleMedium, color = if (disabled) Brand.InkMuted.copy(alpha = 0.5f) else if (selected) Color.White else Brand.Ink, fontWeight = FontWeight.Bold, maxLines = 1)
        Spacer(Modifier.height(2.dp))
        if (disabled) {
            Text(t["tariff_off"], style = MaterialTheme.typography.labelMedium, color = Brand.InkMuted.copy(alpha = 0.6f), fontWeight = FontWeight.SemiBold)
        } else {
            Text(
                "$price ${t["somoni_short"]}",
                style = MaterialTheme.typography.titleLarge,
                color = if (selected) Brand.Amber else Brand.Navy,
                fontWeight = FontWeight.ExtraBold,
            )
        }
    }
}

@Composable
fun SenderOrders(vm: AppViewModel, user: User, onOpen: (Order) -> Unit) {
    val t = LocalTranslator.current
    val orders by vm.orders.collectAsStateSafe()
    var tab by remember { mutableStateOf(0) }
    val mine = orders.filter { it.senderId == user.id }
    val filtered = when (tab) {
        0 -> mine.filter { it.status !in listOf(OrderStatus.COMPLETED, OrderStatus.CANCELLED) }
        else -> mine.filter { it.status in listOf(OrderStatus.COMPLETED, OrderStatus.CANCELLED) }
    }

    Column(Modifier.fillMaxSize().padding(horizontal = 20.dp)) {
        Spacer(Modifier.height(12.dp))
        Text(t["tab_orders"], style = MaterialTheme.typography.headlineSmall, color = Brand.Ink, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(16.dp))
        SegmentedTabs(listOf(t["orders_active"], t["orders_done"]), tab) { tab = it }
        Spacer(Modifier.height(16.dp))
        if (filtered.isEmpty()) {
            EmptyState(t["no_orders"])
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                items(filtered, key = { it.id }) { OrderCard(it, onClick = { onOpen(it) }) }
                item { Spacer(Modifier.height(12.dp)) }
            }
        }
    }
}

@Composable
fun SegmentedTabs(labels: List<String>, selected: Int, onSelect: (Int) -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(Brand.CloudDeep)
            .padding(4.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        labels.forEachIndexed { i, label ->
            val active = i == selected
            Box(
                Modifier
                    .weight(1f)
                    .height(40.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(if (active) Brand.Surface else Color.Transparent)
                    .clickable { onSelect(i) },
                contentAlignment = Alignment.Center,
            ) {
                Text(label, style = MaterialTheme.typography.labelMedium, color = if (active) Brand.Navy else Brand.InkMuted, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
fun OrderCard(order: Order, onClick: () -> Unit) {
    val t = LocalTranslator.current
    NurCard(onClick = onClick) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text(order.number, style = MaterialTheme.typography.titleSmall, color = Brand.Ink, fontWeight = FontWeight.Bold)
            StatusChip(t[order.status.labelKey()], order.status.color())
        }
        Spacer(Modifier.height(12.dp))
        RoutePreview(order.fromAddress, order.toAddress)
        Spacer(Modifier.height(12.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            val range = Pricing.priceRange()
            Text(
                when {
                    order.price != null -> "${order.displayPrice()} ${t["somoni"]}"
                    order.status == OrderStatus.SEARCHING -> if (range.first == range.last) "${range.first} ${t["somoni"]}" else "${range.first}–${range.last} ${t["somoni"]}"
                    else -> "${Pricing.priceOf(order.tariff)} ${t["somoni"]}"
                },
                style = MaterialTheme.typography.titleMedium, color = Brand.Navy, fontWeight = FontWeight.Bold,
            )
            Text(formatDate(order.createdAt), style = MaterialTheme.typography.bodySmall, color = Brand.InkMuted)
        }
    }
}

@Composable
fun RoutePreview(from: String, to: String) {
    Row(verticalAlignment = Alignment.Top) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(top = 4.dp)) {
            Box(Modifier.size(10.dp).clip(CircleShape).background(Brand.Navy))
            Box(Modifier.width(2.dp).height(22.dp).background(Brand.Line))
            Box(Modifier.size(10.dp).clip(CircleShape).background(Brand.Amber))
        }
        Spacer(Modifier.width(12.dp))
        Column {
            Text(from, style = MaterialTheme.typography.bodyMedium, color = Brand.Ink, maxLines = 1)
            Spacer(Modifier.height(12.dp))
            Text(to, style = MaterialTheme.typography.bodyMedium, color = Brand.Ink, maxLines = 1)
        }
    }
}

@Composable
fun EmptyState(text: String) {
    Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Box(Modifier.size(72.dp).clip(CircleShape).background(Brand.CloudDeep), contentAlignment = Alignment.Center) {
                    Icon(Icons.Filled.Place, null, tint = Brand.InkMuted, modifier = Modifier.size(34.dp))
                }
                Spacer(Modifier.height(14.dp))
                Text(text, style = MaterialTheme.typography.bodyLarge, color = Brand.InkMuted)
            }
        }
    }
}

/** Safe collector alias to keep imports tidy. */
@Composable
fun <T> kotlinx.coroutines.flow.StateFlow<T>.collectAsStateSafe(): State<T> =
    this.collectAsStateWithLifecycle()

/** Form for the sender to fill mandatory contact info (work phone + WhatsApp or Telegram) before first order. */
@Composable
fun SenderContactsScreen(vm: AppViewModel, user: User, onDone: () -> Unit) {
    val t = LocalTranslator.current
    val focusManager = LocalFocusManager.current
    val keyboardController = LocalSoftwareKeyboardController.current

    var workPhone by remember { mutableStateOf(ensurePhonePrefix(user.workPhone)) }
    var whatsapp by remember { mutableStateOf(ensurePhonePrefix(user.whatsapp)) }
    var telegram by remember { mutableStateOf(user.telegram ?: "") }
    var error by remember { mutableStateOf<String?>(null) }

    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
    ) {
        Text(t["sender_contacts_title"], style = MaterialTheme.typography.headlineSmall, color = Brand.Ink, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(8.dp))
        Text(t["sender_contacts_hint"], style = MaterialTheme.typography.bodyMedium, color = Brand.InkMuted)
        Spacer(Modifier.height(24.dp))

        NurTextField(workPhone, { newValue -> workPhone = normalizePhoneInput(newValue); error = null }, t["work_phone"], keyboardType = KeyboardType.Phone, imeAction = ImeAction.Next)
        Spacer(Modifier.height(12.dp))
        NurTextField(whatsapp, { newValue -> whatsapp = normalizePhoneInput(newValue); error = null }, t["whatsapp"], keyboardType = KeyboardType.Phone, imeAction = ImeAction.Next)
        Spacer(Modifier.height(12.dp))
        NurTextField(telegram, { telegram = it; error = null }, t["telegram"], imeAction = ImeAction.Done)
        Text("(${t["optional"]})", style = MaterialTheme.typography.labelSmall, color = Brand.InkMuted)

        if (error != null) {
            Spacer(Modifier.height(12.dp))
            Text(error!!, color = Brand.Danger, style = MaterialTheme.typography.bodyMedium)
        }

        Spacer(Modifier.height(24.dp))
        PrimaryButton(t["save"]) {
            if (!isValidTjPhone(workPhone)) { error = t["phone_need_9"]; return@PrimaryButton }
            val phoneOk = workPhone.trim().isNotBlank()
            // WhatsApp необязателен: поле с одним префиксом «+992» — это пустое поле.
            val waValue = if (whatsapp.trim() == "+992") "" else whatsapp.trim()
            if (waValue.isNotBlank() && !isValidTjPhone(waValue)) { error = t["phone_need_9"]; return@PrimaryButton }
            val waOk = waValue.isNotBlank()
            val tgOk = telegram.trim().isNotBlank()
            if (!phoneOk || (!waOk && !tgOk)) {
                error = t["sender_contacts_required"]
                return@PrimaryButton
            }
            vm.updateSenderContacts(workPhone, waValue, telegram)
            onDone()
        }
    }
}
