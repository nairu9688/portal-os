package app.portalos.launcher

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageFormat
import android.graphics.Matrix
import android.graphics.Rect
import android.graphics.YuvImage
import android.hardware.camera2.CameraCaptureSession
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraDevice
import android.hardware.camera2.CameraManager
import android.hardware.camera2.CaptureRequest
import android.media.Image
import android.media.ImageReader
import android.os.Handler
import android.os.HandlerThread
import android.os.SystemClock
import android.util.Base64
import android.util.Log
import android.util.Range
import android.view.Surface
import android.view.WindowManager
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream

/**
 * Le seul endroit de Portal OS qui ouvre la caméra. Règles, dans cet ordre :
 *  1. l'interrupteur général (« Caméra autorisée ») doit être allumé ; le couper ferme tout, tout de suite ;
 *  2. un seul usage à la fois : Gemini, ou la surveillance ;
 *  3. le témoin doit être affiché à l'écran AVANT l'ouverture, sinon la caméra ne s'ouvre pas ;
 *  4. chaque usage est noté dans l'historique (début, fin, téléphone).
 * Aucune image n'est enregistrée sur le Portal.
 */
object CameraPortal {
    enum class Usage { GEMINI, SURVEILLANCE }

    private const val TAG = "PortalOS-Camera"
    const val PERMISSION = 62
    private const val LARGEUR = 1280
    private const val HAUTEUR = 720

    private var ctx: Context? = null
    private var fil: HandlerThread? = null
    private var main: Handler? = null
    private var appareil: CameraDevice? = null
    private var session: CameraCaptureSession? = null
    private var lecteur: ImageReader? = null

    @Volatile var usage: Usage? = null
        private set
    /** Vrai une fois la première image reçue. */
    @Volatile var enDirect = false
        private set
    /** Change à chaque ouverture : les rappels d'une ouverture précédente sont ignorés. */
    @Volatile private var tour = 0
    private var debut = 0L
    private var qui = ""

    private val prefs get() = ctx!!.getSharedPreferences("camera", Context.MODE_PRIVATE)

    fun attacher(c: Context) {
        ctx = c.applicationContext
    }

    /* ---------------- Interrupteur général ---------------- */

    fun autorisee(): Boolean = ctx != null && prefs.getBoolean("autorisee", true)

    /** Coupé : tout s'arrête immédiatement (Gemini, surveillance, présence). */
    fun autoriser(oui: Boolean) {
        prefs.edit().putBoolean("autorisee", oui).commit()
        if (!oui) {
            Surveillance.fermer("caméra coupée")
            fermer(null)
        }
        Presence.actualiser()
        publier()
    }

    /* ---------------- Ouverture et fermeture ---------------- */

    /**
     * Ouvre la caméra. `surImage(jpeg, apercu)` reçoit au plus `ips` images par seconde.
     * Renvoie null si tout va bien, sinon la raison du refus.
     */
    @Synchronized
    fun ouvrir(u: Usage, pour: String, ips: Int, surImage: (ByteArray) -> Unit, surFin: (String) -> Unit): String? {
        val c = ctx ?: return "Portal OS n'est pas prêt"
        if (!autorisee()) return "La caméra est coupée. Réactive-la dans les Réglages du Portal."
        usage?.let { return if (it == u) null else if (it == Usage.GEMINI) "Gemini utilise déjà la caméra" else "La surveillance utilise déjà la caméra" }
        if (c.checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) return "Caméra non autorisée par Android"
        // Pas de témoin, pas de caméra.
        if (!TemoinCamera.montrer(c, u, pour)) return "Le témoin de caméra ne peut pas s'afficher"
        usage = u
        qui = pour
        debut = System.currentTimeMillis()
        enDirect = false
        val t = ++tour
        val f = HandlerThread("camera").apply { start() }
        fil = f
        val h = Handler(f.looper)
        main = h
        val echec = { raison: String ->
            Log.w(TAG, "Caméra : $raison")
            if (t == tour) {
                fermer(u)
                surFin(raison)
            }
        }
        h.post {
            try {
                demarrer(c, t, h, ips, surImage, echec)
            } catch (e: Exception) {
                echec("La caméra ne s'ouvre pas (${e.message ?: e.javaClass.simpleName})")
            }
        }
        // Rien reçu au bout de 8 s : on n'insiste pas.
        h.postDelayed({ if (t == tour && !enDirect) echec("La caméra ne répond pas. Le cache du Portal est peut-être fermé.") }, 8_000)
        publier()
        return null
    }

    @SuppressLint("MissingPermission")
    private fun demarrer(c: Context, t: Int, h: Handler, ips: Int, surImage: (ByteArray) -> Unit, echec: (String) -> Unit) {
        val cm = c.getSystemService(Context.CAMERA_SERVICE) as CameraManager
        // Le vrai capteur est celui qui a la plus grande définition (l'autre est la caméra virtuelle de Meta).
        val id = cm.cameraIdList.maxByOrNull { i ->
            cm.getCameraCharacteristics(i).get(CameraCharacteristics.SENSOR_INFO_PIXEL_ARRAY_SIZE)?.let { it.width.toLong() * it.height } ?: 0L
        } ?: return echec("Aucune caméra")
        val infos = cm.getCameraCharacteristics(id)
        val capteur = infos.get(CameraCharacteristics.SENSOR_ORIENTATION) ?: 0
        val cadences = infos.get(CameraCharacteristics.CONTROL_AE_AVAILABLE_TARGET_FPS_RANGES)
        val l = ImageReader.newInstance(LARGEUR, HAUTEUR, ImageFormat.YUV_420_888, 2)
        lecteur = l
        val intervalle = 1000L / ips
        var derniere = 0L
        l.setOnImageAvailableListener({ r ->
            val image = r.acquireLatestImage() ?: return@setOnImageAvailableListener
            try {
                val maintenant = SystemClock.elapsedRealtime()
                if (t != tour || maintenant - derniere < intervalle) return@setOnImageAvailableListener
                derniere = maintenant
                val jpeg = tourner(jpeg(image, 1, 78), rotation(c, capteur))
                if (!enDirect) {
                    enDirect = true
                    publier()
                }
                surImage(jpeg)
            } catch (e: Exception) {
                Log.w(TAG, "Image ignorée", e)
            } finally {
                image.close()
            }
        }, h)
        cm.openCamera(id, object : CameraDevice.StateCallback() {
            override fun onOpened(d: CameraDevice) {
                if (t != tour) return d.close()
                appareil = d
                @Suppress("DEPRECATION")
                d.createCaptureSession(listOf(l.surface), object : CameraCaptureSession.StateCallback() {
                    override fun onConfigured(s: CameraCaptureSession) {
                        if (t != tour) return s.close()
                        session = s
                        val req = d.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW).apply {
                            addTarget(l.surface)
                            // La plage la plus basse : moins de travail, et plus de lumière par image le soir.
                            cadences?.minByOrNull { it.lower * 100 + it.upper }?.let { set(CaptureRequest.CONTROL_AE_TARGET_FPS_RANGE, Range(it.lower, it.upper)) }
                        }
                        runCatching { s.setRepeatingRequest(req.build(), null, h) }.onFailure { echec("La caméra a refusé de démarrer") }
                    }

                    override fun onConfigureFailed(s: CameraCaptureSession) = echec("La caméra a refusé de démarrer")
                }, h)
            }

            override fun onDisconnected(d: CameraDevice) {
                d.close()
                echec("Une autre app a pris la caméra")
            }

            override fun onError(d: CameraDevice, erreur: Int) {
                d.close()
                echec(if (erreur == ERROR_CAMERA_DISABLED) "La caméra est désactivée sur le Portal" else "Erreur de la caméra ($erreur)")
            }
        }, h)
    }

    /** Ferme la caméra. `u` : seulement si c'est cet usage qui la tient ; null : dans tous les cas. */
    @Synchronized
    fun fermer(u: Usage?) {
        val actuel = usage ?: return
        if (u != null && u != actuel) return
        tour++
        usage = null
        enDirect = false
        runCatching { session?.close() }
        runCatching { appareil?.close() }
        val l = lecteur
        val f = fil
        session = null
        appareil = null
        lecteur = null
        fil = null
        main?.post { runCatching { l?.close() }; f?.quitSafely() }
        main = null
        TemoinCamera.cacher()
        noter(actuel)
        Presence.cameraRendue()
        publier()
    }

    /* ---------------- Images ---------------- */

    /** Convertit en JPEG, en gardant un point sur `pas`. */
    private fun jpeg(image: Image, pas: Int, qualite: Int): ByteArray {
        val l = image.width / pas
        val h = image.height / pas
        val nv21 = ByteArray(l * h * 3 / 2)
        val y = image.planes[0]
        val ligne = ByteArray(y.rowStride)
        for (j in 0 until h) {
            y.buffer.position(j * pas * y.rowStride)
            y.buffer.get(ligne, 0, minOf(ligne.size, y.buffer.remaining()))
            if (pas == 1) System.arraycopy(ligne, 0, nv21, j * l, l) else for (i in 0 until l) nv21[j * l + i] = ligne[i * pas]
        }
        val u = image.planes[1]
        val v = image.planes[2]
        val lu = ByteArray(u.rowStride)
        val lv = ByteArray(v.rowStride)
        var k = l * h
        for (j in 0 until h / 2) {
            u.buffer.position(j * pas * u.rowStride)
            u.buffer.get(lu, 0, minOf(lu.size, u.buffer.remaining()))
            v.buffer.position(j * pas * v.rowStride)
            v.buffer.get(lv, 0, minOf(lv.size, v.buffer.remaining()))
            for (i in 0 until l / 2) {
                nv21[k++] = lv[i * pas * v.pixelStride]
                nv21[k++] = lu[i * pas * u.pixelStride]
            }
        }
        val sortie = ByteArrayOutputStream(96 * 1024)
        YuvImage(nv21, ImageFormat.NV21, l, h, null).compressToJpeg(Rect(0, 0, l, h), qualite, sortie)
        return sortie.toByteArray()
    }

    /** Degrés à appliquer pour que l'image soit droite, selon la position du Portal (caméra frontale). */
    private fun rotation(c: Context, capteur: Int): Int {
        @Suppress("DEPRECATION")
        val ecran = when ((c.getSystemService(Context.WINDOW_SERVICE) as WindowManager).defaultDisplay.rotation) {
            Surface.ROTATION_90 -> 90
            Surface.ROTATION_180 -> 180
            Surface.ROTATION_270 -> 270
            else -> 0
        }
        return (capteur + ecran) % 360
    }

    private fun tourner(jpeg: ByteArray, degres: Int): ByteArray {
        if (degres == 0) return jpeg
        val b = BitmapFactory.decodeByteArray(jpeg, 0, jpeg.size) ?: return jpeg
        val droit = Bitmap.createBitmap(b, 0, 0, b.width, b.height, Matrix().apply { postRotate(degres.toFloat()) }, false)
        val sortie = ByteArrayOutputStream(jpeg.size)
        droit.compress(Bitmap.CompressFormat.JPEG, 78, sortie)
        b.recycle()
        droit.recycle()
        return sortie.toByteArray()
    }

    /* ---------------- Gemini : voir ce que Naïm montre ---------------- */

    @Volatile private var permissionPour: Activity? = null

    /** Allume ou éteint la vidéo de Gemini (bouton, ou « regarde ça »). La conversation doit être en cours. */
    fun gemini(activity: Activity, actif: Boolean) {
        if (!actif) return fermer(Usage.GEMINI)
        if (!AssistantVocal.actif()) return refuser("Gemini n'est pas lancé")
        if (autorisee() && activity.checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            permissionPour = activity
            activity.runOnUiThread { activity.requestPermissions(arrayOf(Manifest.permission.CAMERA), PERMISSION) }
            return
        }
        var envoyee = 0L
        ouvrir(Usage.GEMINI, "Gemini", 4, { jpeg ->
            // Aperçu fluide à l'écran, une image par seconde pour Gemini (ce qu'il sait traiter).
            EvenementsWeb.emettre("camera-image", Base64.encodeToString(jpeg, Base64.NO_WRAP))
            val maintenant = SystemClock.elapsedRealtime()
            if (maintenant - envoyee >= 1000 && AssistantVocal.image(jpeg)) envoyee = maintenant
        }, { refuser(it) })?.let { refuser(it) }
    }

    fun permission(requestCode: Int, accorde: Boolean): Boolean {
        if (requestCode != PERMISSION) return false
        val a = permissionPour ?: return true
        permissionPour = null
        if (accorde) gemini(a, true) else refuser("Caméra refusée : autorise-la dans les réglages d'Android")
        return true
    }

    private fun refuser(raison: String) {
        EvenementsWeb.emettre("camera-erreur", raison)
        publier()
    }

    /* ---------------- Historique et état ---------------- */

    private fun noter(u: Usage) {
        runCatching {
            val l = JSONArray(prefs.getString("historique", "[]"))
            val garde = JSONArray()
            garde.put(JSONObject().put("usage", u.name.lowercase()).put("qui", qui).put("debut", debut).put("fin", System.currentTimeMillis()))
            for (i in 0 until minOf(l.length(), 49)) garde.put(l.get(i))
            prefs.edit().putString("historique", garde.toString()).apply()
        }
    }

    fun etat(): JSONObject = JSONObject()
        .put("autorisee", autorisee())
        .put("usage", usage?.name?.lowercase() ?: JSONObject.NULL)
        .put("enDirect", enDirect)
        .put("surveillance", Surveillance.etat())

    fun etatComplet(c: Context): String {
        if (ctx == null) attacher(c)
        return etat()
            .put("historique", runCatching { JSONArray(prefs.getString("historique", "[]")) }.getOrDefault(JSONArray()))
            .put("presence", Presence.etat())
            .toString()
    }

    fun publier() {
        val e = etat()
        EvenementsWeb.emettre("camera", e.toString())
        Telecommande.etatCamera()
    }
}
