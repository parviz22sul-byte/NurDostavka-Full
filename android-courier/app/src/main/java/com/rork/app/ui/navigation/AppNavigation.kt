package com.rork.app.ui.navigation

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ListAlt
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.rork.app.data.AppStore
import com.rork.app.data.AppViewModel
import com.rork.app.i18n.LocalTranslator
import com.rork.app.i18n.Translator
import com.rork.app.model.Role
import com.rork.app.model.VerificationStatus
import com.rork.app.ui.screens.AuthFlow
import com.rork.app.ui.screens.CourierArchive
import com.rork.app.ui.screens.CourierHome
import com.rork.app.ui.screens.CourierMultiOrderDetailScreen
import com.rork.app.ui.screens.CourierOrders
import com.rork.app.ui.screens.CourierProfile
import com.rork.app.ui.screens.CourierStatisticsScreen
import com.rork.app.ui.screens.InviteFriendScreen
import com.rork.app.ui.screens.MaintenanceScreen
import com.rork.app.ui.screens.OrderChatScreen
import com.rork.app.ui.screens.OrderDetailScreen
import com.rork.app.ui.screens.PermissionsScreen
import com.rork.app.ui.screens.SupportScreen
import com.rork.app.ui.screens.TopUpScreen
import com.rork.app.ui.screens.collectAsStateSafe
import com.rork.app.ui.theme.Brand

/** Sub-routes pushed on top of a tab (courier app only). */
private sealed class Sub {
    data object None : Sub()
    data class Detail(val orderId: String) : Sub()
    data class MultiDetail(val multiOrderId: String) : Sub()
    data object TopUp : Sub()
    data object Archive : Sub()
    data object Statistics : Sub()
    data object Invite : Sub()
    data object Support : Sub()
    data class OrderChat(val orderId: String) : Sub()
}

@Composable
fun AppNavigation() {
    val vm: AppViewModel = viewModel()
    val user by vm.currentUser.collectAsStateSafe()
    val language by vm.language.collectAsStateSafe()
    val appStatus by vm.appStatus.collectAsStateSafe()

    CompositionLocalProvider(LocalTranslator provides Translator(language)) {
        // Admin can turn on maintenance mode for this app — show a blocking notice instead of the UI.
        if (appStatus.courierMaintenance) {
            MaintenanceScreen(messageIndex = appStatus.courierMessage, onRetry = { vm.refreshFromCloud() })
            return@CompositionLocalProvider
        }
        AnimatedContent(
            targetState = user != null,
            transitionSpec = { fadeIn(tween(300)) togetherWith fadeOut(tween(200)) },
            label = "root",
        ) { loggedIn ->
            val u = user
            if (!loggedIn || u == null) {
                AuthFlow(vm)
            } else {
                var gateDone by remember(u.id) { mutableStateOf(AppStore.isPermissionsGateShown(u.id)) }
                if (!gateDone) {
                    PermissionsScreen {
                        AppStore.markPermissionsGateShown(u.id)
                        gateDone = true
                    }
                } else {
                    MainShell(vm)
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun MainShell(vm: AppViewModel) {
    val user by vm.currentUser.collectAsStateSafe()
    val u = user ?: return
    val context = LocalContext.current
    val t = LocalTranslator.current
    val isSyncing by vm.isSyncing.collectAsStateSafe()
    var tab by remember { mutableStateOf(0) }
    var sub by remember { mutableStateOf<Sub>(Sub.None) }

    // Courier mode is set once at login. The shared account may be used in the
    // sender app at the same time, so never rewrite the role reactively here —
    // that would make the two apps overwrite each other forever.
    LaunchedEffect(u.role) {
        if (u.role == Role.ADMIN) vm.logout()
    }

    fun openLink(url: String) {
        runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
    }
    fun call(phone: String) {
        runCatching { context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$phone"))) }
    }
    fun toast(msg: String) = Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()

    val tabs = listOf(
        TabItem(t["tab_home"], Icons.Filled.Home),
        TabItem(t["tab_orders"], Icons.AutoMirrored.Filled.ListAlt),
        TabItem(t["tab_profile"], Icons.Filled.Person),
    )

    val subTitle: String? = when (sub) {
        is Sub.Detail -> t["details"]
        is Sub.MultiDetail -> t["multi_order_title"]
        Sub.TopUp -> t["top_up"]
        Sub.Archive -> t["orders_archive"]
        Sub.Statistics -> t["statistics"]
        Sub.Invite -> t["invite_friend"]
        Sub.Support -> t["support_title"]
        is Sub.OrderChat -> t["chat"]
        Sub.None -> null
    }

    Box(Modifier.fillMaxSize().background(Brand.NavyDeep)) {
        Column(Modifier.fillMaxSize().statusBarsPadding()) {
            if (sub != Sub.None) {
                TopBar(subTitle ?: "") { sub = Sub.None }
            }
            val cloudOnline by vm.cloudOnline.collectAsStateSafe()
            if (!cloudOnline) {
                Row(
                    Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 6.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(Brand.Danger.copy(alpha = 0.15f))
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(Icons.Filled.CloudOff, null, tint = Brand.Danger, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(8.dp))
                    Text(t["cloud_offline"], style = MaterialTheme.typography.bodySmall, color = Brand.Danger, fontWeight = FontWeight.Medium)
                }
            }
            Box(Modifier.weight(1f).fillMaxWidth()) {
                // Обновление свайпом сверху вниз: тянешь вниз — данные обновляются из облака.
                PullToRefreshBox(
                    isRefreshing = isSyncing,
                    onRefresh = { vm.refreshFromCloud() },
                    modifier = Modifier.fillMaxSize(),
                ) {
                AnimatedContent(
                    targetState = Pair(tab, sub),
                    transitionSpec = { fadeIn(tween(200)) togetherWith fadeOut(tween(150)) },
                    label = "content",
                ) { (curTab, curSub) ->
                    when (curSub) {
                        is Sub.Detail -> OrderDetailScreen(
                            vm = vm,
                            orderId = curSub.orderId,
                            isCourierView = true,
                            onCall = ::call,
                            onOpenChat = { id -> sub = Sub.OrderChat(id) },
                            onToast = ::toast,
                            onVerify = { sub = Sub.Support },
                            onTakeOrder = {
                                val order = vm.orders.value.firstOrNull { it.id == curSub.orderId }
                                val me = vm.currentUser.value
                                when {
                                    order == null || me == null -> {}
                                    me.verification != VerificationStatus.APPROVED -> toast(t["verify_first"])
                                    (me.balance - me.debt) <= -AppViewModel.MAX_DEBT -> toast(t["pay_debt_first"])
                                    else -> { vm.takeOrder(order.id) }
                                }
                            },
                            onOpenOrder = { siblingId -> sub = Sub.Detail(siblingId) },
                        )
                        is Sub.MultiDetail -> CourierMultiOrderDetailScreen(
                            vm = vm,
                            multiOrderId = curSub.multiOrderId,
                            onBack = { sub = Sub.None },
                            onToast = ::toast,
                            onTaken = { sub = Sub.None },
                        )
                        Sub.TopUp -> TopUpScreen(vm, u) { sub = Sub.None }
                        Sub.Archive -> CourierArchive(vm, u)
                        Sub.Statistics -> CourierStatisticsScreen(vm, u)
                        Sub.Invite -> InviteFriendScreen()
                        Sub.Support -> SupportScreen(vm, u.id, fromAdmin = false, title = t["support_title"])
                        is Sub.OrderChat -> OrderChatScreen(vm, curSub.orderId, t["chat_with_sender"])
                        Sub.None -> when (curTab) {
                            0 -> CourierHome(
                                vm, u,
                                onVerify = { sub = Sub.Support },
                                onTopUp = { sub = Sub.TopUp },
                                onOpenLink = ::openLink,
                                onOpenChat = { sub = Sub.OrderChat(it) },
                                onOpenOrder = { sub = Sub.Detail(it.id) },
                            )
                            1 -> CourierOrders(
                                vm, u,
                                onOpen = { sub = Sub.Detail(it.id) },
                                onOpenMulti = { sub = Sub.MultiDetail(it) },
                                onVerify = { sub = Sub.Support },
                                onToast = ::toast,
                            )
                            else -> CourierProfile(
                                vm, u,
                                onSupport = { sub = Sub.Support },
                                onArchive = { sub = Sub.Archive },
                                onStatistics = { sub = Sub.Statistics },
                                onInvite = { sub = Sub.Invite },
                                onTopUp = { sub = Sub.TopUp },
                                onVerify = { sub = Sub.Support },
                                onLogout = { vm.logout() },
                            )
                        }
                    }
                }
                }
            }
            if (sub == Sub.None) {
                BottomBar(tabs, tab) { tab = it }
            }
        }
    }
}

private data class TabItem(val label: String, val icon: ImageVector, val badge: Int = 0)

@Composable
private fun TopBar(title: String, onBack: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            Modifier.size(42.dp).clip(RoundedCornerShape(14.dp)).background(Brand.NavyMist).clickable(onClick = onBack),
            contentAlignment = Alignment.Center,
        ) { Icon(Icons.AutoMirrored.Filled.ArrowBack, null, tint = Color.White) }
        Spacer(Modifier.size(12.dp))
        Text(title, style = MaterialTheme.typography.titleLarge, color = Color.White, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun BottomBar(tabs: List<TabItem>, selected: Int, onSelect: (Int) -> Unit) {
    val navBarPadding = WindowInsets.navigationBars.asPaddingValues()
    Box(
        Modifier
            .fillMaxWidth()
            .padding(bottom = navBarPadding.calculateBottomPadding())
            .padding(horizontal = 16.dp, vertical = 10.dp),
        contentAlignment = Alignment.Center,
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(28.dp))
                .background(Brand.Navy)
                .padding(horizontal = 12.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.SpaceEvenly,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            tabs.forEachIndexed { i, item ->
                val active = i == selected
                Column(
                    Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(20.dp))
                        .clickable { onSelect(i) }
                        .padding(vertical = 8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Box(
                        Modifier
                            .size(width = 48.dp, height = 32.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (active) Brand.Blue.copy(alpha = 0.2f) else Color.Transparent),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(item.icon, item.label, tint = if (active) Brand.Blue else Brand.InkSoft.copy(alpha = 0.7f), modifier = Modifier.size(22.dp))
                        if (item.badge > 0) {
                            Box(
                                Modifier
                                    .align(Alignment.TopEnd)
                                    .offset(x = 6.dp, y = (-4).dp)
                                    .size(18.dp)
                                    .clip(CircleShape)
                                    .background(Brand.Danger),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    if (item.badge > 9) "9+" else item.badge.toString(),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Color.White,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 9.sp,
                                )
                            }
                        }
                    }
                    Spacer(Modifier.height(4.dp))
                    Text(
                        item.label,
                        style = MaterialTheme.typography.labelSmall,
                        color = if (active) Brand.Blue else Brand.InkSoft.copy(alpha = 0.7f),
                        fontWeight = if (active) FontWeight.Bold else FontWeight.Normal,
                        maxLines = 1,
                    )
                }
            }
        }
    }
}
