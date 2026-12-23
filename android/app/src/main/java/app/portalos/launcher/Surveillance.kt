package app.portalos.launcher

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.util.Base64
import android.util.Log
import org.json.JSONObject
import java.nio.ByteBuffer
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

/**
 * Voir par la caméra du Portal depuis un téléphone associé. Éteinte par défaut, activée sur le Portal avec un code.
 *
 *  - Clé de 256 bits propre à chaque téléphone, transmise uniquement par le QR code (de l'écran à l'appareil photo) :
 *    elle ne passe jamais par le réseau. Ordres et images sont chiffrés avec elle (AES-256-GCM).
 *  - Chaque connexion reçoit un défi neuf, et chaque ordre un numéro croissant : un ordre copié ne peut pas être rejoué.
 *  - Le code à 6 chiffres est demandé à chaque ouverture. Cinq erreurs : bloquée, à débloquer sur le Portal.
 *  - Un seul spectateur, durée limitée, arrêt dès que le téléphone ne donne plus signe de vie.
 *  - Pas de son, pas d'enregistrement ; témoin rouge et signal sonore sur le Portal (voir TemoinCamera).
 */
object Surveillance {
    private const val TAG = "PortalOS-Surveillance"
    private const val ESSAIS_MAX = 5
    private const val SILENCE_MAX_MS = 12_000L
    private const val ITERATIONS = 60_000

    private var ctx: Context? = null
    private val hasard = SecureRandom()
    private val principal = Handler(Looper.getMainLooper())
    private val prefs get() = ctx!!.getSharedPreferences("surveillance", Context.MODE_PRIVATE)

    /** Le spectateur en cours. */
    @Volatile private var actuel: Canal? = null
    private var fin = 0L
    private var derniereVie = 0L
    private var reveil: PowerManager.WakeLock? = null

    fun attacher(c: Context) {
        ctx = c.applicationContext
    }

    /* ---------------- Réglages (sur le Portal seulement) ---------------- */

    fun activee() = ctx != null && prefs.getBoolean("active", false) && prefs.contains("code")
    private fun bloquee() = prefs.getInt("essais", 0) >= ESSAIS_MAX
    private fun minutes() = prefs.getInt("minutes", 15)

    fun activer(oui: Boolean) {
        prefs.edit().putBoolean("active", oui).commit()
        if (!oui) fermer("désactivée")
        CameraPortal.publier()
    }

    fun regler(minutes: Int) {
        prefs.edit().putInt("minutes", minutes.coerceIn(1, 60)).apply()
        CameraPortal.publier()
    }

    /** Choisit un nouveau code (6 chiffres). Débloque aussi. */
    fun choisirCode(code: String): Boolean {
        if (!Regex("^\\d{6}$").matches(code)) return false
        val sel = ByteArray(16).also { hasard.nextBytes(it) }
        prefs.edit().putString("sel", b64(sel)).putString("code", b64(deriver(code, sel))).putInt("essais", 0).commit()
        CameraPortal.publier()
        return true
    }

    fun debloquer() {
        prefs.edit().putInt("essais", 0).commit()
        CameraPortal.publier()
    }

    private fun deriver(code: String, sel: ByteArray): ByteArray =
        SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(PBEKeySpec(code.toCharArray(), sel, ITERATIONS, 256)).encoded

    @Synchronized
    private fun codeJuste(code: String): Boolean {
        if (bloquee()) return false
        // L'essai est compté avant la vérification : couper la connexion au bon moment n'offre pas d'essai gratuit.
        prefs.edit().putInt("essais", prefs.getInt("essais", 0) + 1).commit()
        val attendu = Base64.decode(prefs.getString("code", ""), Base64.NO_WRAP)
        val juste = MessageDigest.isEqual(attendu, deriver(code, Base64.decode(prefs.getString("sel", ""), Base64.NO_WRAP)))
        if (juste) prefs.edit().putInt("essais", 0).commit()
        return juste
    }

    fun etat(): JSONObject = if (ctx == null) JSONObject() else JSONObject()
        .put("activee", activee())
        .put("codeChoisi", prefs.contains("code"))
        .put("bloquee", bloquee())
        .put("minutes", minutes())
        .put("enCours", actuel != null)

    /* ---------------- Canal chiffré avec un téléphone ---------------- */

    private fun b64(o: ByteArray) = Base64.encodeToString(o, Base64.NO_WRAP)

    /** Un par connexion. `envoyer` transmet des octets au téléphone (faux s'il ne suit plus). */
    class Canal(cle: ByteArray, val nom: String, val envoyerTexte: (JSONObject) -> Unit, val envoyerOctets: (ByteArray) -> Boolean) {
        private val cle = SecretKeySpec(cle, "AES")
        val defi: String = ByteArray(16).also { SecureRandom().nextBytes(it) }.joinToString("") { "%02x".format(it) }
        private var dernierRecu = 0L
        private var compteur = 0L
        private val hasard = SecureRandom()

        private fun aad(sens: String) = "portal-camera-v1|$sens|$defi".toByteArray()

        /** nonce (12) + chiffré + étiquette. Le contenu commence par un numéro croissant sur 8 octets. */
        @Synchronized
        fun chiffrer(sens: String, contenu: ByteArray): ByteArray {
            val nonce = ByteArray(12).also { hasard.nextBytes(it) }
            val c = Cipher.getInstance("AES/GCM/NoPadding")
            c.init(Cipher.ENCRYPT_MODE, cle, GCMParameterSpec(128, nonce))
            c.updateAAD(aad(sens))
            return nonce + c.doFinal(ByteBuffer.allocate(8 + contenu.size).putLong(++compteur).put(contenu).array())
        }

        /** Ordre du téléphone ; null s'il est faux, abîmé ou rejoué. */
        @Synchronized
        fun dechiffrer(o: ByteArray): JSONObject? = runCatching {
            if (o.size < 12 + 16 + 8) return null
            val c = Cipher.getInstance("AES/GCM/NoPadding")
            c.init(Cipher.DECRYPT_MODE, cle, GCMParameterSpec(128, o, 0, 12))
            c.updateAAD(aad("ordre"))
            val clair = ByteBuffer.wrap(c.doFinal(o, 12, o.size - 12))
            val numero = clair.long
            if (numero <= dernierRecu) return null
            dernierRecu = numero
            JSONObject(String(ByteArray(clair.remaining()).also { clair.get(it) }))
        }.getOrNull()

        fun dire(o: JSONObject) = envoyerTexte(JSONObject().put("t", "cam").put("v", Base64.encodeToString(chiffrer("reponse", o.toString().toByteArray()), Base64.NO_WRAP)))
    }

    fun ordre(canal: Canal, v: String) {
        val m = runCatching { Base64.decode(v, Base64.NO_WRAP) }.getOrNull()?.let { canal.dechiffrer(it) } ?: return
        when (m.optString("op")) {
            "ouvrir" -> ouvrir(canal, m.optString("code"))
            "vie" -> if (actuel === canal) derniereVie = SystemClock.elapsedRealtime()
            "fermer" -> if (actuel === canal) fermer("arrêtée depuis le téléphone")
        }
    }

    private fun ouvrir(canal: Canal, code: String) {
        val refus = when {
            !CameraPortal.autorisee() -> "La caméra est coupée. Elle se réactive sur le Portal."
            !activee() -> "La surveillance n'est pas activée sur le Portal."
            bloquee() -> "Trop d'erreurs : débloque la surveillance sur le Portal."
            actuel != null && actuel !== canal -> "Un autre téléphone regarde déjà."
            !codeJuste(code) -> if (bloquee()) "Trop d'erreurs : débloque la surveillance sur le Portal." else "Code incorrect."
            else -> null
        }
        if (refus != null) {
            Log.w(TAG, "Refusée : $refus")
            canal.dire(JSONObject().put("ok", false).put("message", refus))
            CameraPortal.publier()
            return
        }
        actuel = canal
        val maintenant = SystemClock.elapsedRealtime()
        derniereVie = maintenant
        fin = maintenant + minutes() * 60_000L
        allumerEcran()
        val erreur = CameraPortal.ouvrir(CameraPortal.Usage.SURVEILLANCE, canal.nom, 4, { jpeg ->
            if (actuel === canal) canal.envoyerOctets(canal.chiffrer("image", jpeg))
        }, { fermer(it) })
        if (erreur != null) {
            actuel = null
            eteindre()
            canal.dire(JSONObject().put("ok", false).put("message", erreur))
            return
        }
        Log.i(TAG, "Ouverte par ${canal.nom}")
        canal.dire(JSONObject().put("ok", true).put("minutes", minutes()))
        principal.removeCallbacks(garde)
        principal.postDelayed(garde, 1_000)
    }

    /** Chaque seconde : durée écoulée, ou téléphone muet → on coupe. */
    private val garde = object : Runnable {
        override fun run() {
            if (actuel == null) return
            val t = SystemClock.elapsedRealtime()
            when {
                t > fin -> fermer("durée maximale atteinte")
                t - derniereVie > SILENCE_MAX_MS -> fermer("téléphone déconnecté")
                else -> principal.postDelayed(this, 1_000)
            }
        }
    }

    /** Le téléphone s'est déconnecté. */
    fun perdue(canal: Canal) {
        if (actuel === canal) fermer("téléphone déconnecté")
    }

    @Synchronized
    fun fermer(raison: String) {
        val canal = actuel ?: return
        actuel = null
        CameraPortal.fermer(CameraPortal.Usage.SURVEILLANCE)
        eteindre()
        Log.i(TAG, "Fermée : $raison")
        runCatching { canal.dire(JSONObject().put("ok", false).put("fin", true).put("message", raison)) }
        CameraPortal.publier()
    }

    /** L'écran doit être allumé pour que le témoin se voie. */
    @Suppress("DEPRECATION")
    private fun allumerEcran() {
        val pm = ctx!!.getSystemService(Context.POWER_SERVICE) as PowerManager
        eteindre()
        reveil = pm.newWakeLock(PowerManager.SCREEN_BRIGHT_WAKE_LOCK or PowerManager.ACQUIRE_CAUSES_WAKEUP, "portalos:surveillance").apply { acquire(61 * 60_000L) }
    }

    private fun eteindre() {
        reveil?.let { runCatching { if (it.isHeld) it.release() } }
        reveil = null
    }
}
