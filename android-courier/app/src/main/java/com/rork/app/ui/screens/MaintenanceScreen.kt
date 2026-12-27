package com.rork.app.ui.screens

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.rork.app.i18n.LocalTranslator
import com.rork.app.ui.components.PrimaryButton
import com.rork.app.ui.theme.Brand

/**
 * Full-screen blocking notice shown when the admin turns on maintenance mode
 * for this app. The screen disappears by itself as soon as the admin turns
 * maintenance off (apps re-check on every cloud sync).
 */
@Composable
fun MaintenanceScreen(messageIndex: Int, onRetry: () -> Unit) {
    val t = LocalTranslator.current
    val transition = rememberInfiniteTransition(label = "maintenance")
    val pulse by transition.animateFloat(
        initialValue = 0.92f,
        targetValue = 1.05f,
        animationSpec = infiniteRepeatable(tween(1200), RepeatMode.Reverse),
        label = "pulse",
    )

    Box(
        Modifier
            .fillMaxSize()
            .background(Brush.verticalGradient(listOf(Brand.NavyDeep, Brand.Navy, Brand.NavySoft))),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            Modifier
                .fillMaxSize()
                .padding(32.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Spacer(Modifier.weight(1f))
            Box(
                Modifier
                    .size(120.dp)
                    .scale(pulse)
                    .clip(CircleShape)
                    .background(Brand.Amber.copy(alpha = 0.12f)),
                contentAlignment = Alignment.Center,
            ) {
                Text("🛠️", style = MaterialTheme.typography.displayMedium)
            }
            Spacer(Modifier.height(28.dp))
            Text(
                t["maintenance_title"],
                style = MaterialTheme.typography.headlineSmall,
                color = Color.White,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
            )
            Spacer(Modifier.height(12.dp))
            Text(
                when (messageIndex.coerceIn(1, 3)) {
                    2 -> t["maintenance_body_2"]
                    3 -> t["maintenance_body_3"]
                    else -> t["maintenance_body_1"]
                },
                style = MaterialTheme.typography.bodyLarge,
                color = Color.White.copy(alpha = 0.75f),
                textAlign = TextAlign.Center,
            )
            Spacer(Modifier.weight(1f))
            PrimaryButton(t["maintenance_retry"]) { onRetry() }
            Spacer(Modifier.height(14.dp))
            Text(
                t["maintenance_hint"],
                style = MaterialTheme.typography.bodySmall,
                color = Color.White.copy(alpha = 0.45f),
                textAlign = TextAlign.Center,
            )
            Spacer(Modifier.height(24.dp))
        }
    }
}
