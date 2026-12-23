package app.portalos.launcher

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.AutomaticGainControl
import android.media.audiofx.NoiseSuppressor
import android.util.Base64
import android.util.Log
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/**
 * Assistant vocal temps réel : Gemini Live (API Live de Google, WebSocket).
 *
 * Le natif s'occupe de ce qui doit être rapide : micro (16 kHz, annulation d'écho), connexion,
 * lecture de la voix (24 kHz). L'interface web reçoit les évènements « assistant » (transcriptions,
 * appels d'outils, état) et décide des actions ; elle renvoie le résultat des outils par le pont.
 *
 * Clés : la gratuite d'abord ; si elle est refusée ou à court de quota, la payante en secours.
 */
object AssistantVocal {
    private const val TAG = "PortalOS-Assistant"
    private const val URL = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent"
    const val PERMISSION_MICRO = 61

    private val client = OkHttpClient.Builder().readTimeout(0, TimeUnit.MILLISECONDS).pingInterval(20, TimeUnit.SECONDS).build()
    private var ws: WebSocket? = null
    private var appCtx: Context? = null
    private var config: JSONObject? = null
    private var cles: List<String> = emptyList()
    private var indexCle = 0
    private var pret = false
    @Volatile private var enCours = false
    @Volatile private var parle = false
    private var micro: AudioRecord? = null
    private var effets = mutableListOf<android.media.audiofx.AudioEffect>()
    private var hautParleur: AudioTrack? = null
    private var threadMicro: Thread? = null
    /** Voix à jouer. Un fil à part l'écrit dans le haut-parleur : la connexion reste libre de recevoir « interrompu ». */
    private val fileVoix = java.util.concurrent.LinkedBlockingQueue<ByteArray>()
    private val FIN_DE_TOUR = ByteArray(0)
    private var modeAvant = AudioManager.MODE_NORMAL
    private var attenteActivite: Activity? = null

    private var nouveauTourNatif = true

    private fun emettre(type: String, donnees: JSONObject = JSONObject()) {
        // La pastille flottante suit aussi la conversation quand une autre app est au premier plan.
        when (type) {
            "etat" -> AssistantFlottant.phase(donnees.optString("phase"))
            "reponse" -> {
                AssistantFlottant.parole(donnees.optString("texte"), nouveauTourNatif)
                nouveauTourNatif = false
            }
            "tour", "interrompu" -> nouveauTourNatif = true
            "fin", "erreur" -> AssistantFlottant.phase("repos")
        }
        EvenementsWeb.emettre("assistant", donnees.put("type", type).toString())
    }

    fun actif() = enCours

    /**
     * Démarre une conversation. `json` : { cle, cleSecours, modele, voix, instructions, outils: [...], semiDuplex }.
     * Demande le micro la première fois.
     */
    fun demarrer(activity: Activity, json: String) {
        arreter(silencieux = true)
        val c = runCatching { JSONObject(json) }.getOrNull() ?: return emettre("erreur", JSONObject().put("message", "Configuration illisible"))
        config = c
        appCtx = activity.applicationContext
        AssistantFlottant.attacher(activity)
        cles = listOf(c.optString("cle"), c.optString("cleSecours")).filter { it.isNotBlank() }.distinct()
        if (cles.isEmpty()) return emettre("erreur", JSONObject().put("message", "Aucune clé Gemini : à régler dans les Réglages"))
        if (activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            attenteActivite = activity
            activity.requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), PERMISSION_MICRO)
            return
        }
        indexCle = 0
        enCours = true
        connecter()
    }

    /** Réponse à la demande d'autorisation du micro. */
    fun permission(requestCode: Int, accorde: Boolean): Boolean {
        if (requestCode != PERMISSION_MICRO) return false
        val a = attenteActivite ?: return true
        attenteActivite = null
        if (accorde) config?.let { demarrer(a, it.toString()) }
        else emettre("erreur", JSONObject().put("message", "Micro refusé : autorise-le dans les réglages d'Android"))
        return true
    }

    private fun connecter() {
        val c = config ?: return
        pret = false
        SonsAssistant.attendre()
        emettre("etat", JSONObject().put("phase", "connexion").put("cle", if (indexCle == 0) "principale" else "secours"))
        val req = Request.Builder().url("$URL?key=${cles[indexCle]}").build()
        ws = client.newWebSocket(req, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                webSocket.send(JSONObject().put("setup", setup(c)).toString())
            }

            override fun onMessage(webSocket: WebSocket, text: String) = recevoir(text)

            override fun onMessage(webSocket: WebSocket, bytes: okio.ByteString) = recevoir(bytes.utf8())

            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                webSocket.close(1000, null)
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) = fermeture(webSocket, code, reason)

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) =
                fermeture(webSocket, response?.code ?: -1, t.message ?: "connexion perdue")
        })
    }

    private fun setup(c: JSONObject): JSONObject {
        val gen = JSONObject().put("responseModalities", JSONArray().put("AUDIO"))
        val voix = c.optString("voix")
        if (voix.isNotBlank()) {
            gen.put("speechConfig", JSONObject().put("voiceConfig", JSONObject().put("prebuiltVoiceConfig", JSONObject().put("voiceName", voix))))
        }
        val outils = JSONArray()
        c.optJSONArray("outils")?.takeIf { it.length() > 0 }?.let { outils.put(JSONObject().put("functionDeclarations", it)) }
        // La recherche Google n'est pas comprise dans l'offre gratuite de l'API : avec la clé gratuite,
        // l'ajouter fait refuser la connexion (« quota dépassé »). Elle n'est donc active qu'avec la clé payante.
        val clePayante = indexCle > 0 || c.optBoolean("principaleEstPayante", false)
        if (c.optBoolean("recherche", true) && clePayante) outils.put(JSONObject().put("googleSearch", JSONObject()))
        return JSONObject()
            .put("model", "models/" + c.optString("modele", "gemini-4-live"))
            .put("generationConfig", gen)
            .put("systemInstruction", JSONObject().put("parts", JSONArray().put(JSONObject().put("text", c.optString("instructions")))))
            .put("tools", outils)
            .put("inputAudioTranscription", JSONObject())
            .put("outputAudioTranscription", JSONObject())
            // Avec la vidéo, une session est limitée à 2 minutes sans cette compression du passé.
            .put("contextWindowCompression", JSONObject().put("slidingWindow", JSONObject()))
    }

    private fun recevoir(text: String) {
        val m = runCatching { JSONObject(text) }.getOrNull() ?: return
        if (m.has("setupComplete")) {
            pret = true
            // Le mot de réveil rend le micro, avec la suite de la phrase déjà dite : on l'envoie d'abord.
            val dejaDit = ReveilVocal.remettreMicro()
            if (dejaDit.isNotEmpty()) {
                var i = 0
                while (i < dejaDit.size) {
                    val n = minOf(3200, dejaDit.size - i)
                    val b64 = Base64.encodeToString(dejaDit, i, n, Base64.NO_WRAP)
                    ws?.send("""{"realtimeInput":{"audio":{"data":"$b64","mimeType":"audio/pcm;rate=16000"}}}""")
                    i += n
                }
            }
            ouvrirAudio()
            // Le petit « blop » : c'est connecté, on peut parler.
            SonsAssistant.connecte()
            emettre("etat", JSONObject().put("phase", "ecoute").put("cle", if (indexCle == 0) "principale" else "secours"))
            return
        }
        m.optJSONObject("serverContent")?.let { sc ->
            sc.optJSONObject("inputTranscription")?.optString("text")?.takeIf { it.isNotEmpty() }?.let {
                emettre("entendu", JSONObject().put("texte", it))
            }
            sc.optJSONObject("outputTranscription")?.optString("text")?.takeIf { it.isNotEmpty() }?.let {
                emettre("reponse", JSONObject().put("texte", it))
            }
            sc.optJSONObject("modelTurn")?.optJSONArray("parts")?.let { parts ->
                for (i in 0 until parts.length()) {
                    val donnees = parts.optJSONObject(i)?.optJSONObject("inlineData")?.optString("data") ?: continue
                    if (!parle) {
                        parle = true
                        emettre("etat", JSONObject().put("phase", "parle"))
                    }
                    val pcm = Base64.decode(donnees, Base64.DEFAULT)
                    if (pcm.isNotEmpty()) fileVoix.offer(pcm)
                }
            }
            if (sc.optBoolean("interrupted")) {
                fileVoix.clear()
                hautParleur?.apply { pause(); flush(); play() }
                parle = false
                emettre("interrompu")
            }
            if (sc.optBoolean("turnComplete")) fileVoix.offer(FIN_DE_TOUR)
        }
        m.optJSONObject("toolCall")?.optJSONArray("functionCalls")?.let { appels ->
            emettre("outils", JSONObject().put("appels", appels))
        }
        m.optJSONObject("usageMetadata")?.let { emettre("conso", JSONObject().put("usage", it)) }
        if (m.has("goAway")) emettre("etat", JSONObject().put("phase", "fin-proche"))
    }

    /** Résultats des outils, renvoyés par l'interface web : [{ id, name, response }]. */
    fun reponseOutils(json: String) {
        val reponses = runCatching { JSONArray(json) }.getOrNull() ?: return
        ws?.send(JSONObject().put("toolResponse", JSONObject().put("functionResponses", reponses)).toString())
    }

    /** Une image de la caméra. Faux tant que la conversation n'est pas prête. */
    fun image(jpeg: ByteArray): Boolean {
        if (!enCours || !pret) return false
        return ws?.send("""{"realtimeInput":{"video":{"data":"${Base64.encodeToString(jpeg, Base64.NO_WRAP)}","mimeType":"image/jpeg"}}}""") ?: false
    }

    /** Message texte (par exemple une question tapée). */
    fun texte(t: String) {
        ws?.send(
            JSONObject().put(
                "clientContent",
                JSONObject().put("turns", JSONArray().put(JSONObject().put("role", "user").put("parts", JSONArray().put(JSONObject().put("text", t))))).put("turnComplete", true),
            ).toString(),
        )
    }

    private fun fermeture(socket: WebSocket, code: Int, raison: String) {
        if (socket !== ws) return
        Log.i(TAG, "Fermeture $code $raison")
        val quota = code == 429 || code == 1011 && raison.contains("quota", true) || raison.contains("RESOURCE_EXHAUSTED", true) ||
            code == 1008 || code == 403 || code == 400 && raison.contains("API key", true)
        if (enCours && quota && indexCle + 1 < cles.size) {
            // Clé gratuite épuisée ou refusée : on passe à la clé de secours.
            fermerAudio()
            indexCle++
            emettre("cle", JSONObject().put("cle", "secours").put("raison", raison))
            connecter()
            return
        }
        val etaitEnCours = enCours
        arreter(silencieux = true)
        if (etaitEnCours) {
            if (code == 1000 || code == 1001) emettre("fin")
            else emettre("erreur", JSONObject().put("message", raison.ifBlank { "Connexion fermée ($code)" }).put("code", code))
        }
    }

    @SuppressLint("MissingPermission")
    private fun ouvrirAudio() {
        val ctx = appCtx ?: return
        val audio = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        // Mode « communication » : le Portal applique alors son annulation d'écho, comme pour un appel vidéo.
        modeAvant = audio.mode
        runCatching { audio.mode = AudioManager.MODE_IN_COMMUNICATION; audio.isSpeakerphoneOn = true }

        val taille = maxOf(AudioRecord.getMinBufferSize(16000, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT), 3200)
        val rec = AudioRecord(MediaRecorder.AudioSource.VOICE_COMMUNICATION, 16000, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, taille * 2)
        if (AcousticEchoCanceler.isAvailable()) AcousticEchoCanceler.create(rec.audioSessionId)?.apply { enabled = true; effets += this }
        if (NoiseSuppressor.isAvailable()) NoiseSuppressor.create(rec.audioSessionId)?.apply { enabled = true; effets += this }
        if (AutomaticGainControl.isAvailable()) AutomaticGainControl.create(rec.audioSessionId)?.apply { enabled = true; effets += this }
        micro = rec

        val sortie = AudioTrack.getMinBufferSize(24000, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT)
        hautParleur = AudioTrack.Builder()
            .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
            .setAudioFormat(AudioFormat.Builder().setSampleRate(24000).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).setEncoding(AudioFormat.ENCODING_PCM_16BIT).build())
            .setBufferSizeInBytes(maxOf(sortie, 24000 * 2 / 2))
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()
            .apply { play() }

        fileVoix.clear()
        val piste = hautParleur
        Thread {
            while (enCours && piste != null && hautParleur === piste) {
                val pcm = fileVoix.poll(200, TimeUnit.MILLISECONDS) ?: continue
                if (pcm !== FIN_DE_TOUR) {
                    runCatching { piste.write(pcm, 0, pcm.size) }
                    continue
                }
                // La voix finit de sortir du tampon avant qu'on rende la parole.
                Thread.sleep((piste.bufferSizeInFrames * 1000L / 24000L).coerceAtMost(1500))
                if (!enCours || hautParleur !== piste) break
                emettre("tour")
                if (fileVoix.isEmpty()) {
                    parle = false
                    emettre("etat", JSONObject().put("phase", "ecoute"))
                }
            }
        }.apply { name = "assistant-voix"; start() }

        val semiDuplex = config?.optBoolean("semiDuplex", false) ?: false
        rec.startRecording()
        threadMicro = Thread {
            val tampon = ByteArray(1280) // 40 ms
            var niveauEnvoye = 0L
            while (enCours && micro === rec) {
                val n = rec.read(tampon, 0, tampon.size)
                if (n <= 0 || !pret) continue
                // Niveau du micro pour l'animation (quelques fois par seconde).
                val maintenant = System.currentTimeMillis()
                if (maintenant - niveauEnvoye > 120) {
                    niveauEnvoye = maintenant
                    var somme = 0.0
                    for (i in 0 until n / 2) {
                        val s = ((tampon[2 * i + 1].toInt() shl 8) or (tampon[2 * i].toInt() and 0xff)).toShort().toDouble()
                        somme += s * s
                    }
                    emettre("niveau", JSONObject().put("micro", Math.sqrt(somme / (n / 2)) / 32768.0))
                }
                if (semiDuplex && parle) continue
                val b64 = Base64.encodeToString(tampon, 0, n, Base64.NO_WRAP)
                ws?.send("""{"realtimeInput":{"audio":{"data":"$b64","mimeType":"audio/pcm;rate=16000"}}}""")
            }
        }.apply { name = "assistant-micro"; start() }
    }

    private fun fermerAudio() {
        val rec = micro
        micro = null
        runCatching { rec?.stop() }
        runCatching { rec?.release() }
        effets.forEach { runCatching { it.release() } }
        effets.clear()
        runCatching { hautParleur?.stop() }
        runCatching { hautParleur?.release() }
        hautParleur = null
        parle = false
        appCtx?.let { ctx ->
            val audio = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            runCatching { audio.mode = modeAvant; audio.isSpeakerphoneOn = false }
        }
    }

    fun arreter(silencieux: Boolean = false) {
        SonsAssistant.arreterAttente()
        // Gemini s'en va : ses yeux aussi.
        CameraPortal.fermer(CameraPortal.Usage.GEMINI)
        val etait = enCours
        enCours = false
        pret = false
        fermerAudio()
        ws?.let { runCatching { it.close(1000, "fin") } }
        ws = null
        if (etait && !silencieux) emettre("fin")
        AssistantFlottant.phase("repos")
        // Conversation terminée : le mot de réveil reprend l'écoute.
        if (etait) ReveilVocal.reprendre()
    }
}
