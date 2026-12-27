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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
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
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.rork.app.data.AppStore
import com.rork.app.data.AppViewModel
import com.rork.app.i18n.LocalTranslator
import com.rork.app.i18n.Translator
import com.rork.app.model.Role
import com.rork.app.ui.screens.AuthFlow
import com.rork.app.ui.screens.CreateMultiOrderScreen
import com.rork.app.ui.screens.CreateOrderScreen
import com.rork.app.ui.screens.HistoryList
import com.rork.app.ui.screens.InviteFriendScreen
import com.rork.app.ui.screens.MapPickerScreen
import com.rork.app.ui.screens.MaintenanceScreen
import com.rork.app.ui.screens.OrderChatScreen
import com.rork.app.ui.screens.OrderDetailScreen
import com.rork.app.ui.screens.PermissionsScreen
import com.rork.app.ui.screens.SenderArchive
import com.rork.app.ui.screens.SenderArchiveDetail
import com.rork.app.ui.screens.SenderContactsScreen
import com.rork.app.ui.screens.SenderHome
import com.rork.app.ui.screens.SenderOrders
import com.rork.app.ui.screens.SenderProfile
import com.rork.app.ui.screens.SupportScreen
import com.rork.app.ui.screens.collectAsStateSafe
import com.rork.app.ui.theme.Brand

/** Sub-routes pushed on top of a tab (sender app only). */
private sealed class Sub {
    data object None : Sub()
    data object CreateOrder : Sub()
    data object CreateMultiOrder : Sub()
    data class Detail(val orderId: String) : Sub()
    data object SenderArchive : Sub()
    data class ArchiveDetail(val orderId: String) : Sub()
    data object Invite : Sub()
    data object History : Sub()
    data object Support : Sub()
    data class OrderChat(val orderId: String) : Sub()
    data object SenderContacts : Sub()
    data class MapPicker(val title: String, val isPickup: Boolean, val multi: Boolean) : Sub()
}

@Composable
fun AppNavigation() {
    val vm: AppViewModel = viewModel()
    val user by vm.currentUser.collectAsStateSafe()
    val language by vm.language.collectAsStateSafe()
    val appStatus by vm.appStatus.collectAsStateSafe()

    CompositionLocalProvider(LocalTranslator provides Translator(language)) {
        // Admin can turn on maintenance mode for this app — show a blocking notice instead of the UI.
        if (appStatus.senderMaintenance) {
            MaintenanceScreen(messageIndex = appStatus.senderMessage, onRetry = { vm.refreshFromCloud() })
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

    // This app is for senders only. An old saved admin session is signed out
    // (admin now works on the web); a saved courier session returns to sender mode.
    LaunchedEffect(u.role) {
        when (u.role) {
            Role.ADMIN -> vm.logout()
            Role.COURIER -> vm.switchToSenderAccount()
            Role.SENDER -> Unit
        }
    }
    if (u.role != Role.SENDER) return

    fun openLink(url: String) {
        runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
    }
    fun call(phone: String) {
        runCatching { context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$phone"))) }
    }
    fun toast(msg: String) = Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
    fun guardedCreate(target: Sub) {
        sub = when {
            !vm.senderContactsFilled(u) -> Sub.SenderContacts
            vm.isUserBlocked(u.id) -> { toast(t["account_blocked_toast"]); Sub.None }
            else -> target
        }
    }

    val tabs = listOf(
        TabItem(t["tab_home"], Icons.Filled.Home),
        TabItem(t["tab_orders"], Icons.AutoMirrored.Filled.ListAlt),
        TabItem(t["tab_profile"], Icons.Filled.Person),
    )

    val subTitle: String? = when (val s = sub) {
        Sub.CreateOrder -> t["new_order"]
        Sub.CreateMultiOrder -> t["multi_order_title"]
        is Sub.Detail -> t["details"]
        Sub.SenderArchive -> t["orders_archive"]
        is Sub.ArchiveDetail -> t["details"]
        is Sub.OrderChat -> t["chat"]
        Sub.SenderContacts -> t["sender_contacts_title"]
        Sub.Invite -> t["invite_friend"]
        Sub.History -> t["order_history"]
        Sub.Support -> t["support_title"]
        is Sub.MapPicker -> s.title
        Sub.None -> null
    }

    Box(Modifier.fillMaxSize().background(Brand.Canvas)) {
        Column(Modifier.fillMaxSize().statusBarsPadding()) {
            if (sub != Sub.None && sub !is Sub.MapPicker) {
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
                        Sub.CreateOrder -> CreateOrderScreen(vm, onDone = { sub = Sub.None; tab = 1 })
                        Sub.CreateMultiOrder -> CreateMultiOrderScreen(vm,
                            onPickPickup = { sub = Sub.MapPicker(t["multi_order_pickup"], isPickup = true, multi = true) },
                            onDone = { sub = Sub.None; tab = 1 },
                        )
                        is Sub.MapPicker -> MapPickerScreen(
                            title = curSub.title,
                            initialQuery = "",
                            onConfirm = { address, lat, lng ->
                                vm.setDraftPoint(curSub.isPickup, address, lat, lng)
                                sub = if (curSub.multi) Sub.CreateMultiOrder else Sub.CreateOrder
                            },
                            onBack = { sub = if (curSub.multi) Sub.CreateMultiOrder else Sub.CreateOrder },
                        )
                        is Sub.Detail -> OrderDetailScreen(
                            vm = vm,
                            orderId = curSub.orderId,
                            isCourierView = false,
                            onCall = ::call,
                            onOpenChat = { id -> sub = Sub.OrderChat(id) },
                            onToast = ::toast,
                            onVerify = {},
                            onTakeOrder = null,
                            onOpenOrder = { siblingId -> sub = Sub.Detail(siblingId) },
                        )
                        Sub.SenderArchive -> SenderArchive(vm, u) { sub = Sub.ArchiveDetail(it.id) }
                        is Sub.ArchiveDetail -> SenderArchiveDetail(vm, curSub.orderId) { id -> sub = Sub.OrderChat(id) }
                        is Sub.OrderChat -> OrderChatScreen(vm, curSub.orderId, t["chat_with_courier"])
                        Sub.SenderContacts -> SenderContactsScreen(vm, u) { sub = Sub.None }
                        Sub.Invite -> InviteFriendScreen()
                        Sub.History -> HistoryList(vm, u) { sub = Sub.Detail(it.id) }
                        Sub.Support -> SupportScreen(vm, u.id, fromAdmin = false, title = t["support_title"])
                        Sub.None -> when (curTab) {
                            0 -> SenderHome(vm, u,
                                onCreate = { guardedCreate(Sub.CreateOrder) },
                                onOpenLink = ::openLink,
                                onOpenOrder = { sub = Sub.Detail(it.id) },
                                onOpenChat = { sub = Sub.Detail(it.id) },
                                onCreateMultiOrder = { guardedCreate(Sub.CreateMultiOrder) },
                            )
                            1 -> SenderOrders(vm, u) { sub = Sub.Detail(it.id) }
                            else -> SenderProfile(
                                vm, u,
                                onSupport = { sub = Sub.Support },
                                onHistory = { sub = Sub.SenderArchive },
                                onEditContacts = { sub = Sub.SenderContacts },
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

private data class TabItem(val label: String, val icon: ImageVector)

@Composable
private fun TopBar(title: String, onBack: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            Modifier.size(42.dp).clip(RoundedCornerShape(14.dp)).background(Brand.Cloud).clickable(onClick = onBack),
            contentAlignment = Alignment.Center,
        ) { Icon(Icons.AutoMirrored.Filled.ArrowBack, null, tint = Brand.Ink) }
        Spacer(Modifier.size(12.dp))
        Text(title, style = MaterialTheme.typography.titleLarge, color = Brand.Ink, fontWeight = FontWeight.Bold)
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
                .shadow(12.dp, RoundedCornerShape(28.dp), ambientColor = Color.Black.copy(alpha = 0.10f), spotColor = Color.Black.copy(alpha = 0.08f))
                .clip(RoundedCornerShape(28.dp))
                .background(Brand.Surface)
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
                            .background(if (active) Brand.Blue.copy(alpha = 0.18f) else Color.Transparent),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(item.icon, item.label, tint = if (active) Brand.BlueDeep else Brand.InkMuted, modifier = Modifier.size(22.dp))
                    }
                    Spacer(Modifier.height(4.dp))
                    Text(
                        item.label,
                        style = MaterialTheme.typography.labelSmall,
                        color = if (active) Brand.BlueDeep else Brand.InkMuted,
                        fontWeight = if (active) FontWeight.Bold else FontWeight.Normal,
                        maxLines = 1,
                    )
                }
            }
        }
    }
}
