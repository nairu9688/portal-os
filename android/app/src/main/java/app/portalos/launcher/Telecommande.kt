package app.portalos.launcher

import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.util.Base64
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.InputStream
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit

/**
 * Télécommande : le Portal sert lui-même une page web (web/telecommande.html) sur le réseau local,
 * que l'iPhone ouvre dans Safari. Les commandes passent par un WebSocket.
 *
 * Sécurité : réseau local seulement ; association par un code à 6 chiffres affiché sur le Portal, valable
 * tant que l'écran d'association est ouvert et 5 essais au plus ; chaque téléphone reçoit ensuite un jeton
 * (seule son empreinte est gardée ici). Les en-têtes Host et Origin sont vérifiés, pour qu'un site web visité
 * depuis un appareil du réseau ne puisse pas piloter le Portal.
 */
object Telecommande {
    const val PORT = 8723
    private const val TAG = "PortalOS-Telecommande"
    private const val MAX_CLIENTS = 8
    private const val DUREE_CODE_MS = 5 * 60_000L

    private var ctx: Context? = null
    @Volatile private var pont: PortalBridge? = null
    @Volatile private var serveur: ServerSocket? = null
    @Volatile private var erreur: String? = null
    private val clients = CopyOnWriteArrayList<Client>()
    private val connexions = java.util.concurrent.atomic.AtomicInteger(0)

    @Volatile private var code: String? = null
    private var finCode = 0L
    private var essais = 0
    /** Clé de la caméra proposée par le QR code affiché en ce moment. */
    @Volatile private var cle: String? = null

    @Volatile private var web: JSONObject = JSONObject()
    private val hasard = SecureRandom()

    private val prefs get() = ctx!!.getSharedPreferences("telecommande", Context.MODE_PRIVATE)

    /* ---------------- Vie du serveur ---------------- */

    fun attacher(c: Context, p: PortalBridge) {
        ctx = c.applicationContext
        pont = p
        if (prefs.getBoolean("active", true)) demarrer()
    }

    fun detacher(p: PortalBridge) {
        if (pont === p) pont = null
    }

    fun activer(active: Boolean) {
        prefs.edit().putBoolean("active", active).apply()
        if (active) demarrer() else arreter()
        prevenirReglages()
    }

    @Synchronized
    private fun demarrer() {
        if (serveur != null) return
        val s = try {
            ServerSocket().apply { reuseAddress = true; bind(InetSocketAddress(PORT)) }
        } catch (e: Exception) {
            Log.w(TAG, "Port $PORT indisponible", e)
            erreur = "Le port $PORT est déjà utilisé"
            return
        }
        erreur = null
        serveur = s
        Thread {
            while (!s.isClosed) {
                val socket = try { s.accept() } catch (e: Exception) { break }
                if (connexions.get() >= 24) { runCatching { socket.close() }; continue }
                connexions.incrementAndGet()
                Thread {
                    try { servir(socket) } catch (e: Exception) { Log.d(TAG, "Connexion close : ${e.message}") }
                    finally { connexions.decrementAndGet(); runCatching { socket.close() } }
                }.apply { name = "telecommande-client"; isDaemon = true; start() }
            }
        }.apply { name = "telecommande"; isDaemon = true; start() }
        Log.i(TAG, "Télécommande prête : ${adresse()}")
    }

    @Synchronized
    private fun arreter() {
        runCatching { serveur?.close() }
        serveur = null
        code = null
        clients.forEach { it.fermer() }
    }

    /** Adresse IPv4 du Portal sur le Wi-Fi (un VPN éventuel est ignoré). */
    private fun ip(): String? = runCatching {
        NetworkInterface.getNetworkInterfaces().toList()
            .filter { it.isUp && !it.isLoopback && !it.isPointToPoint && !it.name.startsWith("tun") }
            .sortedByDescending { it.name.startsWith("wlan") }
            .flatMap { it.inetAddresses.toList() }
            .firstOrNull { it is java.net.Inet4Address && it.isSiteLocalAddress }?.hostAddress
    }.getOrNull()

    private fun adresse(): String? = ip()?.let { "http://$it:$PORT" }

    /* ---------------- Association des téléphones ---------------- */

    private fun appareils(): JSONArray = runCatching { JSONArray(prefs.getString("appareils", "[]")) }.getOrDefault(JSONArray())

    private fun empreinte(jeton: String): String =
        MessageDigest.getInstance("SHA-256").digest(jeton.toByteArray()).joinToString("") { "%02x".format(it) }

    private fun nouveauCode(): String = "%06d".format(hasard.nextInt(1_000_000))

    @Synchronized
    fun associer(ouvert: Boolean): String {
        essais = 0
        code = if (ouvert && serveur != null) nouveauCode() else null
        cle = if (code != null) Base64.encodeToString(ByteArray(32).also { hasard.nextBytes(it) }, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING) else null
        finCode = System.currentTimeMillis() + DUREE_CODE_MS
        return code ?: ""
    }

    fun cleEnAttente(): String = cle ?: ""

    /** Vérifie le code ; renvoie un jeton neuf, ou null. Cinq essais, puis il faut un nouveau code. */
    @Synchronized
    private fun verifierCode(propose: String, nom: String): String? {
        val attendu = code ?: return null
        if (System.currentTimeMillis() > finCode) { code = null; prevenirReglages(); return null }
        if (!MessageDigest.isEqual(attendu.toByteArray(), propose.toByteArray())) {
            if (++essais >= 5) { code = null; prevenirReglages() }
            return null
        }
        code = null // un code ne sert qu'une fois
        val octets = ByteArray(16).also { hasard.nextBytes(it) }
        val jeton = octets.joinToString("") { "%02x".format(it) }
        val h = empreinte(jeton)
        val liste = appareils()
        // On garde les 8 derniers téléphones.
        val garde = JSONArray()
        for (i in maxOf(0, liste.length() - 7) until liste.length()) garde.put(liste.get(i))
        garde.put(JSONObject().put("id", h.take(12)).put("h", h).put("nom", nom).put("date", System.currentTimeMillis()).put("cle", cle))
        cle = null
        prefs.edit().putString("appareils", garde.toString()).apply()
        prevenirReglages()
        return jeton
    }

    private fun jetonConnu(jeton: String): String? {
        if (jeton.length != 32) return null
        val h = empreinte(jeton)
        val l = appareils()
        for (i in 0 until l.length()) if (l.getJSONObject(i).optString("h") == h) return l.getJSONObject(i).optString("id")
        return null
    }

    /** Clé de la caméra d'un téléphone (null s'il a été associé avant qu'elle existe). */
    private fun cleDe(id: String): ByteArray? {
        val l = appareils()
        for (i in 0 until l.length()) l.getJSONObject(i).let { a ->
            if (a.optString("id") == id) return a.optString("cle").takeIf { it.length == 43 }?.let { Base64.decode(it, Base64.URL_SAFE) }
        }
        return null
    }

    @Synchronized
    fun oublier(id: String) {
        val l = appareils()
        val garde = JSONArray()
        if (id.isNotEmpty()) for (i in 0 until l.length()) if (l.getJSONObject(i).optString("id") != id) garde.put(l.get(i))
        prefs.edit().putString("appareils", garde.toString()).apply()
        clients.filter { id.isEmpty() || it.appareil == id }.forEach { it.fermer() }
        prevenirReglages()
    }

    fun infosJson(c: Context): String {
        if (ctx == null) ctx = c.applicationContext
        val l = appareils()
        val publics = JSONArray()
        for (i in 0 until l.length()) l.getJSONObject(i).let { a ->
            publics.put(JSONObject().put("id", a.optString("id")).put("nom", a.optString("nom")).put("date", a.optLong("date"))
                .put("camera", a.optString("cle").length == 43)
                .put("connecte", clients.any { it.appareil == a.optString("id") }))
        }
        return JSONObject()
            .put("active", serveur != null)
            .put("adresse", adresse() ?: JSONObject.NULL)
            .put("erreur", erreur ?: JSONObject.NULL)
            .put("pointeur", AppelMuse.instance != null)
            .put("codeValide", code != null)
            .put("appareils", publics)
            .toString()
    }

    private fun prevenirReglages() = EvenementsWeb.emettre("telecommande-infos", "{}")

    /* ---------------- HTTP ---------------- */

    private class Requete(val methode: String, val chemin: String, val entetes: Map<String, String>)

    private fun lireRequete(e: InputStream): Requete? {
        val octets = java.io.ByteArrayOutputStream()
        var fin = 0
        while (fin < 4) {
            val b = e.read()
            if (b < 0) return null
            octets.write(b)
            fin = if ((fin % 2 == 0 && b == 13) || (fin % 2 == 1 && b == 10)) fin + 1 else if (b == 13) 1 else 0
            if (octets.size() > 16 * 1024) return null
        }
        val lignes = octets.toString("ISO-8859-1").split("\r\n")
        val premiere = lignes[0].split(" ")
        if (premiere.size < 3) return null
        val entetes = lignes.drop(1).filter { ':' in it }.associate { it.substringBefore(':').trim().lowercase() to it.substringAfter(':').trim() }
        return Requete(premiere[0], premiere[1].substringBefore('?'), entetes)
    }

    private val hoteValide = Regex("""^(\d{1,3}(\.\d{1,3}){3}|localhost)(:\d{1,5})?$""")

    private fun servir(socket: Socket) {
        val a = socket.inetAddress
        if (!(a.isSiteLocalAddress || a.isLoopbackAddress || a.isLinkLocalAddress)) return
        socket.soTimeout = 15_000
        socket.tcpNoDelay = true
        val entree = BufferedInputStream(socket.getInputStream())
        val r = lireRequete(entree) ?: return
        val hote = r.entetes["host"] ?: return repondre(socket, 400, "text/plain", "Requête invalide".toByteArray())
        // Un nom de domaine qui pointerait vers le Portal (« DNS rebinding ») est refusé.
        if (!hoteValide.matches(hote)) return repondre(socket, 403, "text/plain", "Hôte refusé".toByteArray())
        val origine = r.entetes["origin"]
        if (origine != null && origine != "http://$hote") return repondre(socket, 403, "text/plain", "Origine refusée".toByteArray())

        when {
            r.methode == "GET" && r.chemin == "/ws" && r.entetes["upgrade"]?.lowercase() == "websocket" -> {
                if (origine == null) return repondre(socket, 403, "text/plain", "Origine absente".toByteArray())
                webSocket(socket, entree, r)
            }
            r.methode == "GET" && r.chemin == "/" -> fichier(socket, "telecommande.html")
            r.methode == "GET" && Regex("^/assets/[A-Za-z0-9_.-]+$").matches(r.chemin) -> fichier(socket, r.chemin.drop(1))
            r.methode == "POST" && r.chemin == "/api/associer" -> {
                val n = r.entetes["content-length"]?.toIntOrNull() ?: 0
                if (n !in 1..1024) return repondre(socket, 400, "text/plain", ByteArray(0))
                val corps = ByteArray(n)
                var lu = 0
                while (lu < n) { val k = entree.read(corps, lu, n - lu); if (k < 0) return; lu += k }
                val propose = runCatching { JSONObject(String(corps)).optString("code") }.getOrDefault("")
                val ua = r.entetes["user-agent"] ?: ""
                val nom = when {
                    "iPhone" in ua -> "iPhone"; "iPad" in ua -> "iPad"; "Android" in ua -> "Android"; "Macintosh" in ua -> "Mac"; else -> "Navigateur"
                }
                val jeton = verifierCode(propose, nom)
                if (jeton == null) {
                    val raison = if (code == null) "Ce code n'est plus valable. Affiche-en un nouveau sur le Portal." else "Code incorrect."
                    repondre(socket, 403, "application/json", JSONObject().put("erreur", raison).toString().toByteArray())
                } else repondre(socket, 200, "application/json", JSONObject().put("jeton", jeton).toString().toByteArray())
            }
            else -> repondre(socket, 404, "text/plain", "Introuvable".toByteArray())
        }
    }

    private fun fichier(socket: Socket, chemin: String) {
        val octets = runCatching { ctx!!.assets.open("web/$chemin").use { it.readBytes() } }.getOrNull()
            ?: return repondre(socket, 404, "text/plain", "Introuvable".toByteArray())
        val type = when (chemin.substringAfterLast('.')) {
            "html" -> "text/html; charset=utf-8"; "js" -> "text/javascript; charset=utf-8"; "css" -> "text/css; charset=utf-8"
            "svg" -> "image/svg+xml"; "png" -> "image/png"; "jpg" -> "image/jpeg"; "woff2" -> "font/woff2"; "woff" -> "font/woff"
            else -> "application/octet-stream"
        }
        repondre(socket, 200, type, octets, cache = chemin.startsWith("assets/"))
    }

    private fun repondre(socket: Socket, statut: Int, type: String, corps: ByteArray, cache: Boolean = false) {
        val libelle = mapOf(200 to "OK", 400 to "Bad Request", 403 to "Forbidden", 404 to "Not Found")[statut] ?: "OK"
        val tete = "HTTP/1.1 $statut $libelle\r\nContent-Type: $type\r\nContent-Length: ${corps.size}\r\n" +
            "Cache-Control: ${if (cache) "public, max-age=31536000, immutable" else "no-store"}\r\n" +
            "X-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n\r\n"
        socket.getOutputStream().apply { write(tete.toByteArray()); write(corps); flush() }
    }

    /* ---------------- WebSocket ---------------- */

    private class Client(val socket: Socket) {
        val file = LinkedBlockingQueue<ByteArray>(300)
        @Volatile var ferme = false
        @Volatile var appareil = ""
        @Volatile var pochette: String? = null
        @Volatile var canal: Surveillance.Canal? = null

        fun envoyer(o: JSONObject) = trame(1, o.toString().toByteArray())

        fun trame(type: Int, donnees: ByteArray) {
            val n = donnees.size
            val tete = when {
                n < 126 -> byteArrayOf((0x80 or type).toByte(), n.toByte())
                n < 65536 -> byteArrayOf((0x80 or type).toByte(), 126, (n shr 8).toByte(), n.toByte())
                else -> byteArrayOf((0x80 or type).toByte(), 127, 0, 0, 0, 0, (n shr 24).toByte(), (n shr 16).toByte(), (n shr 8).toByte(), n.toByte())
            }
            // Téléphone qui ne suit plus : on coupe, il se reconnectera.
            if (!file.offer(tete + donnees)) fermer()
        }

        fun fermer() {
            ferme = true
            runCatching { socket.close() }
        }
    }

    private fun webSocket(socket: Socket, entree: InputStream, r: Requete) {
        val cle = r.entetes["sec-websocket-key"] ?: return
        val accepte = Base64.encodeToString(MessageDigest.getInstance("SHA-1").digest((cle + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").toByteArray()), Base64.NO_WRAP)
        val sortie = socket.getOutputStream()
        sortie.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: $accepte\r\n\r\n".toByteArray())
        sortie.flush()
        val client = Client(socket)
        Thread {
            try {
                while (!client.ferme) client.file.poll(1, TimeUnit.SECONDS)?.let { sortie.write(it); sortie.flush() }
            } catch (e: Exception) { client.fermer() }
        }.apply { name = "telecommande-envoi"; isDaemon = true; start() }
        try {
            // Le premier message doit être le jeton (15 s), sinon on raccroche.
            val premier = lireMessage(entree, client) ?: return
            val m = runCatching { JSONObject(premier) }.getOrNull() ?: return
            val id = if (m.optString("t") == "jeton") jetonConnu(m.optString("v")) else null
            if (id == null) {
                client.envoyer(JSONObject().put("t", "refuse"))
                Thread.sleep(300)
                return
            }
            if (clients.size >= MAX_CLIENTS) clients.firstOrNull()?.fermer()
            client.appareil = id
            cleDe(id)?.let { cle ->
                val nom = appareils().let { l -> (0 until l.length()).map { l.getJSONObject(it) }.firstOrNull { it.optString("id") == id }?.optString("nom") } ?: "Téléphone"
                // Images : on saute celles que le téléphone n'a pas le temps de recevoir, au lieu de prendre du retard.
                client.canal = Surveillance.Canal(cle, nom, { client.envoyer(it) }, { o -> (client.file.size < 6).also { if (it) client.trame(2, o) } })
            }
            clients += client
            prevenirReglages()
            // Le téléphone envoie un signe de vie toutes les 15 s.
            socket.soTimeout = 45_000
            envoyerTout(client)
            while (!client.ferme) {
                val texte = lireMessage(entree, client) ?: break
                runCatching { traiter(client, JSONObject(texte)) }.onFailure { Log.w(TAG, "Commande ignorée", it) }
            }
        } finally {
            client.fermer()
            client.canal?.let { Surveillance.perdue(it) }
            if (clients.remove(client)) prevenirReglages()
        }
    }

    private fun octet(e: InputStream): Int = e.read().also { if (it < 0) throw java.io.EOFException() }

    /** Lit un message texte complet ; null si la connexion se ferme. */
    private fun lireMessage(e: InputStream, client: Client): String? {
        val message = java.io.ByteArrayOutputStream()
        while (true) {
            val b0 = octet(e)
            val b1 = octet(e)
            val type = b0 and 0x0f
            var n = (b1 and 0x7f).toLong()
            if (n == 126L) n = (octet(e).toLong() shl 8) or octet(e).toLong()
            else if (n == 127L) { n = 0; repeat(8) { n = (n shl 8) or octet(e).toLong() } }
            // Un navigateur masque toujours ses messages ; les nôtres sont petits.
            if (b1 and 0x80 == 0 || n < 0 || message.size() + n > 64 * 1024) return null
            val masque = ByteArray(4) { octet(e).toByte() }
            val d = ByteArray(n.toInt()) { i -> (octet(e) xor masque[i % 4].toInt()).toByte() }
            when (type) {
                8 -> return null
                9 -> client.trame(10, d)
                10 -> Unit
                0, 1 -> {
                    message.write(d)
                    if (b0 and 0x80 != 0) return message.toString("UTF-8")
                }
                else -> return null
            }
        }
    }

    /* ---------------- État envoyé aux téléphones ---------------- */

    private fun controles(): JSONObject? = ctx?.let { c ->
        Controles.etat(c, c.getSystemService(Context.AUDIO_SERVICE) as AudioManager)
    }

    /** La pochette pèse lourd : elle part à part, et seulement quand elle change. */
    private fun envoyerMedia(client: Client, json: String) {
        val m = runCatching { JSONObject(json) }.getOrNull()
        val pochette = m?.optString("pochette")?.takeIf { it.startsWith("data:") }
        m?.remove("pochette")
        client.envoyer(JSONObject().put("t", "media").put("v", m ?: JSONObject.NULL))
        if (client.pochette != pochette) {
            client.pochette = pochette
            client.envoyer(JSONObject().put("t", "pochette").put("v", pochette ?: JSONObject.NULL))
        }
    }

    private fun envoyerCamera(client: Client) {
        client.envoyer(JSONObject().put("t", "camera").put("v", CameraPortal.etat()).put("defi", client.canal?.defi ?: JSONObject.NULL))
    }

    fun etatCamera() = clients.forEach { envoyerCamera(it) }

    private fun envoyerTout(client: Client) {
        envoyerCamera(client)
        client.envoyer(JSONObject().put("t", "bonjour").put("pointeur", AppelMuse.instance != null).put("heure", System.currentTimeMillis()))
        controles()?.let { client.envoyer(JSONObject().put("t", "controles").put("v", it)) }
        client.envoyer(JSONObject().put("t", "web").put("v", web))
        envoyerMedia(client, LectureEnCours.etatJson())
    }

    /** Évènements déjà émis pour l'interface : ceux qui intéressent le téléphone sont recopiés. */
    fun surEvenement(nom: String, charge: String) {
        if (clients.isEmpty()) return
        when (nom) {
            "media" -> clients.forEach { envoyerMedia(it, charge) }
            "controles" -> runCatching { JSONObject(charge) }.getOrNull()?.let { o -> diffuser(JSONObject().put("t", "controles").put("v", o)) }
        }
    }

    private fun diffuser(o: JSONObject) = clients.forEach { it.envoyer(o) }

    fun etatWeb(json: String) {
        web = runCatching { JSONObject(json) }.getOrNull() ?: return
        diffuser(JSONObject().put("t", "web").put("v", web))
    }

    fun reponseWeb(id: String, json: String) {
        val r = runCatching { JSONObject(json) }.getOrDefault(JSONObject())
        diffuser(JSONObject().put("t", "reponse").put("id", id).put("v", r))
    }

    /* ---------------- Commandes ---------------- */

    private fun ramenerPortalOs() {
        val c = ctx ?: return
        if (AssistantFlottant.portalOsVisible) return
        runCatching { c.startActivity(Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)) }
    }

    private fun traiter(client: Client, m: JSONObject) {
        val p = pont
        val v = m.optString("v")
        val main = AppelMuse.instance
        when (m.optString("t")) {
            "vie" -> client.envoyer(JSONObject().put("t", "vie"))
            // Caméra : les ordres sont chiffrés, sauf « tout couper », qui doit toujours marcher.
            "cam" -> client.canal?.let { Surveillance.ordre(it, v) }
            "camera-couper" -> CameraPortal.autoriser(false)
            // Pointeur et touches : par le service d'accessibilité, dans toutes les apps.
            "curseur" -> main?.deplacerPointeur(m.optDouble("dx", 0.0).toFloat(), m.optDouble("dy", 0.0).toFloat())
            "toucher" -> main?.toucherPointeur(long = false)
            "appui-long" -> main?.toucherPointeur(long = true)
            "defiler" -> main?.defiler(m.optDouble("dx", 0.0).toFloat(), m.optDouble("dy", 0.0).toFloat())
            "retour" -> main?.retour()
            "accueil" -> {
                ramenerPortalOs()
                EvenementsWeb.emettre("telecommande", JSONObject().put("id", "").put("action", "ecran").put("v", "accueil").toString())
            }
            "texte" -> {
                val ok = main?.ecrire(v.take(2000)) ?: false
                client.envoyer(JSONObject().put("t", "reponse").put("id", m.optString("id")).put("v",
                    JSONObject().put("ok", ok).put("message", if (ok) "Texte envoyé" else "Touche d'abord un champ de texte sur le Portal")))
            }
            // Musique, volume, luminosité.
            "media" -> LectureEnCours.commande(v, m.optDouble("pos", 0.0).toLong())
            "volume" -> p?.setVolume(m.optInt("v"))
            "luminosite" -> p?.setSystemBrightness(m.optDouble("v", 0.5))
            // Apps installées (avec leurs icônes), à la demande.
            "apps" -> {
                val liste = p?.listApps()?.let { JSONArray(it) } ?: JSONArray()
                client.envoyer(JSONObject().put("t", "apps").put("v", liste))
                for (i in 0 until liste.length()) {
                    if (client.ferme) return
                    val pkg = liste.getJSONObject(i).getString("package")
                    client.envoyer(JSONObject().put("t", "icone").put("pkg", pkg).put("v", p?.getAppIcon(pkg) ?: ""))
                }
            }
            "app" -> p?.launchApp(v)
            // Le reste (écrans, thème, veille, playlists, post-it…) est l'affaire de l'interface.
            "web" -> {
                if (m.optBoolean("devant", true)) ramenerPortalOs()
                EvenementsWeb.emettre("telecommande", JSONObject().put("id", m.optString("id")).put("action", m.optString("action")).put("v", v).toString())
            }
        }
    }
}
