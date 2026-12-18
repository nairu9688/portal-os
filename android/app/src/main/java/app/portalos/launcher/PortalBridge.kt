package app.portalos.launcher

import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.media.MediaDrm
import android.os.Build
import android.provider.Settings
import android.util.Base64
import android.util.DisplayMetrics
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.UUID

/**
 * Pont JS ↔ natif, exposé sous `window.PortalNative`.
 * Toutes les méthodes renvoient des chaînes (JSON) : c'est ce que la WebView sait transporter.
 */
class PortalBridge(private val activity: Activity) {

    private val pm: PackageManager get() = activity.packageManager

    /** Diagnostic complet de l'appareil pour la phase 0. */
    @JavascriptInterface
    fun getDeviceInfo(): String {
        val metrics = DisplayMetrics()
        @Suppress("DEPRECATION")
        activity.windowManager.defaultDisplay.getRealMetrics(metrics)

        val webViewPkg = runCatching { WebView.getCurrentWebViewPackage() }.getOrNull()

        return JSONObject().apply {
            put("fabricant", Build.MANUFACTURER)
            put("modele", Build.MODEL)
            put("appareil", Build.DEVICE)
            put("android", Build.VERSION.RELEASE)
            put("sdk", Build.VERSION.SDK_INT)
            put("empreinte", Build.FINGERPRINT)
            put("abis", JSONArray(Build.SUPPORTED_ABIS.toList()))
            put("ecran", JSONObject().apply {
                put("largeurPx", metrics.widthPixels)
                put("hauteurPx", metrics.heightPixels)
                put("densiteDpi", metrics.densityDpi)
                put("echelle", metrics.density.toDouble())
                put(
                    "orientation",
                    if (activity.resources.configuration.orientation == Configuration.ORIENTATION_PORTRAIT) "portrait" else "paysage",
                )
            })
            put("webview", JSONObject().apply {
                put("paquet", webViewPkg?.packageName ?: JSONObject.NULL)
                put("version", webViewPkg?.versionName ?: JSONObject.NULL)
            })
            put("servicesGoogle", JSONObject().apply {
                put("gms", versionOf("com.google.android.gms") ?: JSONObject.NULL)
                put("gsf", versionOf("com.google.android.gsf") ?: JSONObject.NULL)
                put("playStore", versionOf("com.android.vending") ?: JSONObject.NULL)
            })
            put("widevine", widevineInfo())
            put("launcherParDefaut", currentHomePackage() ?: JSONObject.NULL)
            put("estLauncherParDefaut", currentHomePackage() == activity.packageName)
        }.toString()
    }

    /** Liste des apps lançables : [{label, package}], triées par nom. */
    @JavascriptInterface
    fun listApps(): String {
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val apps = pm.queryIntentActivities(intent, 0)
            .filter { it.activityInfo.packageName != activity.packageName }
            .map { it.loadLabel(pm).toString() to it.activityInfo.packageName }
            .distinctBy { it.second }
            .sortedBy { it.first.lowercase() }
        return JSONArray().apply {
            apps.forEach { (label, pkg) ->
                put(JSONObject().put("label", label).put("package", pkg))
            }
        }.toString()
    }

    /** Icône d'une app en data URL PNG (96 px), ou chaîne vide. */
    @JavascriptInterface
    fun getAppIcon(packageName: String): String = runCatching {
        val bitmap = pm.getApplicationIcon(packageName).toBitmap(96)
        val out = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
        "data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
    }.getOrDefault("")

    /** Lance une app par son nom de paquet. Renvoie false si elle n'est pas installée. */
    @JavascriptInterface
    fun launchApp(packageName: String): Boolean {
        val intent = pm.getLaunchIntentForPackage(packageName) ?: return false
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return runCatching { activity.startActivity(intent); true }.getOrElse {
            Log.w(MainActivity.TAG, "Lancement impossible : $packageName", it)
            false
        }
    }

    /** Ouvre l'écran système de choix de l'app d'accueil (s'il existe sur le Portal). */
    @JavascriptInterface
    fun openHomeSettings(): Boolean = tryStart(Intent(Settings.ACTION_HOME_SETTINGS))
        || tryStart(Intent(Settings.ACTION_SETTINGS))

    /** Ouvre les Paramètres Android : porte de sortie si le launcher pose problème. */
    @JavascriptInterface
    fun openSystemSettings(): Boolean = tryStart(Intent(Settings.ACTION_SETTINGS))

    private fun tryStart(intent: Intent): Boolean = runCatching {
        activity.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); true
    }.getOrDefault(false)

    private fun versionOf(packageName: String): String? = runCatching {
        @Suppress("DEPRECATION")
        pm.getPackageInfo(packageName, 0).versionName ?: "?"
    }.getOrNull()

    private fun currentHomePackage(): String? {
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        val info = pm.resolveActivity(intent, PackageManager.MATCH_DEFAULT_ONLY) ?: return null
        val pkg = info.activityInfo?.packageName
        // « android » = pas de choix par défaut, le système affiche le sélecteur.
        return if (pkg == "android") null else pkg
    }

    private fun widevineInfo(): JSONObject {
        val result = JSONObject()
        val supported = runCatching { MediaDrm.isCryptoSchemeSupported(WIDEVINE_UUID) }.getOrDefault(false)
        result.put("supporte", supported)
        if (!supported) return result
        var drm: MediaDrm? = null
        try {
            drm = MediaDrm(WIDEVINE_UUID)
            for (prop in listOf("securityLevel", "version", "systemId", "hdcpLevel", "maxHdcpLevel")) {
                result.put(prop, runCatching { drm.getPropertyString(prop) }.getOrDefault("?"))
            }
        } catch (t: Throwable) {
            result.put("erreur", t.toString())
        } finally {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) drm?.close() else @Suppress("DEPRECATION") drm?.release()
        }
        return result
    }

    private fun Drawable.toBitmap(size: Int): Bitmap {
        if (this is BitmapDrawable && bitmap != null) return Bitmap.createScaledBitmap(bitmap, size, size, true)
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        setBounds(0, 0, size, size)
        draw(canvas)
        return bmp
    }

    companion object {
        private val WIDEVINE_UUID = UUID.fromString("edef8ba9-79d6-4ace-a3c8-27dcd51d21ed")
    }
}
