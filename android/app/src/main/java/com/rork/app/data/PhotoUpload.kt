package com.rork.app.data

import io.ktor.client.HttpClient
import io.ktor.client.engine.android.Android
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.call.body
import io.ktor.client.request.header
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.contentType
import io.ktor.serialization.kotlinx.json.json
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/**
 * Загрузка фото посылки — тот же эндпоинт, что использует сайт:
 * фото (data URL, сжатый JPEG) уходит в cloud-функцию photo-api и
 * сохраняется навсегда; в заказ пишется публичная ссылка.
 */
object PhotoUpload {

    @Serializable
    private data class UploadRequest(val dataBase64: String)

    @Serializable
    private data class UploadResponse(val ok: Boolean = false, val url: String? = null, val error: String? = null)

    private val client by lazy {
        HttpClient(Android) {
            install(ContentNegotiation) {
                json(Json { ignoreUnknownKeys = true; encodeDefaults = true })
            }
        }
    }

    /** Returns a permanent public URL of the photo, or null on failure. */
    suspend fun upload(dataUrl: String): String? = try {
        client.post("${SupabaseConfig.URL}/functions/v1/photo-api") {
            header("apikey", SupabaseConfig.ANON_KEY)
            contentType(ContentType.Application.Json)
            setBody(UploadRequest(dataBase64 = dataUrl))
        }.body<UploadResponse>().url
    } catch (e: Exception) {
        null
    }
}
