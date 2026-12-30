package com.ecoledirectepro.app.data.api

import com.ecoledirectepro.app.data.ApiError
import com.ecoledirectepro.app.data.Course
import com.ecoledirectepro.app.data.DownloadableFile
import com.ecoledirectepro.app.data.GradesData
import com.ecoledirectepro.app.data.HomeworkItem
import com.ecoledirectepro.app.data.HomeworkOverview
import com.ecoledirectepro.app.data.MessageDetail
import com.ecoledirectepro.app.data.MessageFolderType
import com.ecoledirectepro.app.data.MessagesListResult
import com.ecoledirectepro.app.data.SchoolAccount
import com.ecoledirectepro.app.data.SchoolClient
import com.ecoledirectepro.app.data.SchoolLifeData
import com.ecoledirectepro.app.data.apiErrorMessage
import com.ecoledirectepro.app.data.encodeUriComponent
import com.ecoledirectepro.app.data.getSchoolYear
import org.json.JSONObject

private fun ensureSuccess(result: EdApi.EdResult) {
    if (result.code == 200) return
    throw ApiError(apiErrorMessage(result.code, result.message), code = result.code)
}

/** Client ÉcoleDirecte réel (API v3 appelée directement depuis Android). */
class LiveSchoolClient(
    private val api: EdApi,
    private val account: SchoolAccount,
) : SchoolClient {

    override val mode: String = "live"

    private val studentId: Long get() = account.id

    private val messagesBase: String
        get() = if (account.type == "P" && account.familyId != null) {
            "/v3/familles/${account.familyId}"
        } else {
            "/v3/eleves/$studentId"
        }

    override suspend fun getGrades(): GradesData {
        val json = api.postJson(
            "/v3/eleves/$studentId/notes.awp",
            "verbe=get",
            JSONObject().put("anneeScolaire", ""),
        )
        ensureSuccess(json)
        return normalizeGrades(json.data)
    }

    override suspend fun getHomeworkOverview(): HomeworkOverview {
        val json = api.postJson(
            "/v3/Eleves/$studentId/cahierdetexte.awp",
            "verbe=get",
            JSONObject(),
        )
        ensureSuccess(json)
        return normalizeHomeworkOverview(json.data)
    }

    override suspend fun getHomeworkDay(date: String): List<HomeworkItem> {
        val json = api.postJson(
            "/v3/Eleves/$studentId/cahierdetexte/$date.awp",
            "verbe=get",
            JSONObject(),
        )
        ensureSuccess(json)
        return normalizeHomeworkDay(json.data, date)
    }

    override suspend fun setHomeworkDone(idsDone: List<Long>, idsNotDone: List<Long>) {
        val json = api.postJson(
            "/v3/Eleves/$studentId/cahierdetexte.awp",
            "verbe=put",
            JSONObject()
                .put("idDevoirsEffectues", idsDone)
                .put("idDevoirsNonEffectues", idsNotDone),
        )
        ensureSuccess(json)
    }

    override suspend fun getTimetable(start: String, end: String): List<Course> {
        val json = api.postJson(
            "/v3/E/$studentId/emploidutemps.awp",
            "verbe=get",
            JSONObject()
                .put("dateDebut", start)
                .put("dateFin", end)
                .put("avecTrous", false),
        )
        ensureSuccess(json)
        // `data` est ici un tableau JSON.
        return normalizeCourses(json.dataArray)
    }

    override suspend fun getMessages(folderId: Long, type: MessageFolderType): MessagesListResult {
        val year = getSchoolYear()
        val query = listOf(
            "force=false",
            "typeRecuperation=${type.apiValue}",
            "idClasseur=$folderId",
            "orderBy=date",
            "order=desc",
            "query=",
            "onlyRead=",
            "getAll=1",
            "verbe=get",
        ).joinToString("&")
        val json = api.postJson(
            "$messagesBase/messages.awp",
            query,
            JSONObject().put("anneeMessages", year),
        )
        ensureSuccess(json)
        return normalizeMessagesList(json.data, type, folderId)
    }

    override suspend fun getMessage(id: Long, mode: String): MessageDetail {
        val year = getSchoolYear()
        val json = api.postJson(
            "$messagesBase/messages/$id.awp",
            "verbe=get&mode=$mode",
            JSONObject().put("anneeMessages", year),
        )
        ensureSuccess(json)
        return normalizeMessageDetail(json.data, id)
    }

    override suspend fun markMessagesUnread(ids: List<Long>) {
        if (ids.isEmpty()) return
        val year = getSchoolYear()
        val json = api.postJson(
            "$messagesBase/messages.awp",
            "verbe=put",
            JSONObject()
                .put("anneeMessages", year)
                .put("action", "marquerCommeNonLu")
                .put("ids", ids),
        )
        ensureSuccess(json)
    }

    override suspend fun getSchoolLife(): SchoolLifeData {
        val json = api.postJson(
            "/v3/eleves/$studentId/viescolaire.awp",
            "verbe=get",
            JSONObject().put("anneeScolaire", ""),
        )
        if (json.code == 210) return SchoolLifeData()
        ensureSuccess(json)
        return normalizeSchoolLife(json.data)
    }

    override suspend fun downloadFile(file: DownloadableFile): ByteArray {
        val query = buildList {
            add("verbe=get")
            add("fichierId=${file.id}")
            add("leTypeDeFichier=${encodeUriComponent(file.type)}")
            if (file.idDevoir != null) add("idDevoir=${file.idDevoir}")
        }.joinToString("&")
        return api.postBlob("/v3/telechargement.awp", query, JSONObject().put("forceDownload", 0))
    }
}
