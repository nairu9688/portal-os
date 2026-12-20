package app.portalos.launcher

import android.app.Activity
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.os.IBinder
import android.util.Log
import de.blinkt.openvpn.api.IOpenVPNAPIService
import de.blinkt.openvpn.api.IOpenVPNStatusCallback
import org.json.JSONObject
import java.io.File

/**
 * VPN espagnol pour le direct de RTVE, piloté par l'app libre « OpenVPN for Android »
 * (de.blinkt.openvpn) à travers son API publique.
 *
 * Le profil (serveur CyberGhost Espagne, certificats et identifiants) est un secret :
 * il est déposé par le Mac dans files/vpn-espagne.ovpn (tools/portal-vpn.sh) et n'est jamais dans le dépôt.
 *
 * Deux autorisations sont demandées une seule fois : OpenVPN for Android demande si Portal OS peut le piloter,
 * puis Android demande l'autorisation de créer un VPN.
 */
object VpnEspagne {
    const val PAQUET = "de.blinkt.openvpn"
    const val AUTORISATION_APP = 51
    const val AUTORISATION_VPN = 52

    private var service: IOpenVPNAPIService? = null
    private var lie = false
    private var aDemarrer: Activity? = null
    private var appCtx: Context? = null
    var etat = "NOPROCESS"
        private set
    var message = ""
        private set

    private fun profil(ctx: Context) = File(ctx.filesDir, "vpn-espagne.ovpn")

    /** Nom du serveur lu dans le profil (ligne « remote »). */
    fun serveur(ctx: Context): String =
        runCatching { profil(ctx).readLines().firstOrNull { it.startsWith("remote ") }?.split(" ")?.getOrNull(1) }.getOrNull() ?: ""

    fun installe(ctx: Context) = runCatching { ctx.packageManager.getPackageInfo(PAQUET, 0) }.isSuccess

    fun etatJson(ctx: Context): String = JSONObject()
        .put("app", installe(ctx))
        .put("profil", profil(ctx).exists())
        .put("etat", etat)
        .put("message", message)
        .put("serveur", serveur(ctx))
        .toString()

    private fun publier(ctx: Context) = EvenementsWeb.emettre("vpn", etatJson(ctx))

    private val rappel = object : IOpenVPNStatusCallback.Stub() {
        override fun newStatus(uuid: String?, state: String?, msg: String?, level: String?) {
            etat = state ?: etat
            message = msg ?: ""
            appCtx?.let { publier(it) }
        }
    }

    private fun connexion(ctx: Context) = object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName?, binder: IBinder?) {
            service = IOpenVPNAPIService.Stub.asInterface(binder)
            runCatching { service?.registerStatusCallback(rappel) }
                .onFailure { Log.w(MainActivity.TAG, "VPN : rappel d'état refusé", it) }
            aDemarrer?.let { poursuivre(it) }
        }

        override fun onServiceDisconnected(name: ComponentName?) {
            service = null
            lie = false
            etat = "NOPROCESS"
            publier(ctx)
        }
    }

    private fun lier(activity: Activity) {
        if (lie) return
        val intent = Intent(IOpenVPNAPIService::class.java.name).setPackage(PAQUET)
        lie = activity.applicationContext.bindService(intent, connexion(activity.applicationContext), Context.BIND_AUTO_CREATE)
        if (!lie) {
            etat = "ERREUR"
            message = "OpenVPN for Android est introuvable"
            publier(activity)
        }
    }

    /** Lance le VPN : demande les autorisations si besoin, puis démarre le profil Espagne. */
    fun demarrer(activity: Activity) {
        aDemarrer = activity
        appCtx = activity.applicationContext
        if (!installe(activity) || !profil(activity).exists()) {
            etat = "ERREUR"
            message = if (!installe(activity)) "OpenVPN for Android n'est pas installé" else "Profil VPN absent"
            publier(activity)
            return
        }
        etat = "PREPARATION"
        publier(activity)
        if (service == null) lier(activity) else poursuivre(activity)
    }

    /** Étape suivante du démarrage : autorisations, puis connexion. */
    fun poursuivre(activity: Activity) {
        val s = service ?: return
        runCatching {
            s.prepare(activity.packageName)?.let {
                activity.startActivityForResult(it, AUTORISATION_APP)
                return
            }
            s.prepareVPNService()?.let {
                activity.startActivityForResult(it, AUTORISATION_VPN)
                return
            }
            s.startVPN(profil(activity).readText())
        }.onFailure {
            Log.w(MainActivity.TAG, "VPN : démarrage impossible", it)
            etat = "ERREUR"
            message = it.message ?: "Démarrage impossible"
            publier(activity)
        }
    }

    /** Retour d'une des deux autorisations. */
    fun resultat(activity: Activity, requestCode: Int, ok: Boolean): Boolean {
        if (requestCode != AUTORISATION_APP && requestCode != AUTORISATION_VPN) return false
        if (ok) poursuivre(activity) else {
            etat = "REFUSE"
            message = "Autorisation refusée"
            publier(activity)
        }
        return true
    }

    fun arreter(ctx: Context) {
        aDemarrer = null
        runCatching { service?.disconnect() }
        etat = "NOPROCESS"
        message = ""
        publier(ctx)
    }
}
