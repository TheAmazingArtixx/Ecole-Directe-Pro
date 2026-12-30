package com.ecoledirectepro.app.data

/* ------------------------------------------------------------------ */
/* Comptes & session                                                   */
/* ------------------------------------------------------------------ */

data class SchoolAccount(
    val id: Long,
    val familyId: Long? = null,
    val type: String, // "E" élève, "P" parent
    val firstName: String = "",
    val lastName: String = "",
    val email: String? = null,
    val schoolName: String = "",
    val className: String = "",
    val classCode: String? = null,
    val photo: String? = null,
    val identifiant: String? = null,
)

data class StoredSession(
    val version: Int = 1,
    val mode: String = "live", // "live" | "demo"
    val token: String = "",
    val twoFaToken: String? = null,
    val accounts: List<SchoolAccount>,
    val activeAccountId: Long,
    val remember: Boolean = false,
    val createdAt: String = "",
    val lastLoginAt: String? = null,
)

data class TrustedDeviceTokens(val cn: String, val cv: String)

data class SecurityQuestionChoice(
    val label: String,
    val value: String,
)

data class SecurityQuestion(
    val question: String,
    val choices: List<SecurityQuestionChoice>,
)

enum class AuthStatus { LOADING, UNAUTHENTICATED, AUTHENTICATED }
enum class LoginOutcome { AUTHENTICATED, TWO_FACTOR }

/* ------------------------------------------------------------------ */
/* Notes                                                               */
/* ------------------------------------------------------------------ */

data class GradeNote(
    val id: Long = 0,
    val devoir: String = "",
    val codePeriode: String = "",
    val codeMatiere: String = "",
    val libelleMatiere: String = "",
    val typeDevoir: String = "",
    val commentaire: String = "",
    val coef: Double = 1.0,
    val noteSur: Double = 20.0,
    val valeur: Double? = null,
    val nonSignificatif: Boolean = false,
    val date: String = "",
    val dateSaisie: String = "",
    val moyenneClasse: Double? = null,
    val minClasse: Double? = null,
    val maxClasse: Double? = null,
)

data class Discipline(
    val id: Long = 0,
    val codeMatiere: String = "",
    val discipline: String = "",
    val moyenne: Double? = null,
    val moyenneClasse: Double? = null,
    val moyenneMin: Double? = null,
    val moyenneMax: Double? = null,
    val coef: Double = 1.0,
    val effectif: Int = 0,
    val rang: Double? = null,
    val professeurs: List<Prof> = emptyList(),
    val appreciation: String? = null,
)

data class Prof(val id: Long = 0, val nom: String = "")

data class GradePeriod(
    val idPeriode: String = "",
    val codePeriode: String = "",
    val periode: String = "",
    val annuel: Boolean = false,
    val dateDebut: String = "",
    val dateFin: String = "",
    val cloture: Boolean = false,
    val dateConseil: String? = null,
    val moyenneGenerale: Double? = null,
    val moyenneClasse: Double? = null,
    val moyenneMin: Double? = null,
    val moyenneMax: Double? = null,
    val nomPP: String = "",
    val decisionDuConseil: String? = null,
    val appreciation: String? = null,
    val disciplines: List<Discipline> = emptyList(),
)

data class GradesData(
    val periods: List<GradePeriod> = emptyList(),
    val notes: List<GradeNote> = emptyList(),
    val moyenneSur: Double = 20.0,
    val foStat: String? = null,
)

data class SimulatedGrade(
    val id: String,
    val codeMatiere: String,
    val libelleMatiere: String,
    val valeur: Double,
    val coef: Double,
)

/* ------------------------------------------------------------------ */
/* Emploi du temps                                                     */
/* ------------------------------------------------------------------ */

data class Course(
    val id: Long = 0,
    val text: String = "",
    val matiere: String = "",
    val codeMatiere: String = "",
    val typeCours: String = "COURS",
    val start: String = "", // "YYYY-MM-DD HH:mm"
    val end: String = "",   // "YYYY-MM-DD HH:mm"
    val color: String = "",
    val prof: String? = null,
    val salle: String? = null,
    val classe: String? = null,
    val groupe: String? = null,
    val isModifie: Boolean = false,
    val isAnnule: Boolean = false,
    val dispensable: Boolean? = null,
    val contenuDeSeance: Boolean = false,
    val devoirAFaire: Boolean = false,
)

/* ------------------------------------------------------------------ */
/* Cahier de textes                                                    */
/* ------------------------------------------------------------------ */

data class HomeworkDocument(
    val id: Long,
    val libelle: String = "Document",
    val type: String = "FICHIER_CDT",
    val taille: Double? = null,
    val idDevoir: Long? = null,
)

data class HomeworkItem(
    val id: Long,
    val date: String = "",
    val matiere: String = "",
    val codeMatiere: String = "",
    val nomProf: String? = null,
    val interrogation: Boolean = false,
    val rendreEnLigne: Boolean = false,
    val donneLe: String? = null,
    val effectue: Boolean = false,
    val hasTask: Boolean = true,
    val contenu: String? = null,
    val contenuDeSeance: String? = null,
    val documents: List<HomeworkDocument> = emptyList(),
    val detailLoaded: Boolean = false,
)

/* ------------------------------------------------------------------ */
/* Messagerie                                                          */
/* ------------------------------------------------------------------ */

enum class MessageFolderType(val apiValue: String) {
    RECEIVED("received"),
    SENT("sent"),
    ARCHIVED("archived"),
    DRAFT("draft"),
}

data class MessageParty(
    val civilite: String? = null,
    val prenom: String? = null,
    val nom: String? = null,
    val particule: String? = null,
)

data class MessageFile(
    val id: Long,
    val libelle: String = "Document",
    val type: String = "FICHIER",
    val taille: Double? = null,
)

data class MessageSummary(
    val id: Long,
    val folderId: Long = 0,
    val folderType: MessageFolderType = MessageFolderType.RECEIVED,
    val date: String = "",
    val from: MessageParty = MessageParty(),
    val subject: String = "",
    val read: Boolean = false,
    val files: List<MessageFile> = emptyList(),
    val idClasseur: Long? = null,
    val to: List<MessageParty>? = null,
)

data class MessageDetail(
    val id: Long,
    val subject: String = "(Sans objet)",
    val content: String = "",
    val date: String? = null,
    val from: MessageParty? = null,
    val to: List<MessageParty>? = null,
    val files: List<MessageFile> = emptyList(),
)

data class MessageFolder(
    val id: Long,
    val name: String,
    val type: MessageFolderType = MessageFolderType.RECEIVED,
    val icon: String = "folder",
)

data class MessagesListResult(
    val messages: List<MessageSummary>,
    val folders: List<MessageFolder>,
)

/* ------------------------------------------------------------------ */
/* Vie scolaire                                                        */
/* ------------------------------------------------------------------ */

data class SchoolLifeItem(
    val id: Long,
    val kind: String, // absence | retard | sanction | encouragement | incident | autre
    val typeElement: String = "",
    val date: String = "",
    val displayDate: String = "",
    val libelle: String = "",
    val motif: String = "",
    val justifie: Boolean = false,
    val par: String? = null,
    val commentaire: String? = null,
    val aFaire: String? = null,
    val dateDeroulement: String? = null,
    val typeJustification: String? = null,
)

data class SchoolLifeData(
    val absences: List<SchoolLifeItem> = emptyList(),
    val retards: List<SchoolLifeItem> = emptyList(),
    val sanctions: List<SchoolLifeItem> = emptyList(),
    val encouragements: List<SchoolLifeItem> = emptyList(),
    val autres: List<SchoolLifeItem> = emptyList(),
    val justificationEnLigne: Boolean = false,
) {
    fun isEmpty(): Boolean =
        absences.isEmpty() && retards.isEmpty() && sanctions.isEmpty() && encouragements.isEmpty() && autres.isEmpty()
}

/* ------------------------------------------------------------------ */
/* Client de données (mode réel ou démo)                               */
/* ------------------------------------------------------------------ */

data class HomeworkOverview(val dates: Map<String, List<HomeworkItem>>)

data class DownloadableFile(
    val id: Long,
    val libelle: String,
    val type: String,
    val idDevoir: Long? = null,
)

interface SchoolClient {
    val mode: String
    suspend fun getGrades(): GradesData
    suspend fun getHomeworkOverview(): HomeworkOverview
    suspend fun getHomeworkDay(date: String): List<HomeworkItem>
    suspend fun setHomeworkDone(idsDone: List<Long>, idsNotDone: List<Long>)
    suspend fun getTimetable(start: String, end: String): List<Course>
    suspend fun getMessages(folderId: Long, type: MessageFolderType): MessagesListResult
    suspend fun getMessage(id: Long, mode: String): MessageDetail
    suspend fun markMessagesUnread(ids: List<Long>)
    suspend fun getSchoolLife(): SchoolLifeData
    suspend fun downloadFile(file: DownloadableFile): ByteArray
}
