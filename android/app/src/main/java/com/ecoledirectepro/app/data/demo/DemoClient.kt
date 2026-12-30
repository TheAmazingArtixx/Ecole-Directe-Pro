package com.ecoledirectepro.app.data.demo

import com.ecoledirectepro.app.data.ApiError
import com.ecoledirectepro.app.data.Course
import com.ecoledirectepro.app.data.DownloadableFile
import com.ecoledirectepro.app.data.GradesData
import com.ecoledirectepro.app.data.HomeworkItem
import com.ecoledirectepro.app.data.HomeworkOverview
import com.ecoledirectepro.app.data.MessageDetail
import com.ecoledirectepro.app.data.MessageFolderType
import com.ecoledirectepro.app.data.MessagesListResult
import com.ecoledirectepro.app.data.SchoolClient
import com.ecoledirectepro.app.data.SchoolLifeData
import com.ecoledirectepro.app.data.Storage
import com.ecoledirectepro.app.data.sanitizeEdHtml
import kotlinx.coroutines.delay
import java.time.LocalDate
import java.time.LocalDateTime

/**
 * Client de démonstration : aucune requête réseau, données réalistes générées
 * autour de la date du jour, état conservé localement (devoirs cochés, messages lus).
 */
class DemoSchoolClient(private val storage: Storage) : SchoolClient {

    override val mode: String = "demo"

    companion object {
        private const val DONE_STORAGE_KEY = "edp.demo.done.v1"
        private const val READ_STORAGE_KEY = "edp.demo.read.v1"
    }

    override suspend fun getGrades(): GradesData {
        delay(180)
        return buildDemoGrades(LocalDate.now())
    }

    override suspend fun getHomeworkOverview(): HomeworkOverview {
        delay(180)
        val items = buildDemoHomework(LocalDate.now(), storage.readDemoOverrides(DONE_STORAGE_KEY))
        val dates = linkedMapOf<String, MutableList<HomeworkItem>>()
        for (summary in buildDemoHomeworkSummary(items)) {
            dates.getOrPut(summary.date) { mutableListOf() }.add(summary)
        }
        return HomeworkOverview(dates)
    }

    override suspend fun getHomeworkDay(date: String): List<HomeworkItem> {
        delay(150)
        return buildDemoHomework(LocalDate.now(), storage.readDemoOverrides(DONE_STORAGE_KEY)).filter { it.date == date }
    }

    override suspend fun setHomeworkDone(idsDone: List<Long>, idsNotDone: List<Long>) {
        delay(160)
        val overrides = storage.readDemoOverrides(DONE_STORAGE_KEY).toMutableMap()
        idsDone.forEach { overrides[it] = true }
        idsNotDone.forEach { overrides[it] = false }
        storage.writeDemoOverrides(DONE_STORAGE_KEY, overrides)
    }

    override suspend fun getTimetable(start: String, end: String): List<Course> {
        delay(220)
        return buildDemoTimetable(start, end, LocalDate.now())
    }

    override suspend fun getMessages(folderId: Long, type: MessageFolderType): MessagesListResult {
        delay(180)
        val mailbox = buildDemoMailbox(LocalDateTime.now(), storage.readDemoOverrides(READ_STORAGE_KEY))
        val messages = mailbox.summaries.filter { message ->
            if (type != MessageFolderType.RECEIVED) {
                message.folderType == type
            } else if (folderId > 0) {
                message.idClasseur == folderId
            } else {
                message.folderType == MessageFolderType.RECEIVED && (message.idClasseur ?: 0L) == 0L
            }
        }
        return MessagesListResult(messages = messages, folders = mailbox.customFolders)
    }

    override suspend fun getMessage(id: Long, mode: String): MessageDetail {
        delay(200)
        val mailbox = buildDemoMailbox(LocalDateTime.now(), storage.readDemoOverrides(READ_STORAGE_KEY))
        val detail = mailbox.details[id] ?: throw ApiError("Ce message est introuvable.", status = 404)
        val overrides = storage.readDemoOverrides(READ_STORAGE_KEY).toMutableMap()
        overrides[id] = true
        storage.writeDemoOverrides(READ_STORAGE_KEY, overrides)
        return detail.copy(content = sanitizeEdHtml(detail.content))
    }

    override suspend fun markMessagesUnread(ids: List<Long>) {
        delay(140)
        val overrides = storage.readDemoOverrides(READ_STORAGE_KEY).toMutableMap()
        ids.forEach { overrides[it] = false }
        storage.writeDemoOverrides(READ_STORAGE_KEY, overrides)
    }

    override suspend fun getSchoolLife(): SchoolLifeData {
        delay(180)
        return buildDemoSchoolLife(LocalDate.now())
    }

    override suspend fun downloadFile(file: DownloadableFile): ByteArray {
        delay(220)
        val content = listOf(
            "École Directe Pro — document de démonstration",
            "Fichier : ${file.libelle}",
            "",
            "Ce fichier est fictif et sert uniquement à illustrer le téléchargement des pièces jointes.",
            "Avec un compte ÉcoleDirecte réel, le fichier original serait téléchargé depuis l'API.",
        ).joinToString("\n")
        return content.toByteArray(Charsets.UTF_8)
    }
}
