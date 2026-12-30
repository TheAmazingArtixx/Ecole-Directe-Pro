package com.ecoledirectepro.app

import android.app.Application
import android.content.ContentValues
import android.content.Context
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.ecoledirectepro.app.data.ApiError
import com.ecoledirectepro.app.data.AuthStatus
import com.ecoledirectepro.app.data.Course
import com.ecoledirectepro.app.data.DownloadableFile
import com.ecoledirectepro.app.data.GradesData
import com.ecoledirectepro.app.data.HomeworkItem
import com.ecoledirectepro.app.data.LoginOutcome
import com.ecoledirectepro.app.data.MessageDetail
import com.ecoledirectepro.app.data.MessageFolder
import com.ecoledirectepro.app.data.MessageFolderType
import com.ecoledirectepro.app.data.MessageSummary
import com.ecoledirectepro.app.data.SchoolAccount
import com.ecoledirectepro.app.data.SchoolClient
import com.ecoledirectepro.app.data.SchoolLifeData
import com.ecoledirectepro.app.data.SecurityQuestion
import com.ecoledirectepro.app.data.SecurityQuestionChoice
import com.ecoledirectepro.app.data.StoredSession
import com.ecoledirectepro.app.data.Storage
import com.ecoledirectepro.app.data.TrustedDeviceTokens
import com.ecoledirectepro.app.data.api.LiveSchoolClient
import com.ecoledirectepro.app.data.api.mergeHomeworkDay
import com.ecoledirectepro.app.data.api.normalizeLoginAccounts
import com.ecoledirectepro.app.data.apiErrorMessage
import com.ecoledirectepro.app.data.decodeBase64Text
import com.ecoledirectepro.app.data.decodeMaybeBase64
import com.ecoledirectepro.app.data.demo.DEMO_STUDENT
import com.ecoledirectepro.app.data.demo.DemoSchoolClient
import com.ecoledirectepro.app.data.friendlyMessage
import com.ecoledirectepro.app.data.getFullName
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import java.io.File
import java.time.Instant

val BASE_FOLDERS: List<MessageFolder> = listOf(
    MessageFolder(id = 0, name = "Boîte de réception", type = MessageFolderType.RECEIVED, icon = "inbox"),
    MessageFolder(id = -1, name = "Envoyés", type = MessageFolderType.SENT, icon = "send"),
    MessageFolder(id = -2, name = "Archivés", type = MessageFolderType.ARCHIVED, icon = "archive"),
    MessageFolder(id = -4, name = "Brouillons", type = MessageFolderType.DRAFT, icon = "draft"),
)

fun messageListKey(type: MessageFolderType, folderId: Long): String = "${type.apiValue}:$folderId"

data class AppState(
    val authStatus: AuthStatus = AuthStatus.LOADING,
    val session: StoredSession? = null,
    val notice: String? = null,
    val twoFactor: SecurityQuestion? = null,

    val grades: GradesData? = null,
    val gradesLoading: Boolean = true,
    val gradesError: String? = null,

    val homeworkSummaries: Map<String, List<HomeworkItem>> = emptyMap(),
    val homeworkDetails: Map<String, List<HomeworkItem>> = emptyMap(),
    val homeworkDetailLoaded: Set<String> = emptySet(),
    val homeworkDetailFailed: Set<String> = emptySet(),
    val homeworkLoading: Boolean = true,
    val homeworkError: String? = null,

    val schoolLife: SchoolLifeData? = null,
    val schoolLifeLoading: Boolean = true,
    val schoolLifeError: String? = null,

    val timetableCache: Map<String, List<Course>> = emptyMap(),
    val timetableLoading: Set<String> = emptySet(),
    val timetableErrors: Map<String, String> = emptyMap(),

    val messagesLists: Map<String, List<MessageSummary>> = emptyMap(),
    val messageFolders: List<MessageFolder> = BASE_FOLDERS,
    val messagesLoading: Set<String> = emptySet(),
    val messagesErrors: Map<String, String> = emptyMap(),
    val messageDetails: Map<Long, MessageDetail> = emptyMap(),
    val messageDetailLoading: Set<Long> = emptySet(),
    val messageDetailErrors: Map<Long, String> = emptyMap(),

    val refreshTick: Int = 0,
)

private data class PendingAuth(
    val api: com.ecoledirectepro.app.data.api.EdApi,
    val identifiant: String,
    val motdepasse: String,
    val remember: Boolean,
)

class AppViewModel(application: Application) : AndroidViewModel(application) {

    private val storage = Storage(application)

    var state by mutableStateOf(AppState())
        private set

    private val _toast = MutableSharedFlow<String>(extraBufferCapacity = 8)
    val toast = _toast.asSharedFlow()

    private var client: SchoolClient? = null
    private var apiRef: com.ecoledirectepro.app.data.api.EdApi? = null
    private var pendingAuth: PendingAuth? = null

    private var gradesLoaded = false
    private var gradesRunning = false
    private var homeworkLoaded = false
    private var homeworkRunning = false
    private var schoolLifeLoaded = false
    private var schoolLifeRunning = false
    private val detailLoadingNow = mutableSetOf<String>()
    private val loadedMessageKeys = mutableSetOf<String>()
    private val detailMessageLoadingNow = mutableSetOf<Long>()

    init {
        restoreSession()
    }

    private fun showToast(message: String) {
        _toast.tryEmit(message)
    }

    /* ----------------------------- Session ----------------------------- */

    private fun activeAccountOf(session: StoredSession): SchoolAccount? =
        session.accounts.firstOrNull { it.id == session.activeAccountId } ?: session.accounts.firstOrNull()

    val account: SchoolAccount?
        get() = state.session?.let { activeAccountOf(it) }

    val isDemo: Boolean
        get() = state.session?.mode == "demo"

    val unreadCount: Int
        get() = state.messagesLists[messageListKey(MessageFolderType.RECEIVED, 0)]?.count { !it.read } ?: 0

    fun rememberedIdentifier(): String = storage.getRememberedIdentifier()

    private fun encodeSecurityTextForDisplay(value: String): String {
        val auto = decodeMaybeBase64(value)
        if (auto != value) return auto
        return try {
            val direct = decodeBase64Text(value)
            if (direct.isNotEmpty() && !direct.contains('\uFFFD')) direct else value
        } catch (_: Exception) {
            value
        }
    }

    private fun restoreSession() {
        viewModelScope.launch {
            try {
                val stored = storage.loadSession()
                if (stored == null) {
                    state = state.copy(authStatus = AuthStatus.UNAUTHENTICATED)
                    return@launch
                }
                val account = activeAccountOf(stored)
                val normalized = stored.copy(activeAccountId = account?.id ?: stored.activeAccountId)
                var api: com.ecoledirectepro.app.data.api.EdApi? = null
                if (normalized.mode == "live") {
                    api = com.ecoledirectepro.app.data.api.EdApi(normalized.token, normalized.twoFaToken ?: "")
                    apiRef = api
                    bindTokenPersistence(api)
                }
                applyRuntime(normalized, api)
            } catch (_: Exception) {
                state = state.copy(authStatus = AuthStatus.UNAUTHENTICATED)
            }
        }
    }

    private fun bindTokenPersistence(api: com.ecoledirectepro.app.data.api.EdApi) {
        api.onTokens = { token, twoFa ->
            val current = state.session
            if (current != null && current.mode == "live") {
                val next = current.copy(
                    token = token ?: current.token,
                    twoFaToken = twoFa ?: current.twoFaToken,
                )
                if (next != current) {
                    state = state.copy(session = next)
                    viewModelScope.launch(Dispatchers.IO) { storage.saveSession(next) }
                }
            }
        }
    }

    private fun buildClient(target: StoredSession, api: com.ecoledirectepro.app.data.api.EdApi?): SchoolClient? {
        if (target.mode == "demo") return DemoSchoolClient(storage)
        val account = activeAccountOf(target) ?: return null
        if (api == null) return null
        return LiveSchoolClient(api, account)
    }

    private fun resetDataState(current: AppState): AppState = current.copy(
        grades = null,
        gradesLoading = true,
        gradesError = null,
        homeworkSummaries = emptyMap(),
        homeworkDetails = emptyMap(),
        homeworkDetailLoaded = emptySet(),
        homeworkDetailFailed = emptySet(),
        homeworkLoading = true,
        homeworkError = null,
        schoolLife = null,
        schoolLifeLoading = true,
        schoolLifeError = null,
        timetableCache = emptyMap(),
        timetableLoading = emptySet(),
        timetableErrors = emptyMap(),
        messagesLists = emptyMap(),
        messageFolders = BASE_FOLDERS,
        messagesLoading = emptySet(),
        messagesErrors = emptyMap(),
        messageDetails = emptyMap(),
        messageDetailLoading = emptySet(),
        messageDetailErrors = emptyMap(),
        refreshTick = 0,
    )

    private fun resetGuards() {
        gradesLoaded = false
        gradesRunning = false
        homeworkLoaded = false
        homeworkRunning = false
        schoolLifeLoaded = false
        schoolLifeRunning = false
        detailLoadingNow.clear()
        loadedMessageKeys.clear()
        detailMessageLoadingNow.clear()
    }

    private fun applyRuntime(session: StoredSession, api: com.ecoledirectepro.app.data.api.EdApi?) {
        resetGuards()
        client = buildClient(session, api)
        state = resetDataState(state).copy(
            session = session,
            authStatus = AuthStatus.AUTHENTICATED,
            notice = null,
            twoFactor = null,
        )
        loadInitialData()
    }

    private fun finalizeLiveLogin(
        api: com.ecoledirectepro.app.data.api.EdApi,
        result: com.ecoledirectepro.app.data.api.EdApi.EdLoginResult,
        remember: Boolean,
        identifiant: String,
    ) {
        val rawAccounts = result.data.opt("accounts")
        val accounts = normalizeLoginAccounts(if (rawAccounts is JSONArray) rawAccounts else JSONArray(), identifiant)
        if (accounts.isEmpty()) {
            throw ApiError("Ce compte n'est pas un compte élève ou famille. Les comptes enseignants ne sont pas pris en charge par École Directe Pro.")
        }
        val now = Instant.now().toString()
        val next = StoredSession(
            version = 1,
            mode = "live",
            token = result.token.ifBlank { api.token },
            twoFaToken = result.twoFaToken.ifBlank { api.twoFaToken }.ifBlank { null },
            accounts = accounts,
            activeAccountId = accounts.first().id,
            remember = remember,
            createdAt = now,
            lastLoginAt = now,
        )
        api.token = next.token
        if (next.twoFaToken != null) api.twoFaToken = next.twoFaToken
        apiRef = api
        bindTokenPersistence(api)

        storage.saveRememberedIdentifier(if (remember) identifiant else "")
        val saved = storage.saveSession(next)
        pendingAuth = null
        applyRuntime(saved, api)
    }

    suspend fun login(identifiant: String, motdepasse: String, remember: Boolean): LoginOutcome {
        val id = identifiant.trim()
        if (id.isEmpty() || motdepasse.isEmpty()) {
            throw ApiError("Renseigne ton identifiant et ton mot de passe.")
        }
        state = state.copy(twoFactor = null, notice = null)
        pendingAuth = null

        val api = com.ecoledirectepro.app.data.api.EdApi()
        val trusted = storage.loadTrustedDevice(id)
        val result = api.login(id, motdepasse, trusted, remember)

        if (result.code == 250) {
            val questionResponse = api.getSecurityQuestion()
            val question = questionResponse.data.optString("question", "")
            if (questionResponse.code != 200 || question.isBlank()) {
                throw ApiError(apiErrorMessage(questionResponse.code, questionResponse.message), code = questionResponse.code)
            }
            val rawArray = questionResponse.data.optJSONArray("propositions")
            val rawPropositions = mutableListOf<String>()
            if (rawArray != null) {
                for (i in 0 until rawArray.length()) {
                    val value = rawArray.opt(i)
                    if (value is String && value.isNotEmpty()) rawPropositions.add(value)
                }
            }
            if (rawPropositions.isEmpty()) {
                throw ApiError("ÉcoleDirecte a demandé une vérification, mais aucune réponse n'a été proposée. Réessaie.")
            }
            pendingAuth = PendingAuth(api, id, motdepasse, remember)
            state = state.copy(
                twoFactor = SecurityQuestion(
                    question = encodeSecurityTextForDisplay(question),
                    choices = rawPropositions.map { proposition ->
                        SecurityQuestionChoice(
                            label = encodeSecurityTextForDisplay(proposition),
                            value = proposition,
                        )
                    },
                ),
            )
            return LoginOutcome.TWO_FACTOR
        }

        if (result.code == 200) {
            finalizeLiveLogin(api, result, remember, id)
            return LoginOutcome.AUTHENTICATED
        }

        throw ApiError(apiErrorMessage(result.code, result.message), code = result.code)
    }

    suspend fun submitSecurityAnswer(choix: String) {
        val pending = pendingAuth ?: throw ApiError("La vérification a expiré. Relance la connexion.")
        val answer = pending.api.answerSecurityQuestion(choix)
        val cn = answer.data.optString("cn", "")
        val cv = answer.data.optString("cv", "")
        if (answer.code != 200 || cn.isBlank() || cv.isBlank()) {
            throw ApiError(apiErrorMessage(answer.code, answer.message), code = answer.code)
        }
        val trusted = TrustedDeviceTokens(cn, cv)
        // Même GTK et mêmes jetons X-Token / 2FA-Token que pour le QCM.
        val result = pending.api.login(
            pending.identifiant,
            pending.motdepasse,
            trusted,
            remember = pending.remember,
            reuseGtk = true,
        )
        if (result.code == 250) {
            throw ApiError("ÉcoleDirecte redemande la vérification de sécurité. Réessaie dans un instant.")
        }
        if (result.code != 200) {
            throw ApiError(apiErrorMessage(result.code, result.message), code = result.code)
        }
        finalizeLiveLogin(pending.api, result, pending.remember, pending.identifiant)
        if (pending.remember) storage.saveTrustedDevice(pending.identifiant, trusted)
    }

    fun cancelTwoFactor() {
        pendingAuth = null
        state = state.copy(twoFactor = null)
    }

    fun loginDemo() {
        val now = Instant.now().toString()
        val demoSession = StoredSession(
            version = 1,
            mode = "demo",
            token = "demo-session",
            accounts = listOf(
                SchoolAccount(
                    id = DEMO_STUDENT.id,
                    type = "E",
                    firstName = DEMO_STUDENT.firstName,
                    lastName = DEMO_STUDENT.lastName,
                    email = DEMO_STUDENT.email,
                    schoolName = DEMO_STUDENT.schoolName,
                    className = DEMO_STUDENT.className,
                    classCode = DEMO_STUDENT.classCode,
                    identifiant = DEMO_STUDENT.identifiant,
                ),
            ),
            activeAccountId = DEMO_STUDENT.id,
            remember = false,
            createdAt = now,
            lastLoginAt = now,
        )
        val saved = storage.saveSession(demoSession)
        apiRef = null
        pendingAuth = null
        applyRuntime(saved, null)
    }

    fun logout(message: String? = null) {
        storage.clearStoredAuth()
        apiRef = null
        pendingAuth = null
        client = null
        resetGuards()
        val fresh = resetDataState(AppState())
        state = fresh.copy(authStatus = AuthStatus.UNAUTHENTICATED, notice = message)
    }

    fun expireSession() {
        logout("Ta session a expiré. Reconnecte-toi pour continuer.")
    }

    fun switchAccount(accountId: Long) {
        val current = state.session ?: return
        if (current.activeAccountId == accountId) return
        val account = current.accounts.firstOrNull { it.id == accountId } ?: return
        val next = current.copy(activeAccountId = accountId)
        state = state.copy(session = next)
        viewModelScope.launch(Dispatchers.IO) { storage.saveSession(next) }
        if (next.mode == "demo") {
            client = DemoSchoolClient(storage)
        } else {
            val api = apiRef ?: return
            client = LiveSchoolClient(api, account)
        }
        resetGuards()
        state = resetDataState(state).copy(session = next)
        loadInitialData()
    }

    fun clearNotice() {
        state = state.copy(notice = null)
    }

    private fun handleSessionError(error: Throwable): Boolean {
        if (error is ApiError && error.isSessionError) {
            expireSession()
            return true
        }
        return false
    }

    /* ------------------------------ Notes ------------------------------ */

    fun loadGrades(force: Boolean = false) {
        if (gradesRunning) return
        if (!force && gradesLoaded) return
        val activeClient = client ?: return
        gradesRunning = true
        state = state.copy(gradesLoading = true, gradesError = null)
        viewModelScope.launch {
            try {
                val data = activeClient.getGrades()
                gradesLoaded = true
                state = state.copy(grades = data)
            } catch (error: Throwable) {
                if (!handleSessionError(error)) {
                    state = state.copy(gradesError = friendlyMessage(error))
                }
            } finally {
                gradesRunning = false
                state = state.copy(gradesLoading = false)
            }
        }
    }

    /* ------------------------- Cahier de textes ------------------------ */

    fun ensureHomeworkDetails(dates: List<String>) {
        val activeClient = client ?: return
        val unique = dates.filter { Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(it) }.distinct()
        for (date in unique) {
            if (state.homeworkDetailLoaded.contains(date) || detailLoadingNow.contains(date)) continue
            detailLoadingNow.add(date)
            viewModelScope.launch {
                try {
                    val details = activeClient.getHomeworkDay(date)
                    state = state.copy(
                        homeworkDetails = state.homeworkDetails + (date to details),
                        homeworkDetailLoaded = state.homeworkDetailLoaded + date,
                        homeworkDetailFailed = state.homeworkDetailFailed - date,
                    )
                } catch (error: Throwable) {
                    if (handleSessionError(error)) return@launch
                    // Le résumé du devoir reste utilisable même si le détail échoue.
                    state = state.copy(homeworkDetailFailed = state.homeworkDetailFailed + date)
                } finally {
                    detailLoadingNow.remove(date)
                }
            }
        }
    }

    fun loadHomework(force: Boolean = false) {
        if (homeworkRunning) return
        if (!force && homeworkLoaded) return
        val activeClient = client ?: return
        homeworkRunning = true
        state = state.copy(homeworkLoading = true, homeworkError = null)
        viewModelScope.launch {
            try {
                val overview = activeClient.getHomeworkOverview()
                homeworkLoaded = true
                state = state.copy(homeworkSummaries = overview.dates)
                val dates = overview.dates.keys.sorted()
                if (dates.isNotEmpty()) ensureHomeworkDetails(dates.take(6))
            } catch (error: Throwable) {
                if (!handleSessionError(error)) {
                    state = state.copy(homeworkError = friendlyMessage(error))
                }
            } finally {
                homeworkRunning = false
                state = state.copy(homeworkLoading = false)
            }
        }
    }

    fun homeworkDays(): Map<String, List<HomeworkItem>> {
        val dates = (state.homeworkSummaries.keys + state.homeworkDetails.keys).toSortedSet()
        val result = linkedMapOf<String, List<HomeworkItem>>()
        for (date in dates) {
            result[date] = mergeHomeworkDay(
                summaries = state.homeworkSummaries[date] ?: emptyList(),
                details = state.homeworkDetails[date] ?: emptyList(),
                date = date,
            )
        }
        return result
    }

    fun toggleHomework(item: HomeworkItem) {
        val activeClient = client ?: return
        val nextDone = !item.effectue

        fun applyTo(map: Map<String, List<HomeworkItem>>): Map<String, List<HomeworkItem>> {
            val list = map[item.date] ?: return map
            return map + (item.date to list.map { if (it.id == item.id) it.copy(effectue = nextDone) else it })
        }

        state = state.copy(
            homeworkSummaries = applyTo(state.homeworkSummaries),
            homeworkDetails = applyTo(state.homeworkDetails),
        )

        viewModelScope.launch {
            try {
                if (nextDone) activeClient.setHomeworkDone(listOf(item.id), emptyList())
                else activeClient.setHomeworkDone(emptyList(), listOf(item.id))
                showToast(if (nextDone) "Bravo, devoir marqué comme fait !" else "Devoir remis dans « À faire ».")
            } catch (error: Throwable) {
                // Annulation optimiste en cas d'échec.
                fun revert(map: Map<String, List<HomeworkItem>>): Map<String, List<HomeworkItem>> {
                    val list = map[item.date] ?: return map
                    return map + (item.date to list.map { if (it.id == item.id) it.copy(effectue = item.effectue) else it })
                }
                state = state.copy(
                    homeworkSummaries = revert(state.homeworkSummaries),
                    homeworkDetails = revert(state.homeworkDetails),
                )
                if (handleSessionError(error)) return@launch
                showToast(friendlyMessage(error))
            }
        }
    }

    /* --------------------------- Vie scolaire -------------------------- */

    fun loadSchoolLife(force: Boolean = false) {
        if (schoolLifeRunning) return
        if (!force && schoolLifeLoaded) return
        val activeClient = client ?: return
        schoolLifeRunning = true
        state = state.copy(schoolLifeLoading = true, schoolLifeError = null)
        viewModelScope.launch {
            try {
                val data = activeClient.getSchoolLife()
                schoolLifeLoaded = true
                state = state.copy(schoolLife = data)
            } catch (error: Throwable) {
                if (!handleSessionError(error)) {
                    state = state.copy(schoolLifeError = friendlyMessage(error))
                }
            } finally {
                schoolLifeRunning = false
                state = state.copy(schoolLifeLoading = false)
            }
        }
    }

    /* -------------------------- Emploi du temps ------------------------ */

    fun loadTimetable(start: String, end: String, force: Boolean = false) {
        if (!Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(start) || !Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(end)) return
        val key = "${start}_$end"
        if (state.timetableLoading.contains(key)) return
        if (!force && state.timetableCache.containsKey(key)) return
        val activeClient = client ?: return
        state = state.copy(
            timetableLoading = state.timetableLoading + key,
            timetableErrors = state.timetableErrors - key,
        )
        viewModelScope.launch {
            try {
                val courses = activeClient.getTimetable(start, end)
                state = state.copy(
                    timetableCache = state.timetableCache + (key to courses),
                    timetableLoading = state.timetableLoading - key,
                )
            } catch (error: Throwable) {
                if (handleSessionError(error)) return@launch
                state = state.copy(
                    timetableErrors = state.timetableErrors + (key to friendlyMessage(error)),
                    timetableLoading = state.timetableLoading - key,
                )
            }
        }
    }

    /* ----------------------------- Messagerie -------------------------- */

    fun loadMessages(folderId: Long, type: MessageFolderType, force: Boolean = false) {
        val key = messageListKey(type, folderId)
        if (state.messagesLoading.contains(key)) return
        if (!force && loadedMessageKeys.contains(key)) return
        val activeClient = client ?: return
        state = state.copy(
            messagesLoading = state.messagesLoading + key,
            messagesErrors = state.messagesErrors - key,
        )
        viewModelScope.launch {
            try {
                val result = activeClient.getMessages(folderId, type)
                loadedMessageKeys.add(key)
                val mergedFolders = mergeFolders(state.messageFolders, result.folders)
                state = state.copy(
                    messagesLists = state.messagesLists + (key to result.messages),
                    messageFolders = mergedFolders,
                    messagesLoading = state.messagesLoading - key,
                )
            } catch (error: Throwable) {
                if (handleSessionError(error)) return@launch
                state = state.copy(
                    messagesErrors = state.messagesErrors + (key to friendlyMessage(error)),
                    messagesLoading = state.messagesLoading - key,
                )
            }
        }
    }

    private fun mergeFolders(base: List<MessageFolder>, incoming: List<MessageFolder>): List<MessageFolder> {
        val seen = base.map { "${it.type.apiValue}:${it.id}" }.toMutableSet()
        val merged = base.toMutableList()
        for (folder in incoming) {
            val key = "${folder.type.apiValue}:${folder.id}"
            if (seen.contains(key)) continue
            seen.add(key)
            merged.add(folder)
        }
        return merged
    }

    private fun setReadStateInLists(ids: List<Long>, read: Boolean) {
        if (ids.isEmpty()) return
        val idSet = ids.toSet()
        val next = mutableMapOf<String, List<MessageSummary>>()
        for ((key, list) in state.messagesLists) {
            next[key] = list.map { if (idSet.contains(it.id)) it.copy(read = read) else it }
        }
        state = state.copy(messagesLists = next)
    }

    fun openMessage(message: MessageSummary) {
        if (detailMessageLoadingNow.contains(message.id)) return
        if (state.messageDetails.containsKey(message.id) && message.read) return
        val activeClient = client ?: return
        val mode = if (message.folderType == MessageFolderType.SENT || message.folderType == MessageFolderType.DRAFT) {
            "expediteur"
        } else {
            "destinataire"
        }
        detailMessageLoadingNow.add(message.id)
        state = state.copy(
            messageDetailLoading = state.messageDetailLoading + message.id,
            messageDetailErrors = state.messageDetailErrors - message.id,
        )
        viewModelScope.launch {
            try {
                val detail = activeClient.getMessage(message.id, mode)
                val merged = detail.copy(
                    subject = detail.subject.ifBlank { message.subject },
                    from = detail.from ?: message.from,
                    files = if (detail.files.isNotEmpty()) detail.files else message.files,
                )
                state = state.copy(messageDetails = state.messageDetails + (message.id to merged))
                setReadStateInLists(listOf(message.id), true)
            } catch (error: Throwable) {
                if (!handleSessionError(error)) {
                    state = state.copy(messageDetailErrors = state.messageDetailErrors + (message.id to friendlyMessage(error)))
                }
            } finally {
                detailMessageLoadingNow.remove(message.id)
                state = state.copy(messageDetailLoading = state.messageDetailLoading - message.id)
            }
        }
    }

    suspend fun markMessageUnread(ids: List<Long>): Boolean {
        if (ids.isEmpty()) return true
        val activeClient = client ?: return false
        return try {
            activeClient.markMessagesUnread(ids)
            setReadStateInLists(ids, false)
            val idSet = ids.toSet()
            state = state.copy(messageDetails = state.messageDetails.filterKeys { !idSet.contains(it) })
            showToast("Message marqué comme non lu.")
            true
        } catch (error: Throwable) {
            if (handleSessionError(error)) return false
            showToast(friendlyMessage(error))
            false
        }
    }

    /* ------------------------------- Divers ---------------------------- */

    fun refreshAll() {
        detailLoadingNow.clear()
        state = state.copy(
            homeworkDetails = emptyMap(),
            homeworkDetailLoaded = emptySet(),
            homeworkDetailFailed = emptySet(),
            refreshTick = state.refreshTick + 1,
        )
        loadGrades(true)
        loadHomework(true)
        loadSchoolLife(true)
        loadMessages(0, MessageFolderType.RECEIVED, true)
    }

    private fun loadInitialData() {
        loadGrades()
        loadHomework()
        loadSchoolLife()
        loadMessages(0, MessageFolderType.RECEIVED)
    }

    /* --------------------------- Téléchargements ------------------------ */

    fun downloadFile(file: DownloadableFile) {
        val activeClient = client ?: return
        viewModelScope.launch {
            try {
                val bytes = activeClient.downloadFile(file)
                showToast("Téléchargement lancé.")
                val savedName = withContext(Dispatchers.IO) {
                    saveDownload(getApplication(), file.libelle, file.type, bytes)
                }
                if (savedName != null) {
                    showToast("Fichier enregistré : $savedName")
                } else {
                    showToast("Le téléchargement a échoué. Réessaie dans un instant.")
                }
            } catch (error: Throwable) {
                if (handleSessionError(error)) return@launch
                showToast(friendlyMessage(error))
            }
        }
    }
}

/** Enregistre un fichier dans Téléchargements (MediaStore sur Android 10+, dossier de l'app avant). */
fun saveDownload(context: Context, fileName: String, mimeHint: String, bytes: ByteArray): String? {
    val safeName = fileName.replace(Regex("[/\\\\:*?\"<>|]"), "_").ifBlank { "document" }
    return try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, safeName)
                put(
                    MediaStore.MediaColumns.MIME_TYPE,
                    if (mimeHint.contains("/")) mimeHint else "application/octet-stream",
                )
                put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
            }
            val uri = context.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: return null
            context.contentResolver.openOutputStream(uri)?.use { it.write(bytes) } ?: return null
            safeName
        } else {
            val dir = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: context.filesDir
            val file = File(dir, safeName)
            file.writeBytes(bytes)
            safeName
        }
    } catch (_: Exception) {
        null
    }
}

