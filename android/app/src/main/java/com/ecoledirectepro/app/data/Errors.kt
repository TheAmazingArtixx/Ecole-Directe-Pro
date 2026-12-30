package com.ecoledirectepro.app.data

class ApiError(
    message: String,
    val code: Int? = null,
    val status: Int? = null,
) : Exception(message) {
    val isSessionError: Boolean
        get() = code == 520 || code == 525 || status == 401
}

private val ERROR_MESSAGES: Map<Int, String> = mapOf(
    202 to "Première connexion : personnalise ton identifiant et ton mot de passe sur le site officiel d'ÉcoleDirecte, puis réessaie ici.",
    225 to "ÉcoleDirecte a refusé la requête (paramètres invalides). Réessaie dans un instant.",
    240 to "Accepte la charte d'utilisation d'ÉcoleDirecte sur le site officiel avant de te connecter ici.",
    250 to "Une vérification de sécurité est demandée par ÉcoleDirecte.",
    505 to "Identifiant ou mot de passe incorrect. Vérifie tes informations.",
    517 to "La version de l'API ÉcoleDirecte n'est plus acceptée. Réessaie plus tard.",
    520 to "Ta session a expiré. Reconnecte-toi pour continuer.",
    522 to "Identifiant ou mot de passe incorrect. Vérifie tes informations.",
    525 to "Ta session a expiré. Reconnecte-toi pour continuer.",
    535 to "Ton établissement n'est pas disponible sur ÉcoleDirecte pour le moment.",
    550 to "La réponse au défi de sécurité est incorrecte. Vérifie ta réponse ou consulte tes e-mails.",
    74000 to "La connexion avec ÉcoleDirecte a échoué. Réessaie dans quelques minutes.",
)

fun apiErrorMessage(code: Int?, fallback: String? = null): String {
    if (code != null && ERROR_MESSAGES.containsKey(code)) return ERROR_MESSAGES[code]!!
    val cleaned = (fallback ?: "").trim()
    if (cleaned.isNotEmpty() && cleaned.any { it.isLetter() && it.lowercaseChar() in 'a'..'z' || it in 'à'..'ÿ' || it in 'À'..'Ÿ' }) {
        return cleaned
    }
    return "ÉcoleDirecte a renvoyé une erreur inattendue. Réessaie dans un instant."
}

fun friendlyMessage(error: Throwable): String {
    if (error is ApiError) return error.message ?: "Une erreur inattendue est survenue. Réessaie dans un instant."
    if (error is java.net.UnknownHostException || error is java.net.ConnectException || error is java.net.SocketTimeoutException || error is java.io.IOException) {
        return "Impossible de joindre le serveur. Vérifie ta connexion puis réessaie."
    }
    val message = error.message
    if (!message.isNullOrBlank()) return message
    return "Une erreur inattendue est survenue. Réessaie dans un instant."
}
