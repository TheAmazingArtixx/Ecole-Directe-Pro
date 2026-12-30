export class ApiError extends Error {
  code?: number;
  status?: number;

  constructor(message: string, options: { code?: number; status?: number } = {}) {
    super(message);
    this.name = "ApiError";
    this.code = options.code;
    this.status = options.status;
  }

  get isSessionError(): boolean {
    return this.code === 520 || this.code === 525 || this.status === 401;
  }
}

const ERROR_MESSAGES: Record<number, string> = {
  202: "Première connexion : personnalise ton identifiant et ton mot de passe sur le site officiel d'ÉcoleDirecte, puis réessaie ici.",
  225: "ÉcoleDirecte a refusé la requête (paramètres invalides). Réessaie dans un instant.",
  240: "Accepte la charte d'utilisation d'ÉcoleDirecte sur le site officiel avant de te connecter ici.",
  250: "Une vérification de sécurité est demandée par ÉcoleDirecte.",
  505: "Identifiant ou mot de passe incorrect. Vérifie tes informations.",
  517: "La version de l'API ÉcoleDirecte n'est plus acceptée. Réessaie plus tard.",
  520: "Ta session a expiré. Reconnecte-toi pour continuer.",
  522: "Identifiant ou mot de passe incorrect. Vérifie tes informations.",
  525: "Ta session a expiré. Reconnecte-toi pour continuer.",
  535: "Ton établissement n'est pas disponible sur ÉcoleDirecte pour le moment.",
  550: "La réponse au défi de sécurité est incorrecte. Vérifie ta réponse ou consulte tes e-mails.",
  74000: "La connexion avec ÉcoleDirecte a échoué. Réessaie dans quelques minutes.",
};

export function apiErrorMessage(code: number | undefined, fallback?: string | null): string {
  if (code && ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];
  const cleaned = (fallback ?? "").trim();
  if (cleaned && /[a-zà-ÿ]/i.test(cleaned)) return cleaned;
  return "ÉcoleDirecte a renvoyé une erreur inattendue. Réessaie dans un instant.";
}

export function friendlyMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof TypeError) {
    return "Impossible de joindre le serveur. Vérifie ta connexion puis réessaie.";
  }
  if (error instanceof Error && error.message) return error.message;
  return "Une erreur inattendue est survenue. Réessaie dans un instant.";
}

/** Transforme une erreur quelconque en ApiError avec un message lisible. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof DOMException && error.name === "AbortError") {
    return new ApiError("La requête a été interrompue.");
  }
  return new ApiError(friendlyMessage(error));
}
