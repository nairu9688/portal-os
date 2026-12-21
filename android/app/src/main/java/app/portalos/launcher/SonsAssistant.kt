package app.portalos.launcher

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin

/**
 * Sons de l'assistant, synthétisés (pas de fichier) :
 * - pendant la connexion, une nappe douce qui ondule, en boucle ;
 * - une fois connecté, un petit « blop » : on peut parler.
 */
object SonsAssistant {
    private const val TAUX = 44100
    private var attente: AudioTrack? = null

    /** `appel` : sur le canal de la voix de Gemini (mode communication), sinon sur le volume média. */
    private fun piste(echantillons: ShortArray, boucle: Boolean, appel: Boolean = false): AudioTrack {
        val t = AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(if (appel) AudioAttributes.USAGE_VOICE_COMMUNICATION else AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build(),
            )
            .setAudioFormat(AudioFormat.Builder().setSampleRate(TAUX).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).setEncoding(AudioFormat.ENCODING_PCM_16BIT).build())
            .setBufferSizeInBytes(echantillons.size * 2)
            .setTransferMode(AudioTrack.MODE_STATIC)
            .build()
        t.write(echantillons, 0, echantillons.size)
        if (boucle) t.setLoopPoints(0, echantillons.size, -1)
        return t
    }

    /** Nappe d'attente : deux notes douces (do, mi) qui ondulent, 1,6 s, en boucle sans coupure. */
    private val nappe: ShortArray by lazy {
        val n = (TAUX * 1.6).toInt()
        ShortArray(n) { i ->
            val t = i.toDouble() / TAUX
            val onde = 0.5 - 0.5 * kotlin.math.cos(2 * PI * t / 1.6) // monte et redescend sur la boucle
            val v = (sin(2 * PI * 523.25 * t) + 0.6 * sin(2 * PI * 659.25 * t)) / 1.6
            (v * onde * 0.42 * Short.MAX_VALUE).toInt().toShort()
        }
    }

    /** « Blop » : une note brève qui monte, avec une chute rapide. */
    private val blop: ShortArray by lazy {
        val n = (TAUX * 0.16).toInt()
        var phase = 0.0
        ShortArray(n) { i ->
            val t = i.toDouble() / TAUX
            val f = 420 + 520 * (t / 0.16)
            phase += 2 * PI * f / TAUX
            val env = (1 - exp(-t * 300)) * exp(-t * 22)
            (sin(phase) * env * 0.95 * Short.MAX_VALUE).toInt().toShort()
        }
    }

    fun attendre() {
        arreterAttente()
        attente = runCatching { piste(nappe, boucle = true).apply { play() } }.getOrNull()
    }

    fun arreterAttente() {
        attente?.let { runCatching { it.stop() }; it.release() }
        attente = null
    }

    fun connecte() {
        arreterAttente()
        runCatching {
            val t = piste(blop, boucle = false, appel = true)
            t.play()
            android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({ t.release() }, 600)
        }
    }
}
