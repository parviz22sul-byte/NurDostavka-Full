package com.rork.app.data

/** Public Supabase project coordinates used by the cloud sync client. */
object SupabaseConfig {
    const val URL = "https://mrdvfhicgecaobahxvul.supabase.co"
    const val ANON_KEY = "sb_publishable_h26iYaVvi_dFfMapZxfVuw_f4qUdc0o"
    const val SYNC_ENDPOINT = "$URL/functions/v1/sync"
    const val DELETE_ACCOUNT_ENDPOINT = "$URL/functions/v1/delete-account"
    const val PHOTO_ENDPOINT = "$URL/functions/v1/photo-api"
    const val AUTH_ENDPOINT = "$URL/functions/v1/courier-auth"

    /** Telegram-бот регистрации курьеров — вся регистрация теперь там. */
    const val REG_BOT_URL = "https://t.me/Reg_nur_kurer_bot"

    /**
     * Резервные адреса тех же вызовов через наш Cloudflare Worker — канал,
     * по которому приложение получает коды верификации (работает на сетях,
     * где прямой маршрут до supabase.co недоступен). Ключ добавляет сам Worker.
     */
    const val SYNC_PROXY_ENDPOINT = "https://nur-dostavka-backend.rork.app/api/sync"
    const val DELETE_ACCOUNT_PROXY_ENDPOINT = "https://nur-dostavka-backend.rork.app/api/delete-account"
    const val PHOTO_PROXY_ENDPOINT = "https://nur-dostavka-backend.rork.app/api/photo"
}
