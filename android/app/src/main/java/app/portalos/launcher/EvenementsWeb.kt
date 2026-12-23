package app.portalos.launcher

import android.os.Handler
import android.os.Looper
import android.webkit.WebView
import org.json.JSONObject

/**
 * Envoie des évènements à l'interface web : window.__portal.emit(nom, json).
 * Les évènements reçus avant la fin du chargement de la page sont mis en attente.
 */
object EvenementsWeb {
    private val principal = Handler(Looper.getMainLooper())
    private var webView: WebView? = null
    private var pret = false
    private val enAttente = mutableListOf<String>()

    fun attacher(vue: WebView) {
        webView = vue
        pret = false
    }

    fun detacher(vue: WebView) {
        if (webView === vue) {
            webView = null
            pret = false
        }
    }

    /** Appelé quand la page a fini de charger. */
    fun pageChargee() {
        principal.post {
            pret = true
            enAttente.forEach { executer(it) }
            enAttente.clear()
        }
    }

    fun emettre(nom: String, charge: String) {
        val script = "window.__portal && window.__portal.emit(${JSONObject.quote(nom)}, ${JSONObject.quote(charge)})"
        principal.post {
            if (pret) executer(script)
            else {
                // Page pas encore prête : on garde les derniers évènements, sans gonfler la mémoire.
                if (enAttente.size >= 100) enAttente.removeAt(0)
                enAttente += script
            }
        }
        Telecommande.surEvenement(nom, charge)
    }

    fun resoudre(id: String, charge: String) {
        val script = "window.__portal && window.__portal.resolve(${JSONObject.quote(id)}, ${JSONObject.quote(charge)})"
        principal.post { executer(script) }
    }

    private fun executer(script: String) {
        webView?.evaluateJavascript(script, null)
    }
}
