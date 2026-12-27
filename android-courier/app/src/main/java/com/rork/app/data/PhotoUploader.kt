package com.rork.app.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.util.Base64
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream

/**
 * Reads an image from [Uri], fixes EXIF rotation, downscales and encodes it
 * as base64 JPEG — small enough for the photo upload edge function even on
 * slow mobile networks (target: well under 1 MB of base64).
 *
 * The file is read into memory exactly once and decoded from bytes —
 * re-opening content:// streams from the gallery picker has proven
 * unreliable on some devices.
 */
object PhotoUploader {

    /** Max long edge of the uploaded JPEG. */
    private const val MAX_EDGE = 1280
    private const val JPEG_QUALITY = 80

    /** Base64 length budget; quality is stepped down until the payload fits. */
    private const val MAX_BASE64_CHARS = 900_000

    /** Returns base64 JPEG, or null when the image cannot be read. */
    suspend fun prepare(context: Context, uri: Uri): String? = withContext(Dispatchers.IO) {
        runCatching {
            val resolver = context.contentResolver

            val bytes = try {
                resolver.openInputStream(uri)?.use { it.readBytes() }
            } catch (e: Exception) {
                Log.w("PhotoUpload", "prepare: openInputStream failed for $uri: $e")
                null
            }
            if (bytes == null || bytes.isEmpty()) {
                Log.w("PhotoUpload", "prepare: empty stream, mime=${runCatching { resolver.getType(uri) }.getOrNull()}")
                return@runCatching null
            }
            Log.w("PhotoUpload", "prepare: ${bytes.size} bytes, mime=${runCatching { resolver.getType(uri) }.getOrNull()}")

            val rotation = try {
                when (
                    ExifInterface(ByteArrayInputStream(bytes))
                        .getAttributeInt(ExifInterface.TAG_ORIENTATION, 0)
                ) {
                    ExifInterface.ORIENTATION_ROTATE_90 -> 90f
                    ExifInterface.ORIENTATION_ROTATE_180 -> 180f
                    ExifInterface.ORIENTATION_ROTATE_270 -> 270f
                    else -> 0f
                }
            } catch (e: Exception) {
                0f
            }

            val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
            if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
                Log.w("PhotoUpload", "prepare: decode failed (${bounds.outWidth}x${bounds.outHeight}), mime=${runCatching { resolver.getType(uri) }.getOrNull()}")
                return@runCatching null
            }

            var sample = 1
            while (maxOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= MAX_EDGE) sample *= 2

            val opts = BitmapFactory.Options().apply { inSampleSize = sample }
            val src = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
            if (src == null) {
                Log.w("PhotoUpload", "prepare: full decode failed at sample=$sample")
                return@runCatching null
            }

            val matrix = Matrix().apply { if (rotation != 0f) postRotate(rotation) }
            val bitmap = Bitmap.createBitmap(src, 0, 0, src.width, src.height, matrix, false)
            if (bitmap != src) src.recycle()

            var quality = JPEG_QUALITY
            var encoded: String
            do {
                val out = ByteArrayOutputStream()
                bitmap.compress(Bitmap.CompressFormat.JPEG, quality, out)
                encoded = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
                quality -= 15
            } while (encoded.length > MAX_BASE64_CHARS && quality >= 40)
            bitmap.recycle()
            Log.w("PhotoUpload", "prepare: ok, ${encoded.length} base64 chars")
            encoded
        }.onFailure {
            Log.w("PhotoUpload", "prepare failed: ${it.javaClass.simpleName}: ${it.message}")
        }.getOrNull()
    }
}
