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
    private const val SOURCE = MediaRecorder.AudioSource.VOICE_RECOGNITION
    /** Durée réécoutée pour vérifier : 2,4 s. */
    private const val EXTRAIT = 16000 * 2 * 24 / 10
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
    /** Une seule reprise en attente à la fois : sinon l'écoute reprendrait le micro pendant que Muse s'en sert. */
    private val repriseEnAttente = java.util.concurrent.atomic.AtomicBoolean(false)
    private val principal = android.os.Handler(android.os.Looper.getMainLooper())

    private fun emettre(e: String, extra: JSONObject = JSONObject()) {
        etat = e
        EvenementsWeb.emettre("reveil", extra.put("etat", e).toString())
    }

    /**
     * État « confidentialité » du Portal (bouton micro/caméra sur l'appareil) : le système le diffuse dans un
     * message persistant. Sert au diagnostic ; la preuve que le micro est coupé, c'est qu'il ne livre que des zéros.
     */
    private fun confidentialite(): String = runCatching {
        val i = appCtx!!.registerReceiver(null, android.content.IntentFilter("android.intent.action.PRIVACY_CHANGE")) ?: return "inconnue"
        @Suppress("DEPRECATION")
        i.extras?.keySet()?.joinToString { "$it=${i.extras?.get(it)}" } ?: "sans détail"
    }.getOrElse { "illisible ($it)" }

    /** Déjà rouvert une fois pour ce silence : inutile d'insister. */
    private var rouvert = false

    fun etatJson(): String = JSONObject().put("etat", etat).put("actif", actif).toString()

    /** Active le mot de réveil (`motsJson` : ["gemini"]). Télécharge le modèle la première fois. */
    fun activer(ctx: Context, motsJson: String) {
        appCtx = ctx.applicationContext
        val avant = mots
        mots = runCatching { JSONArray(motsJson).let { a -> (0 until a.length()).map { a.getString(it).lowercase() } } }.getOrNull()?.filter { it.isNotBlank() }
            ?.ifEmpty { null } ?: listOf("gemini", "muse")
        // Déjà à l'écoute (page rechargée) : rien à refaire, sauf si les mots ont changé.
        if (actif && ecoute && avant == mots) return emettre("ecoute")
        actif = true
        ecoute = false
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
        if (!actif || modele == null || ecoute) return
        if (!repriseEnAttente.compareAndSet(false, true)) return
        tache.execute {
            repriseEnAttente.set(false)
            demarrerEcoute()
        }
    }

    /** Micro pris ou perdu : on réessaie un peu plus tard au lieu de rester sourd. */
    private fun reessayer(delaiMs: Long) = principal.postDelayed({ reprendre() }, delaiMs)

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

    /** Les mots d'appel, obligatoires devant le nom : « hey Gemini », « ok Muse », « dis Gemini »… */
    private val PREFIXES = listOf("hey", "ok", "dis")

    /** Mots proches de « muse » : s'ils sont là, ce n'était pas un appel. */
    private val PIEGES = Regex("mus[ée]e|musiq|amus|m.us|chemis")

    private fun grammaire() = JSONArray(mots + PREFIXES + "[unk]").toString()

    /**
     * Seconde écoute, sur les 2,4 dernières secondes, quand le flux croit avoir entendu « hey gemini ».
     * Règle mise au point sur un banc d'essai (plusieurs voix, au calme et par-dessus de la musique, 17 min de
     * Daily Brief audio, phrases pièges) : le préfixe et le nom sont collés, sans silence entre les deux.
     * Pour Muse, dont le nom se cache dans « musée » ou « musique », on relit aussi la phrase sans grammaire imposée.
     * Renvoie le nom et l'instant (en secondes, dans l'extrait) où il se termine.
     */
    private fun verifier(m: Model, extrait: ByteArray): Pair<String, Double>? {
        val r = Recognizer(m, 16000f, grammaire())
        val entendus = try {
            r.setWords(true)
            r.acceptWaveForm(extrait, extrait.size)
            JSONObject(r.finalResult).optJSONArray("result") ?: return null
        } finally { r.close() }
        for (i in entendus.length() - 2 downTo 0) {
            val a = entendus.getJSONObject(i)
            val b = entendus.getJSONObject(i + 1)
            val nom = b.optString("word")
            if (a.optString("word") !in PREFIXES || nom !in mots) continue
            if (a.optDouble("conf") < 0.5 || b.optDouble("conf") < (if (nom == "muse") 0.8 else 0.5)) continue
            if (b.optDouble("start") - a.optDouble("end") > 0.05) continue
            if (nom == "muse") {
                val libre = Recognizer(m, 16000f)
                val texte = try {
                    libre.acceptWaveForm(extrait, extrait.size)
                    JSONObject(libre.finalResult).optString("text")
                } finally { libre.close() }
                if (PIEGES.containsMatchIn(texte)) {
                    Log.i(TAG, "Écarté : ressemble à « $texte »")
                    return null
                }
            }
            return nom to b.optDouble("end")
        }
        return null
    }

    /**
     * Mesure ce que chaque réglage de micro laisse passer de la musique jouée par le Portal (niveaux seulement,
     * rien n'est gardé). Sert à choisir SOURCE.
     */
    @SuppressLint("MissingPermission")
    fun mesurer(): String {
        val res = JSONObject()
        remettreMicro()
        for ((nom, src) in listOf("reconnaissance" to MediaRecorder.AudioSource.VOICE_RECOGNITION, "communication" to MediaRecorder.AudioSource.VOICE_COMMUNICATION, "brut" to MediaRecorder.AudioSource.UNPROCESSED)) {
            val a = AudioRecord(src, 16000, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, 32000)
            if (a.state != AudioRecord.STATE_INITIALIZED) { a.release(); res.put(nom, "indisponible"); continue }
            val aec = if (nom == "communication" && android.media.audiofx.AcousticEchoCanceler.isAvailable()) android.media.audiofx.AcousticEchoCanceler.create(a.audioSessionId)?.apply { enabled = true } else null
            a.startRecording()
            val t = ShortArray(1600)
            var somme = 0.0
            var n = 0L
            for (k in 0 until 45) {
                val lu = a.read(t, 0, t.size)
                if (k >= 15) for (i in 0 until lu) { somme += t[i].toDouble() * t[i]; n++ }
            }
            a.stop(); a.release()
            res.put(nom, Math.round(200 * Math.log10(Math.sqrt(somme / maxOf(1, n)) / 32768 + 1e-6)) / 10.0)
            res.put("$nom-aec", aec != null)
            aec?.release()
        }
        reprendre()
        res.put("confidentialite", confidentialite())
        Log.i(TAG, "Micro (dB) : $res")
        return res.toString()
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
        val rec = Recognizer(m, 16000f, grammaire())
        val candidat = Regex("\\b(${PREFIXES.joinToString("|")}) (${mots.joinToString("|") { Regex.escape(it) }})\\b")
        val taille = maxOf(AudioRecord.getMinBufferSize(16000, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT), 4096)
        // 3 s de réserve : la vérification prend un instant, et la suite de la phrase ne doit pas être perdue.
        val micro = AudioRecord(SOURCE, 16000, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(taille * 2, 16000 * 2 * 3))
        if (micro.state != AudioRecord.STATE_INITIALIZED) {
            emettre("erreur", JSONObject().put("message", "Micro occupé"))
            micro.release()
            rec.close()
            reessayer(15_000)
            return
        }
        ecoute = true
        micro.startRecording()
        if (!rouvert) emettre("ecoute")
        val tampon = ByteArray(3200) // 100 ms
        synchronized(suite) { suite.reset() }
        capture = false
        // Tout l'audio passé au reconnaisseur depuis son démarrage (20 s au plus), pour retrouver la suite
        // de la phrase après le mot de réveil grâce à l'horodatage des mots.
        val historique = java.io.ByteArrayOutputStream()
        /** Dixièmes de seconde à attendre avant de vérifier (le temps que le nom se termine) ; -1 = rien en vue. */
        var attente = -1
        /** Dixièmes de seconde de silence numérique : le micro est coupé. */
        var zeros = 0
        var finCapture = 0L
        var relance = 0L
        try {
            while (ecoute && actif) {
                val n = micro.read(tampon, 0, tampon.size)
                if (n < 0) {
                    // Service audio redémarré : ce micro est mort, on en ouvre un autre.
                    Log.w(TAG, "Micro perdu ($n), nouvelle tentative")
                    relance = 3_000
                    break
                }
                if (n == 0) continue
                if ((0 until n).all { tampon[it] == 0.toByte() }) {
                    zeros++
                    if (zeros == 30) {
                        Log.w(TAG, "Micro muet (que des zéros). Confidentialité : ${confidentialite()}")
                        emettre("muet")
                    }
                    // Au cas où ce soit le service audio qui s'est figé : on rouvre le micro, une seule fois.
                    if (zeros == 200 && !rouvert) {
                        rouvert = true
                        relance = 200
                        break
                    }
                } else {
                    if (zeros >= 30) {
                        Log.i(TAG, "Le micro entend de nouveau")
                        emettre("ecoute")
                    }
                    zeros = 0
                    rouvert = false
                }
                if (capture) {
                    // L'assistant n'est jamais venu prendre le micro (pas de réseau, pas de clé) : on se remet à écouter.
                    if (android.os.SystemClock.elapsedRealtime() > finCapture) {
                        relance = 200
                        break
                    }
                    // La suite de la phrase est gardée pour l'assistant (10 s au plus), jusqu'à ce qu'il prenne le micro.
                    synchronized(suite) { if (suite.size() < 16000 * 2 * 10) suite.write(tampon, 0, n) }
                    continue
                }
                historique.write(tampon, 0, n)
                if (historique.size() > 16000 * 2 * 20) {
                    val garde = historique.toByteArray().let { it.copyOfRange(it.size - 16000 * 2 * 10, it.size) }
                    historique.reset()
                    historique.write(garde)
                }
                // Le flux est lu au fur et à mesure : attendre la fin de la phrase, c'est attendre un silence,
                // qui ne vient jamais quand de la musique joue.
                if (rec.acceptWaveForm(tampon, n)) rec.result
                if (attente < 0) {
                    if (candidat.containsMatchIn(JSONObject(rec.partialResult).optString("partial"))) attente = 3
                    continue
                }
                if (attente-- > 0) continue
                val h = historique.toByteArray()
                val extrait = h.copyOfRange(maxOf(0, h.size - EXTRAIT), h.size)
                val reveil = verifier(m, extrait)
                rec.reset()
                if (reveil == null) continue
                Log.i(TAG, "Mot de réveil entendu : ${reveil.first}")
                // La suite de la phrase, déjà prononcée, vient de l'extrait (après la fin du mot de réveil).
                val depuis = ((reveil.second * 16000).toLong() * 2).coerceIn(0, extrait.size.toLong()).toInt()
                synchronized(suite) {
                    suite.reset()
                    suite.write(extrait, depuis, extrait.size - depuis)
                }
                emettre("detecte", JSONObject().put("qui", reveil.first))
                // Gemini prend la suite de la phrase ; pour Muse, on libère le micro (l'app Muse le prend).
                if (reveil.first != "muse") {
                    finCapture = android.os.SystemClock.elapsedRealtime() + 20_000
                    capture = true
                } else {
                    // Si Muse ne s'est pas affichée, Portal OS est toujours devant : on reprend l'écoute.
                    principal.postDelayed({ if (AssistantFlottant.portalOsVisible) reprendre() }, 6_000)
                    break
                }
            }
        } finally {
            ecoute = false
            capture = false
            runCatching { micro.stop() }
            micro.release()
            rec.close()
            finEcoute.release()
            if (relance > 0) reessayer(relance)
        }
    }
}
