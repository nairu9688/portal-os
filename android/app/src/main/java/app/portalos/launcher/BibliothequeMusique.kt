package app.portalos.launcher

import android.content.ComponentName
import android.content.Context
import android.media.browse.MediaBrowser
import android.support.v4.media.session.MediaControllerCompat
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat
import android.os.Handler
import android.os.Looper
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject

/**
 * Bibliothèque d'Apple Music (ou d'une autre app de musique) par son service « MediaBrowser »,
 * celui qu'utilise Android Auto : parcourir les playlists et en lancer une, en aléatoire,
 * sans passer par l'écran de l'app.
 */
object BibliothequeMusique {
    private const val TAG = "PortalOS-Musique"
    private val principal = Handler(Looper.getMainLooper())
    private var navigateur: MediaBrowser? = null
    private var paquetConnecte = ""

    private fun service(paquet: String) = when (paquet) {
        "com.apple.android.music" -> ComponentName(paquet, "com.apple.android.music.player.MediaPlaybackService")
        else -> null
    }

    /** Se connecte au service de l'app (une fois), puis exécute `suite`. */
    private fun connecter(ctx: Context, paquet: String, suite: (MediaBrowser?) -> Unit) {
        principal.post {
            val existant = navigateur
            if (existant != null && existant.isConnected && paquetConnecte == paquet) return@post suite(existant)
            val composant = service(paquet) ?: return@post suite(null)
            var nav: MediaBrowser? = null
            nav = MediaBrowser(ctx.applicationContext, composant, object : MediaBrowser.ConnectionCallback() {
                override fun onConnected() {
                    Log.i(TAG, "Connecté à $paquet, racine = ${nav?.root}")
                    navigateur = nav
                    paquetConnecte = paquet
                    suite(nav)
                }

                override fun onConnectionFailed() {
                    Log.w(TAG, "Connexion refusée par $paquet")
                    suite(null)
                }

                override fun onConnectionSuspended() {
                    navigateur = null
                }
            }, null)
            nav.connect()
        }
    }

    /** Enfants d'un nœud de la bibliothèque (racine si `parent` est vide), en JSON, émis dans l'évènement « musique-liste ». */
    fun parcourir(ctx: Context, paquet: String, parent: String, demande: String) {
        connecter(ctx, paquet) { nav ->
            if (nav == null) return@connecter EvenementsWeb.emettre("musique-liste", JSONObject().put("demande", demande).put("erreur", "refus").toString())
            val noeud = parent.ifBlank { nav.root }
            nav.subscribe(noeud, object : MediaBrowser.SubscriptionCallback() {
                override fun onChildrenLoaded(parentId: String, enfants: MutableList<MediaBrowser.MediaItem>) {
                    Log.i(TAG, "Nœud « $parentId » : ${enfants.size} éléments : " + enfants.take(12).joinToString { "${it.description.title} [${if (it.isBrowsable) "dossier" else ""}${if (it.isPlayable) "jouable" else ""}]" })
                    val liste = JSONArray()
                    enfants.forEach {
                        liste.put(
                            JSONObject()
                                .put("id", it.mediaId)
                                .put("titre", it.description.title?.toString() ?: "")
                                .put("sousTitre", it.description.subtitle?.toString() ?: "")
                                .put("parcourable", it.isBrowsable)
                                .put("jouable", it.isPlayable),
                        )
                    }
                    nav.unsubscribe(parentId)
                    EvenementsWeb.emettre("musique-liste", JSONObject().put("demande", demande).put("parent", noeud).put("elements", liste).toString())
                }

                override fun onError(parentId: String) {
                    Log.w(TAG, "Nœud « $parentId » illisible")
                    EvenementsWeb.emettre("musique-liste", JSONObject().put("demande", demande).put("erreur", "noeud").toString())
                }
            })
        }
    }

    /**
     * Demande au lecteur de l'app de chercher et jouer (comme un assistant vocal) : une playlist, un artiste…
     * `type` : "playlist", "artiste", "album" ou vide. En aléatoire si demandé.
     */
    fun rechercher(ctx: Context, paquet: String, recherche: String, type: String, aleatoire: Boolean) {
        connecter(ctx, paquet) { nav ->
            if (nav == null) return@connecter
            val ctrl = MediaControllerCompat(ctx.applicationContext, MediaSessionCompat.Token.fromToken(nav.sessionToken))
            val t = ctrl.transportControls
            val extras = android.os.Bundle().apply {
                when (type) {
                    "playlist" -> {
                        putString(android.provider.MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/playlist")
                        putString("android.intent.extra.playlist", recherche)
                    }
                    "artiste" -> {
                        putString(android.provider.MediaStore.EXTRA_MEDIA_FOCUS, android.provider.MediaStore.Audio.Artists.ENTRY_CONTENT_TYPE)
                        putString(android.provider.MediaStore.EXTRA_MEDIA_ARTIST, recherche)
                    }
                    "album" -> {
                        putString(android.provider.MediaStore.EXTRA_MEDIA_FOCUS, android.provider.MediaStore.Audio.Albums.ENTRY_CONTENT_TYPE)
                        putString(android.provider.MediaStore.EXTRA_MEDIA_ALBUM, recherche)
                    }
                }
            }
            val mode = if (aleatoire) PlaybackStateCompat.SHUFFLE_MODE_ALL else PlaybackStateCompat.SHUFFLE_MODE_NONE
            runCatching { t.setShuffleMode(mode) }
            Log.i(TAG, "Recherche « $recherche » ($type) envoyée au lecteur de $paquet")
            t.playFromSearch(recherche, extras)
            principal.postDelayed({
                runCatching { t.setShuffleMode(mode) }
                Log.i(TAG, "Après recherche : ${ctrl.metadata?.description?.title} — état ${ctrl.playbackState?.state}")
            }, 3000)
        }
    }

    /**
     * Joue une playlist d'après son lien de partage (https://music.apple.com/…/playlist/…/pl.u-…) :
     * on demande au lecteur de jouer ce lien ; s'il ne sait pas, on renvoie faux et l'app s'ouvre sur la playlist.
     */
    fun jouerLien(ctx: Context, paquet: String, lien: String, aleatoire: Boolean) {
        connecter(ctx, paquet) { nav ->
            if (nav == null) return@connecter
            val ctrl = MediaControllerCompat(ctx.applicationContext, MediaSessionCompat.Token.fromToken(nav.sessionToken))
            val t = ctrl.transportControls
            val mode = if (aleatoire) PlaybackStateCompat.SHUFFLE_MODE_ALL else PlaybackStateCompat.SHUFFLE_MODE_NONE
            val avant = ctrl.metadata?.description?.title
            runCatching { t.setShuffleMode(mode) }
            Log.i(TAG, "Lecture du lien $lien")
            t.playFromUri(android.net.Uri.parse(lien), null)
            // On vérifie jusqu'à 8 s que la lecture a démarré (le premier morceau peut être en chargement),
            // puis on ramène Portal OS au premier plan si Apple Music s'est ouvert.
            fun verifier(essai: Int) {
                runCatching { t.setShuffleMode(mode) }
                val apres = ctrl.metadata?.description?.title
                val st = ctrl.playbackState?.state
                val enRoute = apres != avant && (st == PlaybackStateCompat.STATE_PLAYING || st == PlaybackStateCompat.STATE_BUFFERING)
                if (!enRoute && essai < 4) return principal.postDelayed({ verifier(essai + 1) }, 2000).let { }
                Log.i(TAG, "Après le lien : $apres (état $st, ${if (enRoute) "joué" else "pas joué"})")
                EvenementsWeb.emettre("musique-lien", JSONObject().put("lien", lien).put("joue", enRoute).toString())
                if (enRoute) {
                    ctx.startActivity(
                        android.content.Intent(ctx, MainActivity::class.java)
                            .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK or android.content.Intent.FLAG_ACTIVITY_REORDER_TO_FRONT),
                    )
                }
            }
            principal.postDelayed({ verifier(0) }, 2000)
        }
    }

    /** Joue un élément de la bibliothèque (playlist, album…), en aléatoire si demandé. */
    fun jouer(ctx: Context, paquet: String, mediaId: String, aleatoire: Boolean) {
        connecter(ctx, paquet) { nav ->
            if (nav == null) return@connecter
            // Contrôleur « compat » : c'est lui qui sait demander l'aléatoire (Apple Music utilise MediaSessionCompat).
            val ctrl = MediaControllerCompat(ctx.applicationContext, MediaSessionCompat.Token.fromToken(nav.sessionToken))
            val t = ctrl.transportControls
            val mode = if (aleatoire) PlaybackStateCompat.SHUFFLE_MODE_ALL else PlaybackStateCompat.SHUFFLE_MODE_NONE
            runCatching { t.setShuffleMode(mode) }
            t.playFromMediaId(mediaId, null)
            // Certaines apps remettent l'aléatoire à zéro en changeant de file : on le redemande juste après.
            principal.postDelayed({ runCatching { t.setShuffleMode(mode) } }, 1500)
        }
    }
}
