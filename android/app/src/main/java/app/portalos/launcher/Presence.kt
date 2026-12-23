package app.portalos.launcher

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import org.json.JSONObject

/**
 * « Quelqu'un est là » : le service caméra de Meta l'écrit dans le journal du système toutes les 30 s.
 * On lit cette ligne, et rien d'autre : Portal OS n'ouvre pas la caméra pour ça et ne voit aucune image.
 * Autorisation à donner une fois : adb shell pm grant app.portalos.launcher android.permission.READ_LOGS
 *
 * Et le capteur de lumière, pour la luminosité (sans rapport avec la caméra).
 */
object Presence {
    private const val TAG = "PortalOS-Presence"
    private const val ETIQUETTE = "aloha.CameraServiceController"
    private const val LIGNE = "Notify people presence"

    private var ctx: Context? = null
    @Volatile private var voulue = false
    @Volatile private var lecture: Process? = null
    @Volatile private var dernier = 0L
    private val principal = Handler(Looper.getMainLooper())

    fun attacher(c: Context) {
        ctx = c.applicationContext
    }

    fun activer(oui: Boolean) {
        voulue = oui
        actualiser()
    }

    private fun permise() = ctx?.checkSelfPermission(Manifest.permission.READ_LOGS) == PackageManager.PERMISSION_GRANTED

    /** L'interrupteur général de la caméra coupe aussi la présence. */
    @Synchronized
    fun actualiser() {
        val marche = voulue && permise() && CameraPortal.autorisee()
        if (marche && lecture == null) lire()
        else if (!marche) {
            lecture?.destroy()
            lecture = null
        }
    }

    private fun lire() {
        val p = try {
            ProcessBuilder("logcat", "-v", "epoch", "-T", "1", "-s", "$ETIQUETTE:I").redirectErrorStream(true).start()
        } catch (e: Exception) {
            Log.w(TAG, "Journal illisible", e)
            return
        }
        lecture = p
        Thread {
            runCatching {
                p.inputStream.bufferedReader().forEachLine { l ->
                    if (LIGNE !in l) return@forEachLine
                    val quand = l.trim().substringBefore(' ').toDoubleOrNull()?.let { (it * 1000).toLong() } ?: System.currentTimeMillis()
                    // Une vieille ligne relue au démarrage ne veut pas dire que quelqu'un est là maintenant.
                    if (System.currentTimeMillis() - quand > 60_000) return@forEachLine
                    dernier = quand
                    EvenementsWeb.emettre("presence", etat().toString())
                }
            }
            // Le journal s'est fermé tout seul : on le rouvre un peu plus tard.
            if (lecture === p) {
                lecture = null
                principal.postDelayed({ actualiser() }, 10_000)
            }
        }.apply { name = "presence"; isDaemon = true; start() }
    }

    /** La caméra vient d'être rendue au service de Meta, qui met un moment à la reprendre : on ne conclut pas à une absence. */
    fun cameraRendue() {
        if (voulue) EvenementsWeb.emettre("presence", etat().put("camera", true).toString())
    }

    fun etat(): JSONObject = JSONObject().put("active", lecture != null).put("permise", permise()).put("dernier", dernier)

    /* ---------------- Capteur de lumière ---------------- */

    private var ecouteur: SensorEventListener? = null

    fun lumiere(oui: Boolean) {
        val sm = ctx?.getSystemService(Context.SENSOR_SERVICE) as? SensorManager ?: return
        ecouteur?.let { sm.unregisterListener(it) }
        ecouteur = null
        if (!oui) return
        val capteur = sm.getDefaultSensor(Sensor.TYPE_LIGHT) ?: return
        val e = object : SensorEventListener {
            private var lisse = -1f
            private var envoye = 0L
            override fun onSensorChanged(ev: SensorEvent) {
                val lux = ev.values.firstOrNull() ?: return
                lisse = if (lisse < 0) lux else lisse + (lux - lisse) * 0.2f
                val t = SystemClock.elapsedRealtime()
                if (t - envoye < 3_000) return
                envoye = t
                EvenementsWeb.emettre("lumiere", lisse.toString())
            }

            override fun onAccuracyChanged(s: Sensor?, a: Int) {}
        }
        if (sm.registerListener(e, capteur, SensorManager.SENSOR_DELAY_NORMAL)) ecouteur = e
    }
}
