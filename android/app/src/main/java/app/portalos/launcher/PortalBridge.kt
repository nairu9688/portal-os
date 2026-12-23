package app.portalos.launcher

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.media.MediaDrm
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Base64
import android.util.DisplayMetrics
import android.util.Log
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID
import java.util.concurrent.Executors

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
            put("accesNotifications", LectureEnCours.accesAccorde(activity))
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
        MainActivity.ouvertureVolontaire = System.currentTimeMillis()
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

    /**
     * Autres apps d'accueil installées (l'interface Portal de Meta en premier lieu),
     * sans Portal OS ni l'écran de démarrage des Paramètres.
     */
    private fun autresAccueils(): List<android.content.pm.ResolveInfo> {
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        @Suppress("DEPRECATION")
        return pm.queryIntentActivities(intent, 0).filter {
            val p = it.activityInfo.packageName
            p != activity.packageName && p != "com.android.settings" && !it.activityInfo.name.endsWith("FallbackHome")
        }
    }

    @JavascriptInterface
    fun listOtherHomes(): String = JSONArray().apply {
        autresAccueils().forEach {
            put(JSONObject().put("package", it.activityInfo.packageName).put("activite", it.activityInfo.name).put("nom", it.loadLabel(pm).toString()))
        }
    }.toString()

    /**
     * Ouvre l'interface Portal d'origine sans changer l'app d'accueil par défaut,
     * et affiche la bulle qui permet de revenir. `composant` vide = le premier trouvé.
     */
    @JavascriptInterface
    fun openOtherHome(composant: String): Boolean {
        val cible = autresAccueils().firstOrNull { composant.isEmpty() || "${it.activityInfo.packageName}/${it.activityInfo.name}" == composant }
            ?: return false
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
            .setClassName(cible.activityInfo.packageName, cible.activityInfo.name)
        if (!tryStart(intent)) return false
        BulleRetour.montrer(activity)
        return true
    }

    @JavascriptInterface
    fun bubbleAllowed(): Boolean = BulleRetour.autorisee(activity)

    /** Ouvre le réglage Android « afficher par-dessus les autres apps ». */
    @JavascriptInterface
    fun openOverlaySettings(): Boolean =
        tryStart(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + activity.packageName)))
            || tryStart(Intent(Settings.ACTION_SETTINGS))

    /** Ouvre les Paramètres Android : porte de sortie si le launcher pose problème. */
    @JavascriptInterface
    fun openSystemSettings(): Boolean = tryStart(Intent(Settings.ACTION_SETTINGS))

    /* ---------------- Intents ---------------- */

    /** Ouvre une adresse (intent VIEW), dans une app précise si `pkg` n'est pas vide. */
    @JavascriptInterface
    fun openUrl(url: String, pkg: String): Boolean {
        val uri = runCatching { Uri.parse(url) }.getOrNull() ?: return false
        if (uri.scheme !in setOf("http", "https", "intent", "market") && pkg.isEmpty()) return false
        val intent = Intent(Intent.ACTION_VIEW, uri)
        if (pkg.isNotEmpty()) intent.setPackage(pkg)
        return tryStart(intent) || (pkg.isNotEmpty() && tryStart(Intent(Intent.ACTION_VIEW, uri)))
    }

    /** Envoie un texte à une app (intent SEND), par exemple une demande préremplie pour Claude. */
    @JavascriptInterface
    fun shareText(pkg: String, text: String): Boolean {
        if (pkg.isEmpty()) return false
        val intent = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text).setPackage(pkg)
        if (intent.resolveActivity(pm) == null) return false
        return tryStart(intent)
    }

    /* ---------------- Stockage ---------------- */

    private val prefs by lazy { activity.getSharedPreferences("portal", Context.MODE_PRIVATE) }

    /**
     * Les clés « photo/… » (photos de fond, plusieurs centaines de Ko chacune)
     * vont dans des fichiers à part, pour ne pas alourdir les SharedPreferences.
     */
    private fun fichierPhoto(key: String): java.io.File? {
        if (!key.startsWith("photo/")) return null
        val nom = key.removePrefix("photo/")
        if (!nom.matches(Regex("[A-Za-z0-9_-]{1,64}"))) return null
        return java.io.File(activity.filesDir, "fonds").apply { mkdirs() }.resolve(nom)
    }

    @JavascriptInterface
    fun storageGet(key: String): String? {
        fichierPhoto(key)?.let { return if (it.exists()) it.readText() else null }
        return prefs.getString(key, null)
    }

    @JavascriptInterface
    fun storageSet(key: String, value: String) {
        fichierPhoto(key)?.let { it.writeText(value); return }
        prefs.edit().putString(key, value).apply()
    }

    /**
     * Configuration déposée par le Mac (fichier files/import-config.json, écrit avec
     * `adb exec-in run-as app.portalos.launcher …`) : seul ADB peut l'écrire. Lue une fois, puis supprimée.
     * Sert à envoyer les secrets (adresses iCal, jeton Planning Plus) sans les taper ni les commiter.
     */
    @JavascriptInterface
    fun takeImportConfig(): String? {
        val f = java.io.File(activity.filesDir, "import-config.json")
        if (!f.exists()) return null
        return runCatching { f.readText() }.getOrNull().also { f.delete() }
    }

    /* ---------------- Assistant vocal (Gemini Live) ---------------- */

    @JavascriptInterface
    fun assistantDemarrer(config: String) = activity.runOnUiThread { AssistantVocal.demarrer(activity, config) }

    @JavascriptInterface
    fun assistantArreter() = AssistantVocal.arreter()

    @JavascriptInterface
    fun assistantOutils(reponses: String) = AssistantVocal.reponseOutils(reponses)

    @JavascriptInterface
    fun assistantTexte(texte: String) = AssistantVocal.texte(texte)

    /** Lance une recherche musicale dans une app (Apple Music…) : elle cherche et joue. */
    @JavascriptInterface
    fun playFromSearch(paquet: String, recherche: String): Boolean {
        val intent = Intent(android.provider.MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH)
            .putExtra(android.app.SearchManager.QUERY, recherche)
            .putExtra(android.provider.MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/*")
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (paquet.isNotBlank()) intent.setPackage(paquet)
        return tryStart(intent)
    }

    /* ---------------- Mot de réveil (Vosk, hors ligne) ---------------- */

    @JavascriptInterface
    fun reveilActiver(mots: String) = ReveilVocal.activer(activity, mots)

    @JavascriptInterface
    fun reveilDesactiver() = ReveilVocal.desactiver()

    @JavascriptInterface
    fun reveilEtat(): String = ReveilVocal.etatJson()

    /** Ouvre le mode vocal de l'app Claude (action standard VOICE_COMMAND), sinon l'app. */
    @JavascriptInterface
    fun claudeVocal(): Boolean =
        tryStart(Intent("android.intent.action.VOICE_COMMAND").setPackage("com.anthropic.claude").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) ||
            launchApp("com.anthropic.claude")

    /**
     * Muse (Meta) : son action d'appel est réservée aux partenaires de Meta. Muse est réglée comme assistant
     * du système : on demande à Android de l'afficher par-dessus l'écran (comme un assistant), sinon l'app s'ouvre.
     */
    @JavascriptInterface
    fun museAppel(): Boolean {
        var ok = false
        activity.runOnUiThread {
            // L'overlay de Muse fait tourner l'écran un instant : on fige l'orientation actuelle jusqu'au retour.
            RotationMuse.bloquer(activity)
            AppelMuse.demander()
            ok = runCatching { activity.showAssist(android.os.Bundle()) }.getOrDefault(false)
            Log.i(MainActivity.TAG, "Muse : assistant système ${if (ok) "affiché" else "indisponible"}")
            if (!ok) tryStart(Intent(Intent.ACTION_ASSIST).setPackage("com.facebook.aura").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
        return pm.getLaunchIntentForPackage("com.facebook.aura") != null
    }

    /* ---------------- Bibliothèque de musique (Apple Music) ---------------- */

    /** Parcourt la bibliothèque ; la réponse arrive dans l'évènement « musique-liste » avec le même `demande`. */
    @JavascriptInterface
    fun musiqueParcourir(paquet: String, parent: String, demande: String) = BibliothequeMusique.parcourir(activity, paquet, parent, demande)

    @JavascriptInterface
    fun musiqueJouer(paquet: String, mediaId: String, aleatoire: Boolean) = BibliothequeMusique.jouer(activity, paquet, mediaId, aleatoire)

    @JavascriptInterface
    fun musiqueJouerLien(paquet: String, lien: String, aleatoire: Boolean) = BibliothequeMusique.jouerLien(activity, paquet, lien, aleatoire)

    @JavascriptInterface
    fun musiqueRechercher(paquet: String, recherche: String, type: String, aleatoire: Boolean) =
        BibliothequeMusique.rechercher(activity, paquet, recherche, type, aleatoire)

    /* ---------------- Caméra, présence, surveillance ---------------- */

    @JavascriptInterface
    fun cameraEtat(): String = CameraPortal.etatComplet(activity)

    /** Interrupteur général : coupé, plus rien dans Portal OS n'utilise la caméra. */
    @JavascriptInterface
    fun cameraAutoriser(oui: Boolean) = CameraPortal.autoriser(oui)

    /** Gemini voit ce que montre la caméra (ou plus). */
    @JavascriptInterface
    fun cameraGemini(actif: Boolean) = CameraPortal.gemini(activity, actif)

    @JavascriptInterface
    fun surveillanceActiver(oui: Boolean) = Surveillance.activer(oui)

    @JavascriptInterface
    fun surveillanceCode(code: String): Boolean = Surveillance.choisirCode(code)

    @JavascriptInterface
    fun surveillanceMinutes(minutes: Int) = Surveillance.regler(minutes)

    @JavascriptInterface
    fun surveillanceDebloquer() = Surveillance.debloquer()

    @JavascriptInterface
    fun surveillanceArreter() = Surveillance.fermer("coupée sur le Portal")

    @JavascriptInterface
    fun presenceActiver(oui: Boolean) = Presence.activer(oui)

    @JavascriptInterface
    fun lumiereActiver(oui: Boolean) = Presence.lumiere(oui)

    /* ---------------- Écran de veille : album iCloud ---------------- */

    /** Lance la synchronisation de l'album partagé (en arrière-plan ; évènements « veille-sync » et « veille-photos »). */
    @JavascriptInterface
    fun syncAlbum(lien: String) = AlbumIcloud.synchroniser(activity, lien)

    /** Photos de l'album déjà sur le Portal (JSON). */
    @JavascriptInterface
    fun getAlbumPhotos(): String = AlbumIcloud.liste(activity)

    /** Tous les réglages de Portal OS (hors photos), pour la sauvegarde. */
    @JavascriptInterface
    fun exportStorage(): String = JSONObject().apply {
        prefs.all.forEach { (k, v) -> if (v is String) put(k, v) }
    }.toString()

    /** Remplace tous les réglages par ceux d'une sauvegarde. Les photos importées sont conservées. */
    @JavascriptInterface
    fun importStorage(json: String): Boolean = runCatching {
        val o = JSONObject(json)
        val e = prefs.edit().clear()
        o.keys().forEach { k -> e.putString(k, o.getString(k)) }
        e.commit()
    }.getOrDefault(false)

    /** Écrit un fichier texte dans le dossier Téléchargements (sans autorisation sur Android 10+). */
    @JavascriptInterface
    fun saveDownload(nom: String, contenu: String): Boolean = runCatching {
        val cr = activity.contentResolver
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val valeurs = android.content.ContentValues().apply {
                put(android.provider.MediaStore.Downloads.DISPLAY_NAME, nom)
                put(android.provider.MediaStore.Downloads.MIME_TYPE, "application/json")
            }
            val uri = cr.insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, valeurs) ?: return false
            cr.openOutputStream(uri)?.use { it.write(contenu.toByteArray()) }
        } else {
            @Suppress("DEPRECATION")
            val dossier = android.os.Environment.getExternalStoragePublicDirectory(android.os.Environment.DIRECTORY_DOWNLOADS)
            java.io.File(dossier, nom).writeText(contenu)
        }
        true
    }.getOrDefault(false)

    @JavascriptInterface
    fun storageRemove(key: String) {
        fichierPhoto(key)?.let { it.delete(); return }
        prefs.edit().remove(key).apply()
    }

    /* ---------------- Écran ---------------- */

    /** 0 à 1 ; une valeur négative rend la main au réglage d'Android. */
    @JavascriptInterface
    fun setBrightness(value: Double) = activity.runOnUiThread {
        val attrs = activity.window.attributes
        attrs.screenBrightness =
            if (value < 0) WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE else value.toFloat().coerceIn(0.01f, 1f)
        activity.window.attributes = attrs
    }

    @JavascriptInterface
    fun setOrientation(mode: String) = activity.runOnUiThread {
        activity.requestedOrientation = when (mode) {
            "paysage" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            "portrait" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
            "verrouille" -> ActivityInfo.SCREEN_ORIENTATION_LOCKED
            else -> ActivityInfo.SCREEN_ORIENTATION_FULL_SENSOR
        }
    }

    /* ---------------- Centre de contrôle ---------------- */

    private val audio by lazy { activity.getSystemService(Context.AUDIO_SERVICE) as android.media.AudioManager }

    /** État des réglages rapides : volume, luminosité du système, Wi-Fi, Bluetooth. */
    @JavascriptInterface
    fun getControls(): String = Controles.etat(activity, audio).toString()

    /** Volume de la musique, de 0 à volumeMax. */
    @JavascriptInterface
    fun setVolume(niveau: Int) {
        val max = audio.getStreamMaxVolume(android.media.AudioManager.STREAM_MUSIC)
        audio.setStreamVolume(android.media.AudioManager.STREAM_MUSIC, niveau.coerceIn(0, max), 0)
    }

    /**
     * Luminosité de tout le Portal (0 à 1) si Portal OS a le droit de modifier les réglages
     * (adb shell appops set app.portalos.launcher WRITE_SETTINGS allow) ;
     * sinon, seulement pendant que Portal OS est affiché.
     */
    @JavascriptInterface
    fun setSystemBrightness(valeur: Double) {
        if (Controles.peutEcrire(activity)) {
            val cr = activity.contentResolver
            Settings.System.putInt(cr, Settings.System.SCREEN_BRIGHTNESS_MODE, Settings.System.SCREEN_BRIGHTNESS_MODE_MANUAL)
            Settings.System.putInt(cr, Settings.System.SCREEN_BRIGHTNESS, (valeur.coerceIn(0.0, 1.0) * 255).toInt().coerceAtLeast(1))
            setBrightness(-1.0)
        } else {
            setBrightness(valeur)
        }
    }

    @JavascriptInterface
    fun setBluetooth(actif: Boolean): Boolean = Controles.bluetooth(actif)

    @JavascriptInterface
    fun openWifiPanel(): Boolean =
        (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && tryStart(Intent(Settings.Panel.ACTION_WIFI)))
            || tryStart(Intent(Settings.ACTION_WIFI_SETTINGS))

    @JavascriptInterface
    fun openBluetoothSettings(): Boolean = tryStart(Intent(Settings.ACTION_BLUETOOTH_SETTINGS))

    /* ---------------- Routines ---------------- */

    @JavascriptInterface
    fun scheduleRoutines(json: String) = Planificateur.enregistrer(activity, json)

    /* ---------------- Lecture en cours ---------------- */

    @JavascriptInterface
    fun getMedia(): String = LectureEnCours.etatJson()

    @JavascriptInterface
    fun mediaCommand(cmd: String, arg: Double): Boolean = LectureEnCours.commande(cmd, arg.toLong())

    @JavascriptInterface
    fun openNotificationAccess(): Boolean = tryStart(Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS"))

    /* ---------------- Réseau ---------------- */

    private val reseau = Executors.newFixedThreadPool(3)

    fun fermer() = reseau.shutdown()

    /* ---------------- Télécommande (page web sur l'iPhone) ---------------- */

    /** Adresse, appareils associés, nombre de connectés : pour les Réglages. */
    @JavascriptInterface
    fun telecommandeInfos(): String = Telecommande.infosJson(activity)

    /** Clé de la caméra pour le QR code affiché (vide sans association ouverte). Elle ne passe jamais par le réseau. */
    @JavascriptInterface
    fun telecommandeCle(): String = Telecommande.cleEnAttente()

    /** Ouvre (ou ferme) l'association d'un téléphone. Renvoie le code à 6 chiffres, vide si fermée. */
    @JavascriptInterface
    fun telecommandeAssocier(ouvert: Boolean): String = Telecommande.associer(ouvert)

    @JavascriptInterface
    fun telecommandeActiver(active: Boolean) = Telecommande.activer(active)

    /** Oublie un téléphone (son identifiant), ou tous si `id` est vide. */
    @JavascriptInterface
    fun telecommandeOublier(id: String) = Telecommande.oublier(id)

    /** L'interface publie son état (écran affiché, thème, playlists…) pour les télécommandes. */
    @JavascriptInterface
    fun telecommandeEtat(json: String) = Telecommande.etatWeb(json)

    /** Résultat d'une action demandée par une télécommande. */
    @JavascriptInterface
    fun telecommandeReponse(id: String, json: String) = Telecommande.reponseWeb(id, json)

    /**
     * Requête HTTP faite côté natif, sans contrainte CORS (agenda iCal, AnkiConnect…).
     * La réponse revient par window.__portal.resolve(id, {status, body}).
     */
    @JavascriptInterface
    fun httpRequest(id: String, method: String, url: String, headers: String, body: String) {
        if (!reseau.isShutdown) reseau.execute {
            val resultat = JSONObject()
            try {
                val u = URL(url)
                require(u.protocol == "http" || u.protocol == "https") { "Protocole refusé" }
                val c = u.openConnection() as HttpURLConnection
                c.requestMethod = method
                c.connectTimeout = 10_000
                c.readTimeout = 20_000
                c.setRequestProperty("User-Agent", "PortalOS/0.1 (launcher personnel)")
                val h = JSONObject(headers.ifEmpty { "{}" })
                h.keys().forEach { c.setRequestProperty(it, h.getString(it)) }
                if (method != "GET" && method != "HEAD") {
                    c.doOutput = true
                    c.outputStream.use { it.write(body.toByteArray()) }
                }
                val code = c.responseCode
                val flux = if (code >= 400) c.errorStream else c.inputStream
                resultat.put("status", code)
                resultat.put("body", flux?.bufferedReader()?.use { it.readText() } ?: "")
                c.disconnect()
            } catch (t: Throwable) {
                resultat.put("status", 0)
                resultat.put("body", t.message ?: t.toString())
            }
            EvenementsWeb.resoudre(id, resultat.toString())
        }
    }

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
