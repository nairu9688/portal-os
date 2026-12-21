package app.portalos.launcher

import android.content.ComponentName
import android.content.Context
import android.graphics.Bitmap
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.SystemClock
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.util.Base64
import android.util.Log
import org.json.JSONObject
import java.io.ByteArrayOutputStream

/**
 * Accès aux sessions média (AirPlay, Apple Music…) : Android ne les donne qu'à
 * un « écouteur de notifications » autorisé. À accorder une fois :
 *   adb shell cmd notification allow_listener app.portalos.launcher/app.portalos.launcher.EcouteurMedia
 */
class EcouteurMedia : NotificationListenerService() {
    override fun onListenerConnected() {
        LectureEnCours.demarrer(this)
    }

    override fun onListenerDisconnected() {
        LectureEnCours.arreter()
    }
}

object LectureEnCours {
    private var gestionnaire: MediaSessionManager? = null
    private var controleur: MediaController? = null
    private var contexte: Context? = null
    private var cachePochette: Pair<String, String>? = null

    private val rappel = object : MediaController.Callback() {
        override fun onPlaybackStateChanged(state: PlaybackState?) = publier()
        override fun onMetadataChanged(metadata: MediaMetadata?) = publier()
        override fun onSessionDestroyed() {
            choisir(gestionnaire?.getActiveSessions(composant()) ?: emptyList())
        }
    }

    private val ecouteSessions = MediaSessionManager.OnActiveSessionsChangedListener { sessions ->
        choisir(sessions ?: emptyList())
    }

    private fun composant() = ComponentName(contexte!!, EcouteurMedia::class.java)

    fun accesAccorde(c: Context): Boolean {
        val liste = Settings.Secure.getString(c.contentResolver, "enabled_notification_listeners") ?: return false
        return liste.contains(ComponentName(c, EcouteurMedia::class.java).flattenToString())
    }

    fun demarrer(c: Context) {
        contexte = c.applicationContext
        if (!accesAccorde(c)) return
        runCatching {
            val g = c.getSystemService(MediaSessionManager::class.java)
            gestionnaire = g
            g.addOnActiveSessionsChangedListener(ecouteSessions, composant())
            choisir(g.getActiveSessions(composant()))
        }.onFailure { Log.w(MainActivity.TAG, "Sessions média inaccessibles", it) }
    }

    fun arreter() {
        runCatching { gestionnaire?.removeOnActiveSessionsChangedListener(ecouteSessions) }
        controleur?.unregisterCallback(rappel)
        controleur = null
        publier()
    }

    /** Garde la session qui joue, sinon la plus récente. */
    private fun choisir(sessions: List<MediaController>) {
        val choisie = sessions.firstOrNull { it.playbackState?.state == PlaybackState.STATE_PLAYING } ?: sessions.firstOrNull()
        if (choisie?.sessionToken != controleur?.sessionToken) {
            controleur?.unregisterCallback(rappel)
            controleur = choisie
            choisie?.registerCallback(rappel)
        }
        publier()
    }

    private fun publier() {
        EvenementsWeb.emettre("media", etatJson())
    }

    /** Paquet de l'app qui joue en ce moment (null si rien). */
    fun paquetEnLecture(): String? = controleur?.takeIf { it.playbackState?.state == PlaybackState.STATE_PLAYING || it.metadata != null }?.packageName

    fun etatJson(): String {
        val c = controleur ?: return "null"
        val m = c.metadata ?: return "null"
        val etat = c.playbackState
        val titre = m.getString(MediaMetadata.METADATA_KEY_TITLE) ?: m.getString(MediaMetadata.METADATA_KEY_DISPLAY_TITLE) ?: return "null"
        // Position au moment du dernier relevé, ramenée à l'heure murale pour le web.
        val position = etat?.position ?: 0L
        val horodatage = if (etat != null) System.currentTimeMillis() - (SystemClock.elapsedRealtime() - etat.lastPositionUpdateTime) else System.currentTimeMillis()
        val pm = contexte?.packageManager
        val source = runCatching { pm!!.getApplicationLabel(pm.getApplicationInfo(c.packageName, 0)).toString() }.getOrDefault(c.packageName)
        return JSONObject().apply {
            put("titre", titre)
            put("artiste", m.getString(MediaMetadata.METADATA_KEY_ARTIST) ?: m.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST) ?: "")
            put("album", m.getString(MediaMetadata.METADATA_KEY_ALBUM) ?: "")
            put("dureeMs", m.getLong(MediaMetadata.METADATA_KEY_DURATION))
            put("positionMs", position)
            put("horodatage", horodatage)
            put("enLecture", etat?.state == PlaybackState.STATE_PLAYING)
            put("pochette", pochette(titre, m) ?: JSONObject.NULL)
            put("source", source)
            put("paquet", c.packageName)
        }.toString()
    }

    private fun pochette(titre: String, m: MediaMetadata): String? {
        val cle = titre + "|" + m.getString(MediaMetadata.METADATA_KEY_ALBUM)
        cachePochette?.let { if (it.first == cle) return it.second }
        val image = m.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART) ?: m.getBitmap(MediaMetadata.METADATA_KEY_ART) ?: return null
        val cote = 512
        val reduite = if (image.width > cote) Bitmap.createScaledBitmap(image, cote, cote * image.height / image.width, true) else image
        val sortie = ByteArrayOutputStream()
        reduite.compress(Bitmap.CompressFormat.JPEG, 88, sortie)
        val url = "data:image/jpeg;base64," + Base64.encodeToString(sortie.toByteArray(), Base64.NO_WRAP)
        cachePochette = cle to url
        return url
    }

    fun commande(cmd: String, arg: Long): Boolean {
        val t = controleur?.transportControls ?: return false
        when (cmd) {
            "play" -> t.play()
            "pause" -> t.pause()
            "toggle" -> if (controleur?.playbackState?.state == PlaybackState.STATE_PLAYING) t.pause() else t.play()
            "next" -> t.skipToNext()
            "previous" -> t.skipToPrevious()
            "seek" -> t.seekTo(arg)
            else -> return false
        }
        return true
    }
}
