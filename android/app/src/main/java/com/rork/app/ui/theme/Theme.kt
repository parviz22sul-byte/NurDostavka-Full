package com.rork.app.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.rork.app.R

/**
 * Brand palette — NUR DOSTAVKA premium night-and-gold aesthetic, matched 1:1
 * with the web site (nurdostavka.rork.app) design tokens.
 * Deep navy backgrounds, warm gold accents, clean white surfaces.
 */
object Brand {
    // Primary navy — deep cinematic blue-black
    val Navy = Color(0xFF0B1221)
    val NavyDeep = Color(0xFF020617)
    val NavySoft = Color(0xFF111B2E)
    val NavyMist = Color(0xFF1E293B)
    val NavyGlass = Color(0xFF172554)

    // Warm gold accent — the web brand gold (hsl 41 90% 52%)
    val Blue = Color(0xFFF3AD17)
    val BlueDeep = Color(0xFFD3840D)
    val BlueGlow = Color(0xFFFBD873)
    val BlueSoft = Color(0xFFFFF5DB)
    val BlueDim = Color(0xFF6B4E08)

    // Secondary accent — warm sand spark for highlights
    val Cyan = Color(0xFFE9C46A)
    val CyanSoft = Color(0xFFFBF0D9)

    // Inks
    val Ink = Color(0xFF0F172A)
    val InkMuted = Color(0xFF94A3B8)
    val InkSoft = Color(0xFFCBD5E1)

    // Surfaces — pure white and soft elevated whites for cards on dark
    val Surface = Color(0xFFFFFFFF)
    // Warm light canvas — the web site's page background for light screens
    val Canvas = Color(0xFFF6F4EE)
    val SurfaceElevated = Color(0xFFF8FAFC)
    val Cloud = Color(0xFFF1F5F9)
    val CloudDeep = Color(0xFFE2E8F0)
    val Line = Color(0xFFE2E8F0)
    val LineSoft = Color(0xFFF1F5F9)

    // Status
    val Success = Color(0xFF10B981)
    val SuccessSoft = Color(0xFFD1FAE5)
    val Warning = Color(0xFFF59E0B)
    val WarningSoft = Color(0xFFFEF3C7)
    val Danger = Color(0xFFEF4444)
    val DangerSoft = Color(0xFFFEE2E2)
    val Info = Color(0xFF3B82F6)
    val InfoSoft = Color(0xFFDBEAFE)

    // Legacy aliases — mapped to the new gold palette so existing screens
    // that used amber/teal accents compile and are automatically restyled.
    val Amber = Blue
    val AmberDeep = BlueDeep
    val AmberGlow = BlueGlow
    val AmberSoft = BlueSoft
    val Teal = Cyan
    val TealSoft = CyanSoft
    val SurfaceWarm = Surface
}

private val NurLightColorScheme = lightColorScheme(
    primary = Brand.Blue,
    onPrimary = Brand.NavyDeep,
    primaryContainer = Brand.BlueSoft,
    onPrimaryContainer = Brand.NavyDeep,
    secondary = Brand.Cyan,
    onSecondary = Brand.NavyDeep,
    secondaryContainer = Brand.CyanSoft,
    onSecondaryContainer = Brand.NavyDeep,
    tertiary = Brand.BlueDeep,
    onTertiary = Color.White,
    background = Brand.Canvas,
    onBackground = Brand.Ink,
    surface = Brand.Surface,
    onSurface = Brand.Ink,
    surfaceVariant = Brand.SurfaceElevated,
    onSurfaceVariant = Brand.InkMuted,
    outline = Brand.Line,
    outlineVariant = Brand.LineSoft,
    error = Brand.Danger,
    onError = Color.White,
)

private val NurShapes = Shapes(
    extraSmall = RoundedCornerShape(12.dp),
    small = RoundedCornerShape(16.dp),
    medium = RoundedCornerShape(24.dp),
    large = RoundedCornerShape(32.dp),
    extraLarge = RoundedCornerShape(40.dp),
)

/**
 * Brand fonts — same as the web site: Unbounded for display headings,
 * Golos Text for everything else. Variable fonts with explicit weight axes.
 */
@OptIn(ExperimentalTextApi::class)
private val UnboundedFamily = FontFamily(
    Font(R.font.unbounded, weight = FontWeight.Medium, variationSettings = FontVariation.Settings(FontVariation.weight(500))),
    Font(R.font.unbounded, weight = FontWeight.SemiBold, variationSettings = FontVariation.Settings(FontVariation.weight(600))),
    Font(R.font.unbounded, weight = FontWeight.Bold, variationSettings = FontVariation.Settings(FontVariation.weight(700))),
    Font(R.font.unbounded, weight = FontWeight.ExtraBold, variationSettings = FontVariation.Settings(FontVariation.weight(800))),
    Font(R.font.unbounded, weight = FontWeight.Black, variationSettings = FontVariation.Settings(FontVariation.weight(900))),
)

@OptIn(ExperimentalTextApi::class)
private val GolosFamily = FontFamily(
    Font(R.font.golos_text, weight = FontWeight.Normal, variationSettings = FontVariation.Settings(FontVariation.weight(400))),
    Font(R.font.golos_text, weight = FontWeight.Medium, variationSettings = FontVariation.Settings(FontVariation.weight(500))),
    Font(R.font.golos_text, weight = FontWeight.SemiBold, variationSettings = FontVariation.Settings(FontVariation.weight(600))),
    Font(R.font.golos_text, weight = FontWeight.Bold, variationSettings = FontVariation.Settings(FontVariation.weight(700))),
    Font(R.font.golos_text, weight = FontWeight.ExtraBold, variationSettings = FontVariation.Settings(FontVariation.weight(800))),
)

private val NurTypography = Typography(
    displaySmall = TextStyle(fontFamily = UnboundedFamily, fontWeight = FontWeight.Black, fontSize = 34.sp, lineHeight = 40.sp, letterSpacing = (-0.8).sp),
    displayMedium = TextStyle(fontFamily = UnboundedFamily, fontWeight = FontWeight.Black, fontSize = 40.sp, lineHeight = 48.sp, letterSpacing = (-1.0).sp),
    headlineMedium = TextStyle(fontFamily = UnboundedFamily, fontWeight = FontWeight.ExtraBold, fontSize = 26.sp, lineHeight = 32.sp, letterSpacing = (-0.4).sp),
    headlineSmall = TextStyle(fontFamily = UnboundedFamily, fontWeight = FontWeight.ExtraBold, fontSize = 22.sp, lineHeight = 28.sp, letterSpacing = (-0.3).sp),
    titleLarge = TextStyle(fontFamily = GolosFamily, fontWeight = FontWeight.Bold, fontSize = 20.sp, lineHeight = 26.sp, letterSpacing = (-0.2).sp),
    titleMedium = TextStyle(fontFamily = GolosFamily, fontWeight = FontWeight.Bold, fontSize = 16.sp, lineHeight = 22.sp),
    titleSmall = TextStyle(fontFamily = GolosFamily, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, lineHeight = 20.sp),
    bodyLarge = TextStyle(fontFamily = GolosFamily, fontWeight = FontWeight.Normal, fontSize = 16.sp, lineHeight = 24.sp),
    bodyMedium = TextStyle(fontFamily = GolosFamily, fontWeight = FontWeight.Medium, fontSize = 14.sp, lineHeight = 21.sp),
    bodySmall = TextStyle(fontFamily = GolosFamily, fontWeight = FontWeight.Normal, fontSize = 12.sp, lineHeight = 16.sp),
    labelLarge = TextStyle(fontFamily = GolosFamily, fontWeight = FontWeight.Bold, fontSize = 14.sp, lineHeight = 18.sp, letterSpacing = 0.1.sp),
    labelMedium = TextStyle(fontFamily = GolosFamily, fontWeight = FontWeight.SemiBold, fontSize = 12.sp, lineHeight = 16.sp, letterSpacing = 0.3.sp),
    labelSmall = TextStyle(fontFamily = GolosFamily, fontWeight = FontWeight.Medium, fontSize = 11.sp, lineHeight = 14.sp, letterSpacing = 0.4.sp),
)

@Composable
fun AppTheme(
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = NurLightColorScheme,
        typography = NurTypography,
        shapes = NurShapes,
        content = content
    )
}
