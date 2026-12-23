package app.portalos.launcher

import android.annotation.SuppressLint
import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.IntentFilter
import android.content.pm.ApplicationInfo
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.net.Uri
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject

/**
 * Activité HOME de Portal OS : plein écran immersif, écran toujours allumé,
 * interface web locale servie par WebViewAssetLoader (origine https : contexte sécurisé).
 */
class MainActivity : Activity() {

    private lateinit var webView: WebView
    private lateinit var bridge: PortalBridge
    private var dejaAuPremierPlan = false
    private var choixFichier: ValueCallback<Array<Uri>>? = null

    /** Installation ou suppression d'une app : la grille Apps se met à jour. */
    private val surPaquets = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) = EvenementsWeb.emettre("apps", "{}")
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        if (isDebuggable()) WebView.setWebContentsDebuggingEnabled(true)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            // Photos de l'album iCloud, converties en JPEG dans files/veille/.
            .addPathHandler("/veille/", WebViewAssetLoader.InternalStoragePathHandler(this, AlbumIcloud.dossier(this)))
            .build()

        bridge = PortalBridge(this)
        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            settings.allowContentAccess = true // photos choisies dans le sélecteur (content://)
            settings.textZoom = 100
            setBackgroundColor(0xFF1B2230.toInt())
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    assetLoader.shouldInterceptRequest(request.url)

                override fun onPageFinished(view: WebView, url: String) {
                    EvenementsWeb.pageChargee()
                }

                /** L'interface reste sur ses propres pages : un site extérieur chargé ici aurait accès au pont natif. */
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    if (!request.isForMainFrame || request.url.host == "appassets.androidplatform.net") return false
                    bridge.openUrl(request.url.toString(), "")
                    return true
                }

                /** Mémoire saturée : Android tue le moteur d'affichage. On le relance au lieu de planter. */
                override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
                    Log.w(TAG, "Moteur web arrêté (plantage : ${detail.didCrash()}) : redémarrage de l'interface")
                    EvenementsWeb.detacher(view)
                    (view.parent as? android.view.ViewGroup)?.removeView(view)
                    recreate()
                    return true
                }
            }
            // <input type="file"> : choix d'une photo de fond dans le sélecteur d'Android.
            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    view: WebView,
                    callback: ValueCallback<Array<Uri>>,
                    params: FileChooserParams,
                ): Boolean {
                    choixFichier?.onReceiveValue(null)
                    choixFichier = callback
                    // Photos par défaut ; fichier de sauvegarde quand la page demande du JSON.
                    val json = params.acceptTypes.any { it.contains("json") }
                    val intent = Intent(Intent.ACTION_GET_CONTENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(if (json) "*/*" else "image/*")
                        .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.mode == FileChooserParams.MODE_OPEN_MULTIPLE)
                    return try {
                        @Suppress("DEPRECATION")
                        startActivityForResult(Intent.createChooser(intent, if (json) "Choisir la sauvegarde" else "Choisir une photo"), CHOIX_PHOTO)
                        true
                    } catch (e: Exception) {
                        Log.w(TAG, "Aucun sélecteur de fichiers", e)
                        choixFichier = null
                        false
                    }
                }
            }
            addJavascriptInterface(bridge, "PortalNative")
        }
        EvenementsWeb.attacher(webView)
        setContentView(webView)
        webView.loadUrl(START_URL)

        val filtre = IntentFilter().apply {
            addAction(Intent.ACTION_PACKAGE_ADDED)
            addAction(Intent.ACTION_PACKAGE_REMOVED)
            addAction(Intent.ACTION_PACKAGE_CHANGED)
            addDataScheme("package")
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) registerReceiver(surPaquets, filtre, RECEIVER_EXPORTED)
        else registerReceiver(surPaquets, filtre)
        // Volume (boutons physiques), Wi-Fi, Bluetooth : le centre de contrôle se met à jour.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) registerReceiver(Controles.recepteur, Controles.filtre(), RECEIVER_EXPORTED)
        else registerReceiver(Controles.recepteur, Controles.filtre())

        LectureEnCours.demarrer(this)
        CameraPortal.attacher(this)
        Surveillance.attacher(this)
        Presence.attacher(this)
        Telecommande.attacher(this, bridge)
        traiter(intent)

        // Le script de recette lit ce journal : adb logcat -d -s PortalOS
        Log.i(TAG, "DIAG " + bridge.getDeviceInfo())
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        traiter(intent)
    }

    /**
     * - bouton Accueil d'Android alors que Portal OS est déjà affiché → retour à l'accueil web ;
     * - alarme de routine → exécution côté web ;
     * - extra « ecran » → ouvre un écran (tests de recette, raccourcis).
     */
    private fun traiter(intent: Intent) {
        intent.getStringExtra(Planificateur.EXTRA_ROUTINE)?.let {
            EvenementsWeb.emettre("routine", JSONObject().put("id", it).toString())
        }
        intent.getStringExtra("ecran")?.let { EvenementsWeb.emettre("ecran", it) }
        if (intent.hasExtra("nuit")) EvenementsWeb.emettre("nuit", intent.getBooleanExtra("nuit", false).toString())
        // Version de débogage seulement : exécuter du JavaScript depuis le Mac (adb shell am start … --es js "…"),
        // pour tester sans toucher l'écran. Le résultat est écrit dans le journal (étiquette PortalOS-JS).
        // Fermé par défaut, sinon n'importe quelle app installée pourrait s'en servir :
        // adb shell settings put global portalos_js 1 (seul ADB peut écrire ce réglage).
        if (isDebuggable() && intent.hasExtra("js") && android.provider.Settings.Global.getInt(contentResolver, "portalos_js", 0) == 1) {
            webView.evaluateJavascript(intent.getStringExtra("js") ?: "") { Log.i("PortalOS-JS", it ?: "null") }
        }
        if (intent.hasCategory(Intent.CATEGORY_HOME) && dejaAuPremierPlan) EvenementsWeb.emettre("accueil", "{}")
    }

    override fun onResume() {
        super.onResume()
        dejaAuPremierPlan = true
        LectureEnCours.demarrer(this)
        BulleRetour.cacher(this)
        AssistantFlottant.portalOsVisible = true
        // Retour dans Portal OS (après un appel Muse, par exemple) : le mot de réveil reprend l'écoute.
        ReveilVocal.reprendre()
        RotationMuse.liberer(this)
    }

    override fun onPause() {
        dejaAuPremierPlan = false
        AssistantFlottant.portalOsVisible = false
        super.onPause()
    }

    /**
     * Portal OS passe derrière une autre app (Apple Music, Netflix…) : la bulle de retour s'affiche,
     * pour revenir d'un toucher même quand la barre du Portal est masquée. Pas quand l'écran s'éteint.
     */
    override fun onStop() {
        super.onStop()
        val ecranAllume = (getSystemService(POWER_SERVICE) as android.os.PowerManager).isInteractive
        if (ecranAllume && !isFinishing && !isChangingConfigurations) BulleRetour.montrer(this)
        // L'app AirPlay passe au premier plan toute seule quand l'iPhone envoie de la musique : si elle ne fait
        // que jouer du son (pas de recopie vidéo), on revient dans Portal OS (la musique continue).
        android.os.Handler(mainLooper).postDelayed({ revenirSiAirplayAudio() }, 1500)
    }

    private fun appAuPremierPlan(): String? = runCatching {
        val usm = getSystemService(USAGE_STATS_SERVICE) as android.app.usage.UsageStatsManager
        val fin = System.currentTimeMillis()
        val evts = usm.queryEvents(fin - 10_000, fin)
        val e = android.app.usage.UsageEvents.Event()
        var dernier: String? = null
        while (evts.hasNextEvent()) {
            evts.getNextEvent(e)
            if (e.eventType == android.app.usage.UsageEvents.Event.MOVE_TO_FOREGROUND) dernier = e.packageName
        }
        dernier
    }.getOrNull()

    private fun revenirSiAirplayAudio() {
        if (dejaAuPremierPlan) return
        if (System.currentTimeMillis() - ouvertureVolontaire < 5000) return // Naïm a ouvert l'app lui-même
        if (appAuPremierPlan() != PAQUET_AIRPLAY) return
        val musique = LectureEnCours.paquetEnLecture() == PAQUET_AIRPLAY
        if (!musique) return // Recopie d'écran ou vidéo : l'app AirPlay doit rester devant.
        Log.i(TAG, "AirPlay s'est ouvert tout seul pour de la musique : retour dans Portal OS")
        startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT))
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) enterImmersive()
    }

    @Suppress("DEPRECATION")
    private fun enterImmersive() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let {
                it.hide(WindowInsets.Type.systemBars())
                it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            window.decorView.systemUiVisibility = (
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_FULLSCREEN
                )
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode != CHOIX_PHOTO) return super.onActivityResult(requestCode, resultCode, data)
        val uris = mutableListOf<Uri>()
        if (resultCode == RESULT_OK && data != null) {
            data.clipData?.let { c -> for (i in 0 until c.itemCount) uris += c.getItemAt(i).uri }
            if (uris.isEmpty()) data.data?.let { uris += it }
        }
        choixFichier?.onReceiveValue(if (uris.isEmpty()) null else uris.toTypedArray())
        choixFichier = null
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        if (CameraPortal.permission(requestCode, grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED)) return
        if (AssistantVocal.permission(requestCode, grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED)) return
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
    }

    /** Un launcher ne se ferme pas sur « retour » : on revient à l'accueil web. */
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        EvenementsWeb.emettre("accueil", "{}")
    }

    private fun isDebuggable(): Boolean = (applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0

    override fun onDestroy() {
        runCatching { unregisterReceiver(surPaquets) }
        runCatching { unregisterReceiver(Controles.recepteur) }
        AssistantVocal.arreter(silencieux = true)
        Telecommande.detacher(bridge)
        bridge.fermer()
        EvenementsWeb.detacher(webView)
        runCatching { webView.destroy() }
        super.onDestroy()
    }

    companion object {
        const val TAG = "PortalOS"
        const val PAQUET_AIRPLAY = "io.github.jqssun.airplay"
        /** Heure de la dernière app ouverte depuis Portal OS (on ne la referme pas). */
        @Volatile var ouvertureVolontaire = 0L
        private const val CHOIX_PHOTO = 41
        const val START_URL = "https://appassets.androidplatform.net/assets/web/index.html"
    }
}
