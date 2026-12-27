package com.rork.app

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.core.app.ApplicationProvider
import com.rork.app.data.CloudSync
import com.rork.app.data.PhotoUploader
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import androidx.core.content.FileProvider
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File

/**
 * End-to-end check of the verification photo pipeline on a real Android
 * system: builds a large photo in the app cache (same way the camera saves
 * it), runs it through PhotoUploader (the exact production code path) and
 * uploads it to the cloud. Catches device-side decode/encode and network
 * failures that cannot be reproduced from the web sandbox.
 */
@RunWith(AndroidJUnit4::class)
class PhotoUploadE2eTest {

    @Test
    fun prepareAndUploadPhoto() {
        val context = ApplicationProvider.getApplicationContext<android.content.Context>()

        // 1. Simulate a camera photo: large bitmap saved as JPEG in cacheDir.
        val bitmap = Bitmap.createBitmap(3200, 2400, Bitmap.Config.ARGB_8888).apply {
            eraseColor(Color.rgb(120, 140, 180))
            setPixel(10, 10, Color.WHITE)
        }
        val dir = File(context.cacheDir, "camera").apply { mkdirs() }
        val file = File(dir, "test-photo-${System.currentTimeMillis()}.jpg")
        file.outputStream().use { out -> bitmap.compress(Bitmap.CompressFormat.JPEG, 90, out) }
        assertTrue("test photo must be written", file.length() > 10_000)

        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)

        // 2. Production prepare path: read, downscale, encode.
        val base64 = PhotoUploader.prepare(context, uri)
        assertNotNull("PhotoUploader.prepare returned null — image pipeline is broken", base64)
        assertTrue("prepared photo is unexpectedly large", base64!!.length < 1_500_000)

        // 3. Production upload path: direct route with Worker-proxy fallback.
        val result = runBlocking { CloudSync.uploadPhoto(base64) }
        val url = result.getOrNull()
        assertNotNull("uploadPhoto failed: ${result.exceptionOrNull()}", url)
        assertTrue("unexpected upload url: $url", url!!.startsWith("https://"))

        // 4. The stored photo must be publicly downloadable.
        val bytes = java.net.URL(url).openStream().use { it.readBytes() }
        assertTrue("uploaded file is empty", bytes.size > 100)
    }
}
