package app.portalos.launcher

import android.bluetooth.BluetoothAdapter
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.wifi.WifiManager
import android.os.Build
import android.provider.Settings
import org.json.JSONObject

/**
 * Réglages rapides pour le centre de contrôle de Portal OS, qui remplace celui de Meta
 * (désactivé : il plante quand Apple Music joue sur le Portal).
 */
object Controles {

    fun peutEcrire(ctx: Context): Boolean =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.System.canWrite(ctx)

    fun etat(ctx: Context, audio: AudioManager): JSONObject {
        val cr = ctx.contentResolver
        val lum = runCatching { Settings.System.getInt(cr, Settings.System.SCREEN_BRIGHTNESS) }.getOrDefault(128)
        val wifi = ctx.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
        val cm = ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val caps = runCatching { cm.getNetworkCapabilities(cm.activeNetwork) }.getOrNull()
        val bt = runCatching { BluetoothAdapter.getDefaultAdapter() }.getOrNull()
        return JSONObject()
            .put("volume", audio.getStreamVolume(AudioManager.STREAM_MUSIC))
            .put("volumeMax", audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC))
            .put("luminosite", lum / 255.0)
            .put("peutEcrireReglages", peutEcrire(ctx))
            .put("wifiActif", runCatching { wifi.isWifiEnabled }.getOrDefault(false))
            .put("wifiConnecte", caps?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true)
            .put("internet", caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) == true)
            .put("bluetoothDisponible", bt != null)
            .put("bluetoothActif", runCatching { bt?.isEnabled == true }.getOrDefault(false))
    }

    /** Allume ou éteint le Bluetooth (possible sans privilège jusqu'à Android 12). */
    @Suppress("DEPRECATION", "MissingPermission")
    fun bluetooth(actif: Boolean): Boolean {
        val bt = BluetoothAdapter.getDefaultAdapter() ?: return false
        return runCatching { if (actif) bt.enable() else bt.disable() }.getOrDefault(false)
    }

    /** Prévient l'interface quand le volume, le Wi-Fi ou le Bluetooth changent (boutons physiques compris). */
    val recepteur = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val type = if (intent.action == ACTION_VOLUME) "volume" else "etat"
            EvenementsWeb.emettre("controles", etat(context, audio).put("cause", type).toString())
        }
    }

    const val ACTION_VOLUME = "android.media.VOLUME_CHANGED_ACTION"

    fun filtre() = IntentFilter().apply {
        addAction(ACTION_VOLUME)
        addAction(WifiManager.WIFI_STATE_CHANGED_ACTION)
        addAction(BluetoothAdapter.ACTION_STATE_CHANGED)
        @Suppress("DEPRECATION") addAction(ConnectivityManager.CONNECTIVITY_ACTION)
    }
}
