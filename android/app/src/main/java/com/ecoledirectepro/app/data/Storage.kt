package com.ecoledirectepro.app.data

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import org.json.JSONArray
import org.json.JSONObject

/**
 * Stockage local sécurisé (miroir de src/lib/storage.ts).
 *
 * - La session (« Rester connecté ») est chiffrée (AES-256 via Jetpack Security).
 * - L'identifiant mémorisé est stocké à part, le mot de passe n'est JAMAIS stocké.
 * - Les jetons de confiance QCM (cn / cv) sont chiffrés dans le même coffre.
 */
class Storage(context: Context) {

    private val appContext = context.applicationContext
    private val prefs: SharedPreferences? = createSecurePrefs(appContext)

    private fun createSecurePrefs(context: Context): SharedPreferences? {
        return try {
            val masterKey = MasterKey.Builder(context)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            EncryptedSharedPreferences.create(
                context,
                "edp_vault",
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
            )
        } catch (_: Exception) {
            // Coffre indisponible : on retombe sur des préférences privées à l'application
            // pour que l'application reste utilisable (les données restent dans le sandbox).
            try {
                context.getSharedPreferences("edp_vault_fallback", Context.MODE_PRIVATE)
            } catch (_: Exception) {
                null
            }
        }
    }

    private val demoPrefs: SharedPreferences by lazy {
        appContext.getSharedPreferences("edp_demo_v1", Context.MODE_PRIVATE)
    }

    /* ----------------------------- Session ----------------------------- */

    private fun accountToJson(account: SchoolAccount): JSONObject = JSONObject().apply {
        put("id", account.id)
        if (account.familyId != null) put("familyId", account.familyId)
        put("type", account.type)
        put("firstName", account.firstName)
        put("lastName", account.lastName)
        if (account.email != null) put("email", account.email)
        put("schoolName", account.schoolName)
        put("className", account.className)
        if (account.classCode != null) put("classCode", account.classCode)
        if (account.photo != null) put("photo", account.photo)
        if (account.identifiant != null) put("identifiant", account.identifiant)
    }

    private fun accountFromJson(o: JSONObject): SchoolAccount? {
        val id = o.optLong("id", 0)
        if (id == 0L) return null
        val type = o.optString("type", "E")
        return SchoolAccount(
            id = id,
            familyId = if (o.has("familyId") && !o.isNull("familyId")) o.optLong("familyId") else null,
            type = type,
            firstName = o.optString("firstName", ""),
            lastName = o.optString("lastName", ""),
            email = if (o.has("email") && !o.isNull("email")) o.optString("email") else null,
            schoolName = o.optString("schoolName", ""),
            className = o.optString("className", ""),
            classCode = if (o.has("classCode") && !o.isNull("classCode")) o.optString("classCode") else null,
            photo = if (o.has("photo") && !o.isNull("photo")) o.optString("photo") else null,
            identifiant = if (o.has("identifiant") && !o.isNull("identifiant")) o.optString("identifiant") else null,
        )
    }

    private fun sessionToJson(session: StoredSession): JSONObject = JSONObject().apply {
        put("version", session.version)
        put("mode", session.mode)
        put("token", session.token)
        if (session.twoFaToken != null) put("twoFaToken", session.twoFaToken)
        put("accounts", JSONArray().apply { session.accounts.forEach { put(accountToJson(it)) } })
        put("activeAccountId", session.activeAccountId)
        put("remember", session.remember)
        put("createdAt", session.createdAt)
        if (session.lastLoginAt != null) put("lastLoginAt", session.lastLoginAt)
    }

    private fun sessionFromJson(raw: String): StoredSession? {
        return try {
            val o = JSONObject(raw)
            if (o.optInt("version", 0) != 1) return null
            val mode = o.optString("mode", "")
            if (mode != "live" && mode != "demo") return null
            val accountsJson = o.optJSONArray("accounts") ?: return null
            val accounts = (0 until accountsJson.length()).mapNotNull { index ->
                accountsJson.optJSONObject(index)?.let { accountFromJson(it) }
            }
            val activeId = o.optLong("activeAccountId", 0)
            if (accounts.isEmpty() || activeId == 0L) return null
            StoredSession(
                version = 1,
                mode = mode,
                token = o.optString("token", ""),
                twoFaToken = if (o.has("twoFaToken") && !o.isNull("twoFaToken")) o.optString("twoFaToken") else null,
                accounts = accounts,
                activeAccountId = activeId,
                remember = o.optBoolean("remember", false),
                createdAt = o.optString("createdAt", ""),
                lastLoginAt = if (o.has("lastLoginAt") && !o.isNull("lastLoginAt")) o.optString("lastLoginAt") else null,
            )
        } catch (_: Exception) {
            null
        }
    }

    fun loadSession(): StoredSession? {
        val prefs = prefs ?: return null
        return try {
            val raw = prefs.getString("edp.session.v1", null) ?: return null
            sessionFromJson(raw)
        } catch (_: Exception) {
            null
        }
    }

    fun saveSession(session: StoredSession): StoredSession {
        val prefs = prefs ?: return session
        return try {
            prefs.edit().putString("edp.session.v1", sessionToJson(session).toString()).apply()
            session
        } catch (_: Exception) {
            session
        }
    }

    fun clearStoredAuth() {
        try {
            prefs?.edit()?.remove("edp.session.v1")?.remove("edp.trusted.v1")?.remove("edp.identifier.v1")?.apply()
        } catch (_: Exception) {
            /* ignore */
        }
    }

    /* -------------------------- Identifiant ---------------------------- */

    fun getRememberedIdentifier(): String {
        return try {
            prefs?.getString("edp.identifier.v1", "") ?: ""
        } catch (_: Exception) {
            ""
        }
    }

    fun saveRememberedIdentifier(identifiant: String) {
        try {
            val editor = prefs?.edit() ?: return
            if (identifiant.isNotBlank()) editor.putString("edp.identifier.v1", identifiant.trim()).apply()
            else editor.remove("edp.identifier.v1").apply()
        } catch (_: Exception) {
            /* ignore */
        }
    }

    /* ------------------------ Appareil de confiance -------------------- */

    private fun normalizeIdentifier(identifiant: String): String = identifiant.trim().lowercase()

    private fun readTrustedMap(): MutableMap<String, TrustedDeviceTokens> {
        val map = mutableMapOf<String, TrustedDeviceTokens>()
        val prefs = prefs ?: return map
        try {
            val raw = prefs.getString("edp.trusted.v1", null) ?: return map
            val json = JSONObject(raw)
            for (key in json.keys()) {
                val item = json.optJSONObject(key) ?: continue
                val cn = item.optString("cn", "")
                val cv = item.optString("cv", "")
                if (cn.isNotBlank() && cv.isNotBlank()) map[key] = TrustedDeviceTokens(cn, cv)
            }
        } catch (_: Exception) {
            /* ignore */
        }
        return map
    }

    fun loadTrustedDevice(identifiant: String): TrustedDeviceTokens? =
        readTrustedMap()[normalizeIdentifier(identifiant)]

    fun saveTrustedDevice(identifiant: String, tokens: TrustedDeviceTokens) {
        if (tokens.cn.isBlank() || tokens.cv.isBlank()) return
        val prefs = prefs ?: return
        try {
            val map = readTrustedMap()
            map[normalizeIdentifier(identifiant)] = tokens
            val json = JSONObject()
            for ((key, value) in map) {
                json.put(key, JSONObject().put("cn", value.cn).put("cv", value.cv))
            }
            prefs.edit().putString("edp.trusted.v1", json.toString()).apply()
        } catch (_: Exception) {
            /* ignore */
        }
    }

    /* ------------------- Mode démo : cases / lecture ------------------- */

    fun readDemoOverrides(key: String): Map<Long, Boolean> {
        val map = mutableMapOf<Long, Boolean>()
        try {
            val raw = demoPrefs.getString(key, null) ?: return map
            val json = JSONObject(raw)
            for (name in json.keys()) {
                val id = name.toLongOrNull() ?: continue
                map[id] = json.optBoolean(name, false)
            }
        } catch (_: Exception) {
            /* le mode démo continue sans persistance */
        }
        return map
    }

    fun writeDemoOverrides(key: String, value: Map<Long, Boolean>) {
        try {
            val json = JSONObject()
            for ((id, done) in value) json.put(id.toString(), done)
            demoPrefs.edit().putString(key, json.toString()).apply()
        } catch (_: Exception) {
            /* le mode démo continue sans persistance */
        }
    }
}
