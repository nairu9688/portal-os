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
     * Avec de la musique, le Portal ferme son micro entre deux paroles et mange le « hey » en le rouvrant (mesuré
     * depuis le canapé) : `ouverture` donne alors l'instant de cette réouverture, et le nom seul suffit s'il arrive
     * juste après. Jamais pour Muse.
     * Renvoie le nom et l'instant (en secondes, dans l'extrait) où il se termine.
     */
    private fun verifier(m: Model, extrait: ByteArray, ouverture: Double?): Pair<String, Double>? {
        val r = Recognizer(m, 16000f, grammaire())
        val entendus = try {
            r.setWords(true)
            r.acceptWaveForm(extrait, extrait.size)
            JSONObject(r.finalResult).optJSONArray("result") ?: return null
        } finally { r.close() }
        Log.i(TAG, "Vérification : " + (0 until entendus.length()).joinToString(" ") { k -> entendus.getJSONObject(k).let { "${it.optString("word")}(${Math.round(it.optDouble("conf") * 100)}, ${it.optDouble("start")}-${it.optDouble("end")})" } })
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
        if (ouverture == null) return null
        for (i in 0 until entendus.length()) {
            val b = entendus.getJSONObject(i)
            val nom = b.optString("word")
            if (nom == "[unk]" || nom in PREFIXES) continue
            // Premier mot connu après la réouverture : le nom, net et tout de suite, ou rien.
            if (nom == "muse" || nom !in mots || b.optDouble("conf") < 0.8) return null
            return if (b.optDouble("start") - ouverture in -0.3..0.7) nom to b.optDouble("end") else null
        }
        return null
    }

    /**
     * Diagnostic : pour chaque entrée micro, ce que chaque canal laisse passer pendant 4 s (niveau, part de silence
     * numérique) et les mots du petit vocabulaire reconnus. Le Portal retire lui-même sa musique du son capté et
     * ferme le micro quand personne ne parle ; on cherche une entrée qui y échappe. Aucun son n'est gardé.
     */
    @SuppressLint("MissingPermission")
    fun mesurer() {
        val m = modele ?: return
        val ctx = appCtx ?: return
        Thread {
            remettreMicro()
            val entrees = (ctx.getSystemService(Context.AUDIO_SERVICE) as android.media.AudioManager).getDevices(android.media.AudioManager.GET_DEVICES_INPUTS)
            Log.i(TAG, "Entrées : " + entrees.joinToString { "${it.id}/type ${it.type}/${it.address}" })
            val arriere = entrees.firstOrNull { it.address == "back" }
            // nom, source, fréquence, masque de position (ou 0), masque d'index (ou 0), micro arrière
            class Essai(val nom: String, val source: Int, val hz: Int, val position: Int, val index: Int, val dos: Boolean = false)
            val stereo = AudioFormat.CHANNEL_IN_STEREO
            val avantArriere = 0x30
            for (e in listOf(
                Essai("actuel", 6, 16000, AudioFormat.CHANNEL_IN_MONO, 0),
                Essai("stéréo", 6, 32000, stereo, 0),
                Essai("avant-arrière", 6, 32000, avantArriere, 0),
                Essai("4 canaux 16k", 6, 16000, 0, 0xF),
                Essai("4 canaux 32k", 6, 32000, 0, 0xF),
                Essai("4 canaux 48k", 6, 48000, 0, 0xF),
                Essai("4 canaux brut 48k", 9, 48000, 0, 0xF),
                Essai("micro arrière", 6, 16000, AudioFormat.CHANNEL_IN_MONO, 0, true),
                Essai("camescope arrière", 5, 16000, AudioFormat.CHANNEL_IN_MONO, 0, true),
            )) runCatching {
                val f = AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(e.hz)
                if (e.index != 0) f.setChannelIndexMask(e.index) else f.setChannelMask(e.position)
                val a = AudioRecord.Builder().setAudioSource(e.source).setAudioFormat(f.build()).setBufferSizeInBytes(e.hz * 8).build()
                if (e.dos) arriere?.let { a.preferredDevice = it }
                val canaux = a.channelCount
                val recs = List(canaux) { Recognizer(m, e.hz.toFloat(), grammaire()).apply { setWords(true) } }
                val t = ShortArray(e.hz / 10 * canaux)
                val somme = DoubleArray(canaux)
                val nuls = IntArray(canaux)
                var trames = 0L
                a.startRecording()
                repeat(40) {
                    val lu = a.read(t, 0, t.size) / canaux
                    trames += lu
                    for (c in 0 until canaux) {
                        val un = ShortArray(lu) { k -> t[k * canaux + c] }
                        if (un.all { it == 0.toShort() }) nuls[c]++
                        un.forEach { v -> somme[c] += v.toDouble() * v }
                        recs[c].acceptWaveForm(un, lu)
                    }
                }
                val route = a.routedDevice?.address
                a.stop(); a.release()
                Log.i(TAG, "Mesure ${e.nom} (route $route) : " + (0 until canaux).joinToString(" | ") { c ->
                    val l = JSONObject(recs[c].finalResult).optJSONArray("result") ?: JSONArray()
                    recs[c].close()
                    "${Math.round(20 * Math.log10(Math.sqrt(somme[c] / maxOf(1, trames)) / 32768 + 1e-6))} dB ${100 * nuls[c] / 40} % muet " + (0 until l.length()).joinToString(" ") { k -> l.getJSONObject(k).let { "${it.optString("word")}(${Math.round(it.optDouble("conf") * 100)})" } }
                })
            }.onFailure { Log.i(TAG, "Mesure ${e.nom} : impossible ($it)") }
            Log.i(TAG, "Mesure terminée")
            reprendre()
        }.start()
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
        emettre("ecoute")
        val tampon = ByteArray(3200) // 100 ms
        synchronized(suite) { suite.reset() }
        capture = false
        // Tout l'audio passé au reconnaisseur depuis son démarrage (20 s au plus), pour retrouver la suite
        // de la phrase après le mot de réveil grâce à l'horodatage des mots.
        val historique = java.io.ByteArrayOutputStream()
        /** Dixièmes de seconde à attendre avant de vérifier (le temps que le nom se termine) ; -1 = rien en vue. */
        var attente = -1
        /** Tampons de silence numérique d'affilée, et octets reçus depuis la dernière réouverture du micro. */
        var zeros = 0
        var depuisOuverture = Int.MAX_VALUE / 2
        val nomSeul = Regex("\\b(${mots.filter { it != "muse" }.joinToString("|") { Regex.escape(it) }})\\b")
        val audio = ctx.getSystemService(Context.AUDIO_SERVICE) as android.media.AudioManager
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
                if ((0 until n).all { tampon[it] == 0.toByte() }) zeros++
                else {
                    if (zeros >= 3) depuisOuverture = 0
                    zeros = 0
                }
                if (depuisOuverture < Int.MAX_VALUE / 2) depuisOuverture += n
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
                    val partiel = JSONObject(rec.partialResult).optString("partial")
                    if (candidat.containsMatchIn(partiel) || (depuisOuverture < EXTRAIT && nomSeul.containsMatchIn(partiel) && audio.isMusicActive)) attente = 3
                    continue
                }
                if (attente-- > 0) continue
                val h = historique.toByteArray()
                val extrait = h.copyOfRange(maxOf(0, h.size - EXTRAIT), h.size)
                val reveil = verifier(m, extrait, if (depuisOuverture < extrait.size && audio.isMusicActive) (extrait.size - depuisOuverture) / 32000.0 else null)
                rec.reset()
                if (reveil == null) {
                    Log.i(TAG, "Candidat écarté")
                    continue
                }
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
