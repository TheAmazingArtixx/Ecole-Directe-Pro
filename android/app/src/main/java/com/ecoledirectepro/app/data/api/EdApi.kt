package com.ecoledirectepro.app.data.api

import com.ecoledirectepro.app.data.ApiError
import com.ecoledirectepro.app.data.TrustedDeviceTokens
import com.ecoledirectepro.app.data.apiErrorMessage
import com.ecoledirectepro.app.data.encodeUriComponent
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.SocketTimeoutException
import java.util.concurrent.TimeUnit

/**
 * Client bas niveau de l'API v3 ÉcoleDirecte, appelée directement depuis Android
 * (pas de CORS côté application native, donc pas besoin du proxy Netlify).
 *
 * Connexion :
 * 1. GET /v3/login.awp?gtk=1 → cookies GTK + cookie compagnon.
 * 2. POST /v3/login.awp avec X-Gtk, le cookie GTK et identifiant / mot de passe
 *    encodés avec encodeURIComponent (comme le site officiel, sinon code 505).
 * 3. Code 250 → QCM : POST /v3/connexion/doubleauth.awp?verbe=get puis verbe=post.
 *    La proposition envoyée dans `choix` est la valeur Base64 brute.
 * 4. POST /v3/login.awp avec les jetons X-Token / 2FA-Token du QCM et cn / cv.
 */
class EdApi(initToken: String = "", initTwoFaToken: String = "") {

    companion object {
        const val API_VERSION = "4.75.0"
        private const val BASE_URL = "https://api.ecoledirecte.com"
        private const val USER_AGENT =
            "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"

        private val httpClient: OkHttpClient by lazy {
            OkHttpClient.Builder()
                .connectTimeout(20, TimeUnit.SECONDS)
                .readTimeout(30, TimeUnit.SECONDS)
                .writeTimeout(30, TimeUnit.SECONDS)
                .followRedirects(true)
                .build()
        }
    }

    var token: String = initToken
    var twoFaToken: String = initTwoFaToken

    private var gtk = ""
    private var gtkCookie = ""

    /** Appelé quand X-Token / 2FA-Token changent (rotation pendant les requêtes). */
    var onTokens: ((token: String?, twoFaToken: String?) -> Unit)? = null

    data class EdLoginResult(
        val code: Int,
        val message: String?,
        val token: String,
        val twoFaToken: String,
        val data: JSONObject,
    )

    data class EdResult(
        val code: Int,
        val message: String?,
        val rawData: Any?,
        val token: String? = null,
    ) {
        /** Corps `data` quand c'est un objet JSON (sinon objet vide). */
        val data: JSONObject get() = rawData as? JSONObject ?: JSONObject()
        /** Corps `data` quand c'est un tableau JSON (ex. emploi du temps). */
        val dataArray: JSONArray? get() = rawData as? JSONArray
    }

    private fun parseJson(text: String): JSONObject {
        if (text.isBlank()) {
            throw ApiError("La réponse d'ÉcoleDirecte est vide. Réessaie dans un instant.", code = 502)
        }
        return try {
            JSONObject(text)
        } catch (_: Exception) {
            throw ApiError("La réponse d'ÉcoleDirecte est illisible. Réessaie dans un instant.", code = 502)
        }
    }

    private fun errorFromResponse(response: Response, text: String): ApiError {
        var code: Int? = null
        var message: String? = null
        try {
            val parsed = JSONObject(text)
            if (parsed.has("code") && !parsed.isNull("code")) {
                code = parsed.optInt("code").takeIf { it != 0 } ?: null
            }
            if (parsed.has("message") && !parsed.isNull("message")) {
                message = parsed.optString("message").takeIf { it.isNotBlank() }
            }
        } catch (_: Exception) {
            /* réponse non JSON (page d'erreur ÉcoleDirecte, etc.) */
        }
        val finalCode = code ?: response.code
        return ApiError(apiErrorMessage(finalCode, message), code = finalCode, status = response.code)
    }

    private fun execute(request: Request, binary: Boolean = false): Pair<Response, ByteArray> {
        val response: Response = try {
            httpClient.newCall(request).execute()
        } catch (error: SocketTimeoutException) {
            throw ApiError("ÉcoleDirecte met trop de temps à répondre. Réessaie dans un instant.")
        } catch (error: IOException) {
            throw ApiError("Impossible de joindre le serveur. Vérifie ta connexion puis réessaie.")
        }
        response.use { res ->
            val bytes = try {
                res.body?.bytes() ?: ByteArray(0)
            } catch (_: IOException) {
                throw ApiError("Impossible de joindre le serveur. Vérifie ta connexion puis réessaie.")
            }
            if (!res.isSuccessful) {
                val text = if (binary) "" else String(bytes, Charsets.UTF_8)
                throw errorFromResponse(res, text)
            }
            return res to bytes
        }
    }

    private fun buildUrl(path: String, query: String): String =
        if (query.isBlank()) "$BASE_URL$path" else "$BASE_URL$path?$query"

    private fun request(
        path: String,
        query: String = "",
        method: String = "POST",
        body: JSONObject? = null,
        headers: Map<String, String> = emptyMap(),
        binary: Boolean = false,
    ): Pair<Response, ByteArray> {
        val builder = Request.Builder()
            .url(buildUrl(path, query))
            .header("Accept", if (binary) "*/*" else "application/json, text/plain, */*")
            .header("Accept-Language", "fr-FR,fr;q=0.9,en;q=0.7")
            .header("User-Agent", USER_AGENT)
            .header("Origin", "https://www.ecoledirecte.com")
            .header("Referer", "https://www.ecoledirecte.com/")
        for ((name, value) in headers) {
            if (value.isNotBlank()) builder.header(name, value)
        }
        if (method == "GET") {
            builder.get()
        } else {
            val payload = "data=${encodeUriComponent((body ?: JSONObject()).toString())}"
            builder.post(payload.toRequestBody("application/x-www-form-urlencoded; charset=UTF-8".toMediaType()))
        }
        return execute(builder.build(), binary)
    }

    private fun gtkHeaders(): Map<String, String> {
        val headers = mutableMapOf<String, String>()
        if (gtk.isNotBlank()) headers["X-Gtk"] = gtk
        if (gtkCookie.isNotBlank()) headers["Cookie"] = gtkCookie
        return headers
    }

    private fun tokenHeaders(): Map<String, String> {
        val headers = mutableMapOf<String, String>()
        if (token.isNotBlank()) headers["X-Token"] = token
        if (twoFaToken.isNotBlank()) headers["2FA-Token"] = twoFaToken
        return headers
    }

    /**
     * Récupère le cookie GTK et les cookies associés émis par /v3/login.awp?gtk=1.
     * Ils sont ensuite renvoyés tels quels au login (en-tête X-Gtk + Cookie).
     */
    suspend fun fetchGtk(force: Boolean = false): String = withContext(Dispatchers.IO) {
        if (gtk.isNotBlank() && !force) return@withContext gtk
        val (response, _) = request(
            path = "/v3/login.awp",
            query = "gtk=1&v=$API_VERSION",
            method = "GET",
        )
        val fromHeader = (response.header("x-gtk") ?: response.header("x-ed-gtk") ?: "").trim()
        val setCookies = response.headers("Set-Cookie").mapNotNull { it.substringBefore(';').trim().takeIf { pair -> pair.contains('=') } }
        var cookieGtk = ""
        val pairs = mutableListOf<String>()
        for (pair in setCookies) {
            val name = pair.substringBefore('=').trim()
            val value = pair.substringAfter('=', "").trim()
            if (name.isEmpty()) continue
            if (pair !in pairs) pairs.add(pair)
            if (name.equals("GTK", ignoreCase = true) && cookieGtk.isEmpty()) cookieGtk = value
        }
        val resolvedGtk = fromHeader.ifBlank { cookieGtk }
        if (resolvedGtk.isBlank()) {
            throw ApiError(
                "Impossible de récupérer le jeton de sécurité d'ÉcoleDirecte (GTK). Réessaie dans un instant.",
                code = 502,
            )
        }
        gtk = resolvedGtk
        val companions = pairs.filter { !it.startsWith("GTK=", ignoreCase = true) }
        gtkCookie = (listOf("GTK=$resolvedGtk") + companions).joinToString("; ")
        return@withContext gtk
    }

    private fun captureAuthHeaders(headers: okhttp3.Headers, json: JSONObject?) {
        val headerToken = headers["x-token"]?.trim().orEmpty()
        val jsonToken = if (json != null && json.opt("token") is String) json.optString("token").trim() else ""
        val nextToken = headerToken.ifBlank { jsonToken }
        var changed = false
        if (nextToken.isNotBlank() && nextToken != token) {
            token = nextToken
            changed = true
        }
        val nextTwoFa = headers["2fa-token"]?.trim().orEmpty()
        if (nextTwoFa.isNotBlank() && nextTwoFa != twoFaToken) {
            twoFaToken = nextTwoFa
            changed = true
        }
        if (changed) onTokens?.invoke(token, twoFaToken)
    }

    suspend fun login(
        identifiant: String,
        motdepasse: String,
        trusted: TrustedDeviceTokens? = null,
        remember: Boolean = false,
        reuseGtk: Boolean = false,
    ): EdLoginResult = withContext(Dispatchers.IO) {
        fetchGtk(!reuseGtk)

        val payload = JSONObject().apply {
            // Identifiants encodés comme le formulaire du site officiel,
            // sinon les mots de passe forts sont refusés (code 505).
            put("identifiant", encodeUriComponent(identifiant))
            put("motdepasse", encodeUriComponent(motdepasse))
            put("isReLogin", false)
            put("sesouvenirdemoi", remember)
            put("uuid", "")
            put("fa", JSONArray())
            if (trusted != null && trusted.cn.isNotBlank() && trusted.cv.isNotBlank()) {
                put("cn", trusted.cn)
                put("cv", trusted.cv)
                put("fa", JSONArray().put(JSONObject().put("cn", trusted.cn).put("cv", trusted.cv)))
            }
        }

        val headers = gtkHeaders() + tokenHeaders()
        val (response, bytes) = request(
            path = "/v3/login.awp",
            query = "v=$API_VERSION",
            method = "POST",
            body = payload,
            headers = headers,
        )
        val json = parseJson(String(bytes, Charsets.UTF_8))
        captureAuthHeaders(response.headers, json)

        EdLoginResult(
            code = json.optInt("code", 0),
            message = if (json.opt("message") is String) json.optString("message") else null,
            token = token,
            twoFaToken = twoFaToken,
            data = json.optJSONObject("data") ?: JSONObject(),
        )
    }

    private suspend fun requestDoubleAuth(verbe: String, body: JSONObject): EdResult = withContext(Dispatchers.IO) {
        val headers = gtkHeaders() + tokenHeaders()
        val (response, bytes) = request(
            path = "/v3/connexion/doubleauth.awp",
            query = "verbe=$verbe&v=$API_VERSION",
            method = "POST",
            body = body,
            headers = headers,
        )
        val json = parseJson(String(bytes, Charsets.UTF_8))
        captureAuthHeaders(response.headers, json)
        EdResult(
            code = json.optInt("code", 0),
            message = if (json.opt("message") is String) json.optString("message") else null,
            rawData = json.opt("data")?.takeIf { it != JSONObject.NULL },
        )
    }

    suspend fun getSecurityQuestion(): EdResult = requestDoubleAuth("get", JSONObject())

    /**
     * Répond au QCM. `choix` doit être la proposition Base64 brute renvoyée par l'API.
     * La réponse renvoyée contient cn / cv.
     */
    suspend fun answerSecurityQuestion(choix: String): EdResult =
        requestDoubleAuth("post", JSONObject().put("choix", choix))

    private fun applyRotatedTokens(headers: okhttp3.Headers) {
        val nextToken = headers["x-token"]?.trim().orEmpty()
        var changed = false
        if (nextToken.isNotBlank() && nextToken != token) {
            token = nextToken
            changed = true
        }
        val nextTwoFa = headers["2fa-token"]?.trim().orEmpty()
        if (nextTwoFa.isNotBlank() && nextTwoFa != twoFaToken) {
            twoFaToken = nextTwoFa
            changed = true
        }
        if (changed) onTokens?.invoke(token, twoFaToken)
    }

    /** Requête authentifiée (POST, corps JSON encodé en `data=`). */
    suspend fun postJson(path: String, query: String, body: JSONObject = JSONObject()): EdResult =
        withContext(Dispatchers.IO) {
            val fullQuery = listOf(query, "v=$API_VERSION").filter { it.isNotBlank() }.joinToString("&")
            val (response, bytes) = request(
                path = path,
                query = fullQuery,
                method = "POST",
                body = body,
                headers = tokenHeaders(),
            )
            val json = parseJson(String(bytes, Charsets.UTF_8))
            applyRotatedTokens(response.headers)
            val code = json.optInt("code", 0)
            if (code == 520 || code == 525) {
                throw ApiError(
                    apiErrorMessage(code, if (json.opt("message") is String) json.optString("message") else null),
                    code = code,
                )
            }
            EdResult(
                code = code,
                message = if (json.opt("message") is String) json.optString("message") else null,
                rawData = json.opt("data")?.takeIf { it != JSONObject.NULL },
                token = if (json.opt("token") is String) json.optString("token") else null,
            )
        }

    suspend fun postBlob(path: String, query: String, body: JSONObject = JSONObject()): ByteArray =
        withContext(Dispatchers.IO) {
            val fullQuery = listOf(query, "v=$API_VERSION").filter { it.isNotBlank() }.joinToString("&")
            val (response, bytes) = request(
                path = path,
                query = fullQuery,
                method = "POST",
                body = body,
                headers = tokenHeaders(),
                binary = true,
            )
            applyRotatedTokens(response.headers)
            bytes
        }
}
