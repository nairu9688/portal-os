package app.portalos.launcher

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import org.vosk.Model
import org.vosk.Recognizer
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import java.util.zip.ZipInputStream

/**
 * Mot de réveil sur l'appareil, hors ligne : Vosk (modèle français, 42 Mo, téléchargé une fois) n'écoute
 * qu'un mot, « gemini ». Quand il l'entend, l'interface ouvre l'assistant. Rien ne quitte le Portal.
 * L'écoute s'arrête pendant une conversation (le micro est alors à l'assistant) et reprend ensuite.
 */
object ReveilVocal {
    private const val TAG = "PortalOS-Reveil"
    private const val MODELE_URL = "https://alphacephei.com/vosk/models/vosk-model-small-fr-0.22.zip"
    private const val MODELE_DOSSIER = "vosk-model-small-fr-0.22"

    private val tache = Executors.newSingleThreadExecutor()
    private var modele: Model? = null
    @Volatile private var actif = false
    @Volatile private var ecoute = false
    private var mots: List<String> = listOf("gemini")
    private var appCtx: Context? = null
    private var etat = "arrete"
    /** Après le mot de réveil : on continue d'enregistrer la suite de la phrase pour l'assistant. */
    @Volatile private var capture = false
    private val suite = java.io.ByteArrayOutputStream()
    private val finEcoute = java.util.concurrent.Semaphore(0)

    private fun emettre(e: String, extra: JSONObject = JSONObject()) {
        etat = e
        EvenementsWeb.emettre("reveil", extra.put("etat", e).toString())
    }

    fun etatJson(): String = JSONObject().put("etat", etat).put("actif", actif).toString()

    /** Active le mot de réveil (`motsJson` : ["gemini"]). Télécharge le modèle la première fois. */
    fun activer(ctx: Context, motsJson: String) {
        appCtx = ctx.applicationContext
        mots = runCatching { JSONArray(motsJson).let { a -> (0 until a.length()).map { a.getString(it).lowercase() } } }.getOrNull()?.filter { it.isNotBlank() }
            ?.ifEmpty { null } ?: listOf("gemini")
        actif = true
        tache.execute {
            try {
                if (modele == null) modele = Model(preparerModele(appCtx!!).absolutePath)
                demarrerEcoute()
            } catch (t: Throwable) {
                Log.w(TAG, "Mot de réveil indisponible", t)
                emettre("erreur", JSONObject().put("message", t.message ?: "Modèle indisponible"))
            }
        }
    }

    fun desactiver() {
        actif = false
        ecoute = false
        emettre("arrete")
    }

    /**
     * L'assistant prend le micro : l'écoute s'arrête, et on lui remet ce qui a été dit depuis le mot de réveil
     * (vide si l'assistant a été ouvert d'un toucher).
     */
    fun remettreMicro(): ByteArray {
        val enCours = ecoute
        finEcoute.drainPermits()
        ecoute = false
        if (enCours) finEcoute.tryAcquire(600, java.util.concurrent.TimeUnit.MILLISECONDS)
        return synchronized(suite) { suite.toByteArray().also { suite.reset() } }
    }

    /** Reprise après la conversation. */
    fun reprendre() {
        if (!actif || modele == null) return
        tache.execute { demarrerEcoute() }
    }

    private fun preparerModele(ctx: Context): File {
        val dossier = File(ctx.filesDir, MODELE_DOSSIER)
        if (File(dossier, "am/final.mdl").exists()) return dossier
        emettre("telechargement", JSONObject().put("progression", 0))
        val zip = File(ctx.cacheDir, "vosk-fr.zip")
        val c = URL(MODELE_URL).openConnection() as HttpURLConnection
        c.connectTimeout = 20000
        c.readTimeout = 60000
        val total = c.contentLengthLong.coerceAtLeast(1)
        c.inputStream.use { entree ->
            zip.outputStream().use { sortie ->
                val tampon = ByteArray(64 * 1024)
                var lu = 0L
                var dernier = 0
                while (true) {
                    val n = entree.read(tampon)
                    if (n < 0) break
                    sortie.write(tampon, 0, n)
                    lu += n
                    val pct = (lu * 100 / total).toInt()
                    if (pct >= dernier + 5) {
                        dernier = pct
                        emettre("telechargement", JSONObject().put("progression", pct))
                    }
                }
            }
        }
        ZipInputStream(zip.inputStream()).use { z ->
            while (true) {
                val e = z.nextEntry ?: break
                val f = File(ctx.filesDir, e.name)
                if (!f.canonicalPath.startsWith(ctx.filesDir.canonicalPath)) continue
                if (e.isDirectory) f.mkdirs() else {
                    f.parentFile?.mkdirs()
                    f.outputStream().use { z.copyTo(it) }
                }
            }
        }
        zip.delete()
        return dossier
    }

    @SuppressLint("MissingPermission")
    private fun demarrerEcoute() {
        val ctx = appCtx ?: return
        if (!actif || ecoute || AssistantVocal.actif()) return
        if (ctx.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            emettre("erreur", JSONObject().put("message", "Micro non autorisé"))
            return
        }
        val m = modele ?: return
        val grammaire = JSONArray(mots + "[unk]").toString()
        val rec = Recognizer(m, 16000f, grammaire)
        val taille = maxOf(AudioRecord.getMinBufferSize(16000, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT), 4096)
        val micro = AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, 16000, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, taille * 2)
        if (micro.state != AudioRecord.STATE_INITIALIZED) {
            emettre("erreur", JSONObject().put("message", "Micro occupé"))
            micro.release()
            rec.close()
            return
        }
        ecoute = true
        micro.startRecording()
        emettre("ecoute")
        val tampon = ByteArray(3200) // 100 ms
        synchronized(suite) { suite.reset() }
        capture = false
        try {
            while (ecoute && actif) {
                val n = micro.read(tampon, 0, tampon.size)
                if (n <= 0) continue
                if (capture) {
                    // La suite de la phrase (« …quelle heure est-il ? ») est gardée pour l'assistant (10 s au plus).
                    synchronized(suite) { if (suite.size() < 16000 * 2 * 10) suite.write(tampon, 0, n) }
                    continue
                }
                val fini = rec.acceptWaveForm(tampon, n)
                val texte = if (fini) JSONObject(rec.result).optString("text") else JSONObject(rec.partialResult).optString("partial")
                if (mots.any { texte.split(" ").contains(it) }) {
                    Log.i(TAG, "Mot de réveil entendu")
                    capture = true
                    emettre("detecte")
                }
            }
        } finally {
            ecoute = false
            capture = false
            runCatching { micro.stop() }
            micro.release()
            rec.close()
            finEcoute.release()
        }
    }
}
