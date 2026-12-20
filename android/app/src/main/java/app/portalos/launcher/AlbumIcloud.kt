package app.portalos.launcher

import android.content.Context
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.os.Build
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Album partagé iCloud (lien public « photos.icloud.com/shared/album/<code> »), lu sans compte :
 * 1. `records/resolve` (CloudKit, base publique) donne la zone de l'album et un jeton anonyme ;
 * 2. `records/query` liste les photos (CPLMaster + CPLAsset), par pages ;
 * 3. chaque original (HEIC ou JPEG) est téléchargé, réduit à 1600 px et réenregistré en JPEG,
 *    sans métadonnées (donc sans position GPS), dans files/veille/.
 * L'interface lit files/veille/index.json et les images via https://appassets.androidplatform.net/veille/.
 */
object AlbumIcloud {
    private const val TAG = "PortalOS"
    private const val CONTENEUR = "https://ckdatabasews.icloud.com/database/1/com.apple.photos.cloud/production"
    private const val COTE_MAX = 1600
    private val executeur = Executors.newSingleThreadExecutor()
    private val enCours = AtomicBoolean(false)

    fun dossier(ctx: Context) = File(ctx.filesDir, "veille").apply { mkdirs() }
    fun index(ctx: Context) = File(dossier(ctx), "index.json")

    /** Liste actuelle (JSON), vide si jamais synchronisé. */
    fun liste(ctx: Context): String = index(ctx).takeIf { it.exists() }?.readText() ?: "[]"

    /** Code de l'album depuis son lien. */
    fun code(lien: String): String? =
        Regex("shared/album/([A-Za-z0-9_-]+)").find(lien)?.groupValues?.get(1)

    fun synchroniser(ctx: Context, lien: String) {
        val code = code(lien) ?: return emettre("veille-sync", JSONObject().put("erreur", "Lien d'album non reconnu"))
        if (!enCours.compareAndSet(false, true)) return
        executeur.execute {
            try {
                faire(ctx.applicationContext, code)
            } catch (e: Exception) {
                Log.w(TAG, "Album iCloud", e)
                emettre("veille-sync", JSONObject().put("erreur", e.message ?: "Album inaccessible"))
            } finally {
                enCours.set(false)
            }
        }
    }

    private fun faire(ctx: Context, code: String) {
        // 1. Résolution du lien
        val res = post("$CONTENEUR/public/records/resolve", JSONObject().put("shortGUIDs", JSONArray().put(JSONObject().put("value", code))))
            .getJSONArray("results").getJSONObject(0)
        val zone = res.getJSONObject("zoneID")
        val acces = res.getJSONObject("anonymousPublicAccess")
        val partition = acces.getString("databasePartition").replace(":443", "")
        val jeton = java.net.URLEncoder.encode(acces.getString("token"), "UTF-8")
        val titre = res.optJSONObject("share")?.optJSONObject("fields")?.optJSONObject("cloudkit.title")?.optString("value")
            ?.takeIf { it.isNotBlank() } ?: "Album partagé"

        // 2. Liste des photos, page par page
        data class Photo(val id: String, val url: String, val type: String)
        val photos = mutableListOf<Photo>()
        val dates = HashMap<String, Long>()
        var suite: String? = null
        var pages = 0
        do {
            val corps = JSONObject()
                .put("query", JSONObject().put("recordType", "CPLAssetAndMasterByAssetDateWithoutHiddenOrDeleted")
                    .put("filterBy", JSONArray().put(JSONObject().put("fieldName", "direction").put("comparator", "EQUALS")
                        .put("fieldValue", JSONObject().put("value", "DESCENDING").put("type", "STRING")))))
                .put("zoneID", zone).put("resultsLimit", 200)
            if (suite != null) corps.put("continuationMarker", suite)
            val page = post("$partition/database/1/com.apple.photos.cloud/production/shared/records/query?publicAccessAuthToken=$jeton", corps)
            val records = page.optJSONArray("records") ?: JSONArray()
            for (i in 0 until records.length()) {
                val r = records.getJSONObject(i)
                val f = r.optJSONObject("fields") ?: continue
                when (r.optString("recordType")) {
                    "CPLMaster" -> {
                        val type = f.optJSONObject("resOriginalFileType")?.optString("value") ?: ""
                        if (type != "public.heic" && type != "public.jpeg") continue
                        val url = f.optJSONObject("resOriginalRes")?.optJSONObject("value")?.optString("downloadURL") ?: continue
                        photos += Photo(r.getString("recordName"), url.replace("\${f}", "photo"), type)
                    }
                    "CPLAsset" -> {
                        val ref = f.optJSONObject("masterRef")?.optJSONObject("value")?.optString("recordName") ?: continue
                        f.optJSONObject("assetDate")?.optLong("value")?.let { dates[ref] = it }
                    }
                }
            }
            suite = page.optString("continuationMarker").takeIf { it.isNotEmpty() }
            pages++
        } while (suite != null && pages < 20)

        // 3. Téléchargement et conversion (seulement les nouvelles photos)
        val dir = dossier(ctx)
        val gardes = HashSet<String>()
        val sortie = JSONArray()
        photos.forEachIndexed { n, p ->
            val nom = p.id.replace(Regex("[^A-Za-z0-9_-]"), "_")
            val fichier = File(dir, "$nom.jpg")
            gardes += fichier.name
            if (!fichier.exists()) {
                runCatching { convertir(telecharger(p.url), fichier) }.onFailure { Log.w(TAG, "Photo ignorée ${p.id}", it) }
                if (n % 5 == 0) emettre("veille-sync", JSONObject().put("fait", n + 1).put("total", photos.size))
            }
            // Liste mise à jour au fil de l'eau : une synchro interrompue laisse quand même toutes les photos déjà prêtes.
            if (n > 0 && n % 20 == 0 && sortie.length() > 0) {
                index(ctx).writeText(sortie.toString())
                emettre("veille-photos", sortie.toString())
            }
            if (fichier.exists()) {
                val o = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
                android.graphics.BitmapFactory.decodeFile(fichier.path, o)
                sortie.put(JSONObject()
                    .put("id", nom)
                    .put("url", "https://appassets.androidplatform.net/veille/${fichier.name}")
                    .put("largeur", o.outWidth).put("hauteur", o.outHeight)
                    .put("date", dates[p.id] ?: 0L)
                    .put("album", titre))
            }
        }
        // Photos retirées de l'album : supprimées du Portal aussi.
        dir.listFiles()?.forEach { if (it.name.endsWith(".jpg") && it.name !in gardes) it.delete() }
        index(ctx).writeText(sortie.toString())
        emettre("veille-photos", sortie.toString())
        emettre("veille-sync", JSONObject().put("fait", sortie.length()).put("total", photos.size).put("termine", true))
    }

    private fun convertir(donnees: ByteArray, fichier: File) {
        val bitmap: Bitmap = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            ImageDecoder.decodeBitmap(ImageDecoder.createSource(java.nio.ByteBuffer.wrap(donnees))) { decodeur, info, _ ->
                val l = info.size.width; val h = info.size.height
                val echelle = minOf(1f, COTE_MAX.toFloat() / maxOf(l, h))
                decodeur.setTargetSize((l * echelle).toInt().coerceAtLeast(1), (h * echelle).toInt().coerceAtLeast(1))
                decodeur.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
            }
        } else {
            android.graphics.BitmapFactory.decodeByteArray(donnees, 0, donnees.size) ?: error("Image illisible")
        }
        val tmp = File(fichier.path + ".tmp")
        tmp.outputStream().use { bitmap.compress(Bitmap.CompressFormat.JPEG, 85, it) }
        bitmap.recycle()
        tmp.renameTo(fichier)
    }

    private fun post(url: String, corps: JSONObject): JSONObject {
        val c = (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"; doOutput = true; connectTimeout = 15000; readTimeout = 30000
            setRequestProperty("Content-Type", "text/plain")
            setRequestProperty("Origin", "https://www.icloud.com")
        }
        c.outputStream.use { it.write(corps.toString().toByteArray()) }
        if (c.responseCode !in 200..299) error("iCloud a répondu ${c.responseCode}")
        return JSONObject(c.inputStream.bufferedReader().readText())
    }

    private fun telecharger(url: String): ByteArray {
        val c = (URL(url).openConnection() as HttpURLConnection).apply { connectTimeout = 15000; readTimeout = 60000 }
        if (c.responseCode !in 200..299) error("Téléchargement ${c.responseCode}")
        return c.inputStream.use { it.readBytes() }
    }

    private fun emettre(nom: String, json: Any) = EvenementsWeb.emettre(nom, json.toString())
}
