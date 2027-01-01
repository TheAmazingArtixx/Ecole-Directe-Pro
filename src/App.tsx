import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { DataProvider } from "./context/DataContext";
import { ToastProvider } from "./components/ui/Toast";
import { BootScreen } from "./components/layout/BootScreen";
import { AppShell } from "./components/layout/AppShell";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { HomeworkPage } from "./pages/HomeworkPage";
import { SessionContentPage } from "./pages/SessionContentPage";
import { TimetablePage } from "./pages/TimetablePage";
import { GradesPage } from "./pages/GradesPage";
import { MessagesPage } from "./pages/MessagesPage";
import { SchoolLifePage } from "./pages/SchoolLifePage";
import { NotFoundPage } from "./pages/NotFoundPage";

/**
 * Enveloppe les pages authentifiées : vérifie la session, fournit les données
 * du compte actif puis affiche la coque de navigation.
 */
function ProtectedShell() {
  const { status, session, account, client, expireSession } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <BootScreen label="Vérification de ta session…" />;
  }

  if (status !== "authenticated" || !session || !account || !client) {
    return (
      <Navigate
        to="/connexion"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  return (
    <DataProvider key={account.id} client={client} expireSession={expireSession}>
      <AppShell />
    </DataProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/connexion" element={<LoginPage />} />
            <Route element={<ProtectedShell />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/notes" element={<GradesPage />} />
              <Route path="/devoirs" element={<HomeworkPage />} />
              <Route path="/seances" element={<SessionContentPage />} />
              <Route path="/emploi-du-temps" element={<TimetablePage />} />
              <Route path="/messagerie" element={<MessagesPage />} />
              <Route path="/vie-scolaire" element={<SchoolLifePage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
