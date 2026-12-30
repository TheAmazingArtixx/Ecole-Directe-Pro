package com.ecoledirectepro.app.data.api

import com.ecoledirectepro.app.data.Course
import com.ecoledirectepro.app.data.Discipline
import com.ecoledirectepro.app.data.GradeNote
import com.ecoledirectepro.app.data.GradePeriod
import com.ecoledirectepro.app.data.GradesData
import com.ecoledirectepro.app.data.HomeworkDocument
import com.ecoledirectepro.app.data.HomeworkItem
import com.ecoledirectepro.app.data.HomeworkOverview
import com.ecoledirectepro.app.data.MessageDetail
import com.ecoledirectepro.app.data.MessageFile
import com.ecoledirectepro.app.data.MessageFolder
import com.ecoledirectepro.app.data.MessageFolderType
import com.ecoledirectepro.app.data.MessageParty
import com.ecoledirectepro.app.data.MessageSummary
import com.ecoledirectepro.app.data.MessagesListResult
import com.ecoledirectepro.app.data.Prof
import com.ecoledirectepro.app.data.SchoolAccount
import com.ecoledirectepro.app.data.SchoolLifeData
import com.ecoledirectepro.app.data.SchoolLifeItem
import com.ecoledirectepro.app.data.decodeEdHtml
import com.ecoledirectepro.app.data.decodeMaybeBase64
import com.ecoledirectepro.app.data.formatDisplayDate
import com.ecoledirectepro.app.data.hasVisibleContent
import com.ecoledirectepro.app.data.htmlToPlainText
import com.ecoledirectepro.app.data.parseNumber
import com.ecoledirectepro.app.data.sanitizeEdHtml
import org.json.JSONArray
import org.json.JSONObject

/* ------------------------------------------------------------------ */
/* Helpers JSON                                                        */
/* ------------------------------------------------------------------ */

private fun optStr(o: JSONObject, key: String, fallback: String = ""): String {
    val value = o.opt(key)
    return when (value) {
        null, JSONObject.NULL -> fallback
        is String -> value
        else -> value.toString()
    }
}

private fun optNum(o: JSONObject, key: String): Double? {
    val value = o.opt(key)
    if (value == null || value == JSONObject.NULL) return null
    return parseNumber(value)
}

private fun optLong(o: JSONObject, key: String, fallback: Long? = null): Long? {
    val value = optNum(o, key) ?: return fallback
    return value.toLong()
}

private fun optBool(o: JSONObject, key: String, fallback: Boolean = false): Boolean {
    val value = o.opt(key)
    return when (value) {
        null, JSONObject.NULL -> fallback
        is Boolean -> value
        is Number -> value.toInt() != 0
        is String -> value.equals("true", ignoreCase = true) || value == "1"
        else -> fallback
    }
}

private fun optObj(o: JSONObject, key: String): JSONObject? {
    val value = o.opt(key)
    return if (value is JSONObject) value else null
}

private fun optArr(o: JSONObject, key: String): JSONArray {
    val value = o.opt(key)
    return if (value is JSONArray) value else JSONArray()
}

private fun arrObj(a: JSONArray): List<JSONObject> {
    val list = mutableListOf<JSONObject>()
    for (i in 0 until a.length()) {
        val item = a.optJSONObject(i)
        if (item != null) list.add(item)
    }
    return list
}

private fun record(value: Any?): JSONObject = if (value is JSONObject) value else JSONObject()

private fun normalizePhoto(value: String): String? {
    val photo = value.trim()
    if (photo.isEmpty()) return null
    return if (photo.startsWith("//")) "https:$photo" else photo
}

/* ------------------------------------------------------------------ */
/* Comptes                                                             */
/* ------------------------------------------------------------------ */

fun normalizeLoginAccounts(rawAccounts: JSONArray, identifiant: String): List<SchoolAccount> {
    val accounts = mutableListOf<SchoolAccount>()

    for (raw in arrObj(rawAccounts)) {
        val typeCompte = optStr(raw, "typeCompte")
        if (typeCompte == "E") {
            val profile = optObj(raw, "profile") ?: JSONObject()
            val classe = optObj(profile, "classe") ?: JSONObject()
            val id = optLong(raw, "id") ?: continue
            if (id == 0L) continue
            accounts.add(
                SchoolAccount(
                    id = id,
                    type = "E",
                    firstName = optStr(raw, "prenom"),
                    lastName = optStr(raw, "nom"),
                    email = optStr(raw, "email").ifBlank { null },
                    schoolName = optStr(profile, "nomEtablissement").ifBlank { optStr(raw, "nomEtablissement") },
                    className = optStr(classe, "libelle"),
                    classCode = optStr(classe, "code").ifBlank { null },
                    photo = normalizePhoto(optStr(profile, "photo")),
                    identifiant = identifiant,
                ),
            )
        } else if (typeCompte == "P") {
            val familyId = optLong(raw, "id") ?: continue
            if (familyId == 0L) continue
            val profile = optObj(raw, "profile") ?: JSONObject()
            for (child in arrObj(optArr(profile, "eleves"))) {
                val id = optLong(child, "id") ?: continue
                if (id == 0L) continue
                val classe = optObj(child, "classe") ?: JSONObject()
                accounts.add(
                    SchoolAccount(
                        id = id,
                        familyId = familyId,
                        type = "P",
                        firstName = optStr(child, "prenom"),
                        lastName = optStr(child, "nom"),
                        email = optStr(raw, "email").ifBlank { null },
                        schoolName = optStr(child, "nomEtablissement")
                            .ifBlank { optStr(profile, "nomEtablissement") }
                            .ifBlank { optStr(raw, "nomEtablissement") },
                        className = optStr(classe, "libelle"),
                        classCode = optStr(classe, "code").ifBlank { null },
                        photo = normalizePhoto(optStr(child, "photo")),
                        identifiant = identifiant,
                    ),
                )
            }
        }
    }

    return accounts
}

/* ------------------------------------------------------------------ */
/* Notes                                                               */
/* ------------------------------------------------------------------ */

private fun weightedDisciplineAverage(disciplines: List<Discipline>): Double? {
    var total = 0.0
    var weights = 0.0
    for (discipline in disciplines) {
        val moyenne = discipline.moyenne ?: continue
        val weight = if (discipline.coef > 0) discipline.coef else 1.0
        total += moyenne * weight
        weights += weight
    }
    return if (weights > 0) total / weights else null
}

fun normalizeGrades(rawData: Any?): GradesData {
    val raw = record(rawData)

    val notes = arrObj(optArr(raw, "notes")).mapIndexedNotNull { index, note ->
        val noteSur = optNum(note, "noteSur") ?: 20.0
        val coef = optNum(note, "coef")
        val codeMatiere = optStr(note, "codeMatiere")
        val libelleMatiere = optStr(note, "libelleMatiere").ifBlank { optStr(note, "matiere") }
        if (codeMatiere.isBlank() && libelleMatiere.isBlank()) return@mapIndexedNotNull null
        GradeNote(
            id = optLong(note, "id", (index + 1).toLong()) ?: (index + 1).toLong(),
            devoir = optStr(note, "devoir").ifBlank { optStr(note, "libelle") }.ifBlank { "Évaluation" },
            codePeriode = optStr(note, "codePeriode"),
            codeMatiere = codeMatiere,
            libelleMatiere = libelleMatiere.ifBlank { "Matière" },
            typeDevoir = optStr(note, "typeDevoir"),
            commentaire = optStr(note, "commentaire"),
            coef = if (coef != null && coef > 0) coef else 1.0,
            noteSur = if (noteSur > 0) noteSur else 20.0,
            valeur = optNum(note, "valeur"),
            nonSignificatif = optBool(note, "nonSignificatif"),
            date = optStr(note, "date"),
            dateSaisie = optStr(note, "dateSaisie").ifBlank { optStr(note, "date") },
            moyenneClasse = optNum(note, "moyenneClasse"),
            minClasse = optNum(note, "minClasse"),
            maxClasse = optNum(note, "maxClasse"),
        )
    }

    val periods = arrObj(optArr(raw, "periodes")).mapIndexed { index, period ->
        val ensemble = optObj(period, "ensembleMatieres") ?: JSONObject()

        val disciplines = arrObj(optArr(ensemble, "disciplines")).mapIndexedNotNull { disciplineIndex, item ->
            val coef = optNum(item, "coef")
            val codeMatiere = optStr(item, "codeMatiere")
            val disciplineName = optStr(item, "discipline").ifBlank { optStr(item, "libelleMatiere") }
            if (codeMatiere.isBlank() && disciplineName.isBlank()) return@mapIndexedNotNull null
            Discipline(
                id = optLong(item, "id", (disciplineIndex + 1).toLong()) ?: (disciplineIndex + 1).toLong(),
                codeMatiere = codeMatiere,
                discipline = disciplineName.ifBlank { "Matière" },
                moyenne = optNum(item, "moyenne"),
                moyenneClasse = optNum(item, "moyenneClasse"),
                moyenneMin = optNum(item, "moyenneMin"),
                moyenneMax = optNum(item, "moyenneMax"),
                coef = if (coef != null && coef > 0) coef else 1.0,
                effectif = (optLong(item, "effectif", 0) ?: 0).toInt(),
                rang = optNum(item, "rang"),
                professeurs = arrObj(optArr(item, "professeurs")).mapIndexedNotNull { profIndex, prof ->
                    val nom = optStr(prof, "nom")
                    if (nom.isBlank()) null else Prof(optLong(prof, "id", profIndex.toLong()) ?: profIndex.toLong(), nom)
                },
                appreciation = optStr(item, "appreciation").ifBlank { null },
            )
        }

        val moyenneGenerale = optNum(ensemble, "moyenneGenerale") ?: weightedDisciplineAverage(disciplines)

        GradePeriod(
            idPeriode = optStr(period, "idPeriode").ifBlank { optStr(period, "codePeriode") }.ifBlank { "P$index" },
            codePeriode = optStr(period, "codePeriode").ifBlank { optStr(period, "idPeriode") }.ifBlank { "P$index" },
            periode = optStr(period, "periode").ifBlank { "Période ${index + 1}" },
            annuel = optBool(period, "annuel"),
            dateDebut = optStr(period, "dateDebut"),
            dateFin = optStr(period, "dateFin"),
            cloture = optBool(period, "cloture"),
            dateConseil = optStr(period, "dateConseil").ifBlank { null },
            moyenneGenerale = moyenneGenerale,
            moyenneClasse = optNum(ensemble, "moyenneClasse"),
            moyenneMin = optNum(ensemble, "moyenneMin"),
            moyenneMax = optNum(ensemble, "moyenneMax"),
            nomPP = optStr(ensemble, "nomPP").ifBlank { optStr(ensemble, "nomCE") },
            decisionDuConseil = optStr(ensemble, "decisionDuConseil").ifBlank { null },
            appreciation = optStr(ensemble, "appreciation").ifBlank { null },
            disciplines = disciplines,
        )
    }

    return GradesData(
        periods = periods,
        notes = notes,
        moyenneSur = optNum(record(raw.opt("parametrage")), "moyenneSur") ?: 20.0,
        foStat = optStr(raw, "foStat").ifBlank { null },
    )
}

/* ------------------------------------------------------------------ */
/* Emploi du temps                                                     */
/* ------------------------------------------------------------------ */

private val DATE_TIME_PATTERN = Regex("^\\d{4}-\\d{2}-\\d{2}[ T]\\d{2}:\\d{2}")

fun normalizeCourses(rawData: Any?): List<Course> {
    val array = if (rawData is JSONArray) rawData else JSONArray()
    return arrObj(array)
        .mapIndexedNotNull { index, raw ->
            val start = optStr(raw, "start_date").replace("T", " ").take(16)
            val end = optStr(raw, "end_date").replace("T", " ").take(16)
            if (!DATE_TIME_PATTERN.containsMatchIn(start) || !DATE_TIME_PATTERN.containsMatchIn(end)) return@mapIndexedNotNull null
            val id = optLong(raw, "id", 0) ?: 0
            Course(
                id = if (id != 0L) id else (index + 1).toLong(),
                text = optStr(raw, "text").ifBlank { optStr(raw, "matiere") }.ifBlank { "Cours" },
                matiere = optStr(raw, "matiere").ifBlank { optStr(raw, "text") }.ifBlank { "Cours" },
                codeMatiere = optStr(raw, "codeMatiere"),
                typeCours = optStr(raw, "typeCours").ifBlank { "COURS" },
                start = start,
                end = end,
                color = optStr(raw, "color"),
                prof = optStr(raw, "prof").ifBlank { null },
                salle = optStr(raw, "salle").ifBlank { null },
                classe = optStr(raw, "classe").ifBlank { null },
                groupe = optStr(raw, "groupe").ifBlank { null },
                isModifie = optBool(raw, "isModifie"),
                isAnnule = optBool(raw, "isAnnule"),
                dispensable = if (raw.has("dispensable") && !raw.isNull("dispensable")) optBool(raw, "dispensable") else null,
                contenuDeSeance = optBool(raw, "contenuDeSeance"),
                devoirAFaire = optBool(raw, "devoirAFaire"),
            )
        }
        .sortedBy { it.start }
}

/* ------------------------------------------------------------------ */
/* Cahier de textes                                                    */
/* ------------------------------------------------------------------ */

private fun normalizeHomeworkDocuments(value: Any?, idDevoir: Long): List<HomeworkDocument> {
    val array = if (value is JSONArray) value else return emptyList()
    val seen = mutableSetOf<Long>()
    val documents = mutableListOf<HomeworkDocument>()
    for (doc in arrObj(array)) {
        val id = optLong(doc, "id", 0) ?: 0
        if (id == 0L || seen.contains(id)) continue
        seen.add(id)
        documents.add(
            HomeworkDocument(
                id = id,
                libelle = optStr(doc, "libelle").ifBlank { optStr(doc, "nom") }.ifBlank { "Document" },
                type = optStr(doc, "type").ifBlank { "FICHIER_CDT" },
                taille = optNum(doc, "taille")?.takeIf { it > 0 },
                idDevoir = idDevoir,
            ),
        )
    }
    return documents
}

private fun normalizeSummaryItem(raw: JSONObject, date: String): HomeworkItem? {
    val id = optLong(raw, "idDevoir") ?: optLong(raw, "id") ?: return null
    if (id == 0L) return null
    return HomeworkItem(
        id = id,
        date = date,
        matiere = optStr(raw, "matiere").ifBlank { "Matière" },
        codeMatiere = optStr(raw, "codeMatiere"),
        nomProf = optStr(raw, "nomProf").ifBlank { null },
        interrogation = optBool(raw, "interrogation"),
        rendreEnLigne = optBool(raw, "rendreEnLigne"),
        donneLe = optStr(raw, "donneLe").ifBlank { null },
        effectue = optBool(raw, "effectue"),
        hasTask = raw.has("aFaire") && !raw.isNull("aFaire") && raw.opt("aFaire") != false,
        documents = emptyList(),
        detailLoaded = false,
    )
}

fun normalizeHomeworkOverview(rawData: Any?): HomeworkOverview {
    val raw = record(rawData)
    val dates = linkedMapOf<String, List<HomeworkItem>>()
    for (key in raw.keys()) {
        if (!Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(key)) continue
        val list = arrObj(optArr(raw, key)).mapNotNull { normalizeSummaryItem(it, key) }
        dates[key] = list
    }
    return HomeworkOverview(dates)
}

fun normalizeHomeworkDay(rawData: Any?, date: String): List<HomeworkItem> {
    val raw = record(rawData)
    val items = mutableListOf<HomeworkItem>()

    for (subject in arrObj(optArr(raw, "matieres"))) {
        val aFaireRaw = subject.opt("aFaire")
        val aFaire: JSONObject? = if (aFaireRaw is JSONObject) aFaireRaw else null
        val sessionFromSubject = optObj(subject, "contenuDeSeance")
        val sessionFromAFaire = aFaire?.let { optObj(it, "contenuDeSeance") }
        val session: JSONObject = sessionFromSubject ?: sessionFromAFaire ?: JSONObject()
        val id = optLong(aFaire ?: JSONObject(), "idDevoir")
            ?: optLong(subject, "id")
            ?: optLong(session, "idDevoir")
            ?: continue
        if (id == 0L) continue

        val contenu = if (aFaire != null) decodeEdHtml(optStr(aFaire, "contenu")) else ""
        val contenuDeSeance = decodeEdHtml(optStr(session, "contenu"))
        val documents = (normalizeHomeworkDocuments(getArr(session, "documents"), id) +
            (if (aFaire != null) normalizeHomeworkDocuments(getArr(aFaire, "documents"), id) else emptyList()))
            .distinctBy { it.id }

        items.add(
            HomeworkItem(
                id = id,
                date = date,
                matiere = optStr(subject, "matiere").ifBlank { "Matière" },
                codeMatiere = optStr(subject, "codeMatiere"),
                nomProf = optStr(subject, "nomProf").ifBlank { null },
                interrogation = optBool(subject, "interrogation"),
                rendreEnLigne = aFaire?.let { optBool(it, "rendreEnLigne") } ?: false,
                donneLe = aFaire?.let { optStr(it, "donneLe").ifBlank { null } },
                effectue = aFaire?.let { optBool(it, "effectue") } ?: false,
                hasTask = aFaire != null,
                contenu = if (hasVisibleContent(contenu)) contenu else null,
                contenuDeSeance = if (hasVisibleContent(contenuDeSeance)) contenuDeSeance else null,
                documents = documents,
                detailLoaded = true,
            ),
        )
    }

    return items
}

private fun getArr(o: JSONObject, key: String): JSONArray? {
    val value = o.opt(key)
    return if (value is JSONArray) value else null
}

/** Fusionne les résumés « à faire » et le détail d'une journée (par idDevoir). */
fun mergeHomeworkDay(
    summaries: List<HomeworkItem> = emptyList(),
    details: List<HomeworkItem> = emptyList(),
    date: String,
): List<HomeworkItem> {
    val detailById = details.associateBy { it.id }
    val summaryById = summaries.associateBy { it.id }
    val merged = mutableListOf<HomeworkItem>()
    val seen = mutableSetOf<Long>()

    for (summary in summaries) {
        seen.add(summary.id)
        val detail = detailById[summary.id]
        if (detail == null) {
            merged.add(summary)
            continue
        }
        merged.add(
            summary.copy(
                matiere = detail.matiere.ifBlank { summary.matiere },
                codeMatiere = detail.codeMatiere.ifBlank { summary.codeMatiere },
                nomProf = detail.nomProf ?: summary.nomProf,
                interrogation = detail.interrogation || summary.interrogation,
                rendreEnLigne = detail.rendreEnLigne || summary.rendreEnLigne,
                donneLe = detail.donneLe ?: summary.donneLe,
                effectue = if (detail.hasTask) detail.effectue else summary.effectue,
                hasTask = detail.hasTask || summary.hasTask,
                contenu = detail.contenu,
                contenuDeSeance = detail.contenuDeSeance,
                documents = detail.documents,
                detailLoaded = true,
                date = date,
            ),
        )
    }

    for (detail in details) {
        if (seen.contains(detail.id)) continue
        val summary = summaryById[detail.id]
        merged.add(
            detail.copy(
                nomProf = detail.nomProf ?: summary?.nomProf,
                interrogation = detail.interrogation || (summary?.interrogation ?: false),
                rendreEnLigne = detail.rendreEnLigne || (summary?.rendreEnLigne ?: false),
                donneLe = detail.donneLe ?: summary?.donneLe,
                effectue = if (detail.hasTask) detail.effectue else (summary?.effectue ?: detail.effectue),
                hasTask = detail.hasTask || (summary?.hasTask ?: false),
                detailLoaded = true,
                date = date,
            ),
        )
    }

    return merged
}

/* ------------------------------------------------------------------ */
/* Messagerie                                                          */
/* ------------------------------------------------------------------ */

private fun normalizeParty(value: JSONObject?): MessageParty {
    if (value == null) return MessageParty()
    return MessageParty(
        civilite = optStr(value, "civilite").ifBlank { null },
        prenom = optStr(value, "prenom").ifBlank { null },
        nom = optStr(value, "nom").ifBlank { null },
        particule = optStr(value, "particule").ifBlank { null },
    )
}

private fun normalizeMessageFiles(value: Any?): List<MessageFile> {
    val array = if (value is JSONArray) value else return emptyList()
    return arrObj(array).mapNotNull { raw ->
        val id = optLong(raw, "id", 0) ?: 0
        if (id <= 0) null else MessageFile(
            id = id,
            libelle = optStr(raw, "libelle").ifBlank { optStr(raw, "nom") }.ifBlank { "Document" },
            type = optStr(raw, "type").ifBlank { "FICHIER" },
            taille = optNum(raw, "taille")?.takeIf { it > 0 },
        )
    }
}

private fun normalizeMessageSummary(raw: JSONObject, type: MessageFolderType, folderId: Long, index: Int): MessageSummary {
    val idClasseur = if (raw.has("idClasseur") && !raw.isNull("idClasseur")) optLong(raw, "idClasseur", 0) else null
    val resolvedFolderId = if (type == MessageFolderType.RECEIVED) {
        idClasseur ?: folderId
    } else {
        when (type) {
            MessageFolderType.SENT -> -1L
            MessageFolderType.ARCHIVED -> -2L
            MessageFolderType.DRAFT -> -4L
            else -> folderId
        }
    }
    return MessageSummary(
        id = optLong(raw, "id", (index + 1).toLong()) ?: (index + 1).toLong(),
        folderId = resolvedFolderId,
        folderType = type,
        date = optStr(raw, "date"),
        from = normalizeParty(optObj(raw, "from")),
        subject = optStr(raw, "subject").ifBlank { optStr(raw, "objet") }.ifBlank { "(Sans objet)" },
        read = if (raw.has("read")) optBool(raw, "read") else optBool(raw, "lu"),
        files = normalizeMessageFiles(raw.opt("files") ?: raw.opt("documents")),
        idClasseur = idClasseur,
        to = optArr(raw, "to").let { arr -> if (arr.length() > 0) arrObj(arr).map { normalizeParty(it) } else null },
    )
}

fun normalizeMessagesList(rawData: Any?, type: MessageFolderType, folderId: Long): MessagesListResult {
    val raw = record(rawData)
    val container = optObj(raw, "messages") ?: raw
    val list = optArr(container, type.apiValue)

    val messages = arrObj(list).mapIndexed { index, item -> normalizeMessageSummary(item, type, folderId, index) }

    val folders = arrObj(optArr(raw, "classeurs")).mapNotNull { folder ->
        val id = optLong(folder, "id", 0) ?: 0
        if (id <= 0) null else MessageFolder(
            id = id,
            name = optStr(folder, "libelle").ifBlank { "Dossier" },
            type = MessageFolderType.RECEIVED,
            icon = "folder",
        )
    }

    return MessagesListResult(messages = messages, folders = folders)
}

fun normalizeMessageDetail(rawData: Any?, fallbackId: Long): MessageDetail {
    val raw = record(rawData)
    val rawContent = optStr(raw, "content").ifBlank { optStr(raw, "message") }.ifBlank { optStr(raw, "corps") }
    val decoded = decodeMaybeBase64(rawContent)
    return MessageDetail(
        id = optLong(raw, "id", fallbackId) ?: fallbackId,
        subject = optStr(raw, "subject").ifBlank { optStr(raw, "objet") }.ifBlank { "(Sans objet)" },
        content = sanitizeEdHtml(decoded),
        date = optStr(raw, "date").ifBlank { null },
        from = optObj(raw, "from")?.let { normalizeParty(it) },
        to = optArr(raw, "to").let { arr -> if (arr.length() > 0) arrObj(arr).map { normalizeParty(it) } else null },
        files = normalizeMessageFiles(raw.opt("files") ?: raw.opt("documents")),
    )
}

/* ------------------------------------------------------------------ */
/* Vie scolaire                                                        */
/* ------------------------------------------------------------------ */

private fun stripHtmlToText(value: String): String {
    if (value.isBlank()) return ""
    return htmlToPlainText(sanitizeEdHtml(value))
}

private fun schoolLifeKind(typeElement: String, list: String): String {
    val normalized = java.text.Normalizer.normalize(typeElement.lowercase(), java.text.Normalizer.Form.NFD)
        .replace(Regex("[\\u0300-\\u036f]"), "")
    return when {
        normalized.contains("absence") -> "absence"
        normalized.contains("retard") -> "retard"
        normalized.contains("encourag") || normalized.contains("felicit") -> "encouragement"
        normalized.contains("incident") -> "incident"
        normalized.contains("sanction") || normalized.contains("punition") || normalized.contains("exclusion") -> "sanction"
        else -> if (list == "absences") "absence" else "sanction"
    }
}

private fun normalizeSchoolLifeItem(raw: JSONObject, list: String, index: Long): SchoolLifeItem {
    val typeElement = optStr(raw, "typeElement").ifBlank { if (list == "absences") "Absence" else "Sanction" }
    val date = optStr(raw, "date")
    return SchoolLifeItem(
        id = optLong(raw, "id", index) ?: index,
        kind = schoolLifeKind(typeElement, list),
        typeElement = typeElement,
        date = date,
        displayDate = optStr(raw, "displayDate").ifBlank { if (date.isNotBlank()) formatDisplayDate(date) else "" },
        libelle = optStr(raw, "libelle"),
        motif = optStr(raw, "motif"),
        justifie = optBool(raw, "justifie"),
        par = optStr(raw, "par").ifBlank { null },
        commentaire = optStr(raw, "commentaire").ifBlank { null },
        aFaire = optStr(raw, "aFaire").ifBlank { null },
        dateDeroulement = stripHtmlToText(optStr(raw, "dateDeroulement")).ifBlank { null },
        typeJustification = optStr(raw, "typeJustification").trim().ifBlank { null },
    )
}

fun normalizeSchoolLife(rawData: Any?): SchoolLifeData {
    val raw = record(rawData)
    val absences = mutableListOf<SchoolLifeItem>()
    val retards = mutableListOf<SchoolLifeItem>()
    val sanctions = mutableListOf<SchoolLifeItem>()
    val encouragements = mutableListOf<SchoolLifeItem>()
    val autres = mutableListOf<SchoolLifeItem>()

    fun add(item: SchoolLifeItem) {
        when (item.kind) {
            "absence" -> absences.add(item)
            "retard" -> retards.add(item)
            "encouragement" -> encouragements.add(item)
            "sanction" -> sanctions.add(item)
            else -> autres.add(item)
        }
    }

    arrObj(optArr(raw, "absencesRetards")).forEachIndexed { index, item ->
        add(normalizeSchoolLifeItem(item, "absences", (index + 1).toLong()))
    }
    arrObj(optArr(raw, "sanctionsEncouragements")).forEachIndexed { index, item ->
        add(normalizeSchoolLifeItem(item, "sanctions", (index + 1001).toLong()))
    }

    val byDateDesc = Comparator<SchoolLifeItem> { a, b -> b.date.compareTo(a.date) }
    return SchoolLifeData(
        absences = absences.sortedWith(byDateDesc),
        retards = retards.sortedWith(byDateDesc),
        sanctions = sanctions.sortedWith(byDateDesc),
        encouragements = encouragements.sortedWith(byDateDesc),
        autres = autres.sortedWith(byDateDesc),
        justificationEnLigne = optBool(optObj(raw, "parametrage") ?: JSONObject(), "justificationEnLigne"),
    )
}
