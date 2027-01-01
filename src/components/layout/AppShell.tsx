import { useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  BookOpenCheck,
  BookOpenText,
  CalendarDays,
  ChevronRight,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  RefreshCw,
  School,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useSchoolData } from "../../context/DataContext";
import { formatDateLong } from "../../lib/date";
import { cn, getFullName } from "../../lib/utils";
import { Logo } from "../brand/Logo";
import { Avatar } from "../ui/Avatar";
import { Modal } from "../ui/Modal";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  badge?: "unread";
}

const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Accueil", icon: LayoutDashboard, end: true },
  { to: "/notes", label: "Notes & bulletins", icon: GraduationCap },
  { to: "/devoirs", label: "Cahier de textes", icon: BookOpenCheck },
  { to: "/seances", label: "Contenu de séance", icon: BookOpenText },
  { to: "/emploi-du-temps", label: "Emploi du temps", icon: CalendarDays },
  { to: "/messagerie", label: "Messagerie", icon: Mail, badge: "unread" },
  { to: "/vie-scolaire", label: "Vie scolaire", icon: ShieldCheck },
];

const PAGE_TITLES: Record<string, string> = {
  "/": "Accueil",
  "/notes": "Notes & bulletins",
  "/devoirs": "Cahier de textes",
  "/seances": "Contenu de séance",
  "/emploi-du-temps": "Emploi du temps",
  "/messagerie": "Messagerie",
  "/vie-scolaire": "Vie scolaire",
};

const MOBILE_ITEMS: {
  key: string;
  to?: string;
  label: string;
  lines?: string[];
  icon: NavItem["icon"];
  end?: boolean;
  more?: boolean;
}[] = [
  { key: "home", to: "/", label: "Accueil", icon: LayoutDashboard, end: true },
  { key: "notes", to: "/notes", label: "Notes", icon: GraduationCap },
  { key: "homework", to: "/devoirs", label: "Devoirs", icon: BookOpenCheck },
  { key: "timetable", to: "/emploi-du-temps", label: "Emploi du temps", lines: ["Emploi", "du temps"], icon: CalendarDays },
  { key: "more", label: "Plus", icon: Menu, more: true },
];

function pageTitleFor(pathname: string): string {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  const match = Object.keys(PAGE_TITLES).find((path) => path !== "/" && pathname.startsWith(path));
  return match ? PAGE_TITLES[match] : "École Directe Pro";
}

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { account, session, logout, switchAccount } = useAuth();
  const { unreadCount, refreshAll } = useSchoolData();

  const [refreshing, setRefreshing] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const title = pageTitleFor(location.pathname);
  const todayLabel = useMemo(() => formatDateLong(new Date()), []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
    document.title = `${title} · École Directe Pro`;
    setMoreOpen(false);
  }, [location.pathname, title]);

  if (!account || !session) return null;

  const fullName = getFullName(account.firstName, account.lastName);
  const isMoreActive =
    location.pathname.startsWith("/messagerie") ||
    location.pathname.startsWith("/seances") ||
    location.pathname.startsWith("/vie-scolaire");

  const handleRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    refreshAll();
    window.setTimeout(() => setRefreshing(false), 900);
  };

  const handleLogout = () => {
    setMoreOpen(false);
    logout();
  };

  return (
    <div className="min-h-dvh bg-white">
      {/* ------------------------- Barre latérale (desktop) ------------------------- */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[252px] flex-col border-r border-slate-200/70 bg-white px-5 py-6 lg:flex">
        <NavLink to="/" className="inline-flex w-fit rounded-2xl" aria-label="Accueil École Directe Pro">
          <Logo />
        </NavLink>

        <div className="mt-7 rounded-[22px] border border-slate-200/70 bg-slate-50/70 px-3.5 py-3">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
            <School className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="truncate">{account.schoolName || "Établissement"}</span>
          </p>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <p className="truncate text-[13px] font-bold text-slate-800">{account.className || "Espace élève"}</p>
          </div>
        </div>

        <p className="mb-2 mt-7 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Mon espace</p>
        <nav className="flex-1 space-y-1" aria-label="Navigation principale">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "group relative flex items-center gap-3 rounded-2xl px-3.5 py-3 text-[13.5px] font-semibold transition-all duration-200",
                    isActive
                      ? "bg-brand-50 text-brand-700"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-900",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={cn(
                        "h-[19px] w-[19px] shrink-0 transition-colors",
                        isActive ? "text-brand-600" : "text-slate-400 group-hover:text-slate-600",
                      )}
                      strokeWidth={isActive ? 2.2 : 1.9}
                    />
                    <span className="truncate">{item.label}</span>
                    {item.badge === "unread" && unreadCount > 0 ? (
                      <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[10px] font-bold text-white">
                        {unreadCount}
                      </span>
                    ) : null}
                    {isActive ? (
                      <span
                        className={cn(
                          "absolute -left-5 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-brand-600",
                          item.badge === "unread" && unreadCount > 0 && "hidden",
                        )}
                        aria-hidden="true"
                      />
                    ) : null}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="mt-4 rounded-[24px] border border-slate-200/80 bg-slate-50/60 p-2.5">
          <div className="flex items-center gap-2.5">
            <Avatar
              firstName={account.firstName}
              lastName={account.lastName}
              src={account.photo}
              size="sm"
              className="h-10 w-10"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-bold text-slate-900">{fullName}</p>
              <p className="truncate text-[11px] text-slate-500">{account.email || account.identifiant || "Compte élève"}</p>
            </div>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
              aria-label="Se déconnecter"
              title="Se déconnecter"
            >
              <LogOut className="h-[17px] w-[17px]" aria-hidden="true" />
            </button>
          </div>
          {session.accounts.length > 1 ? (
            <select
              value={account.id}
              onChange={(event) => switchAccount(Number(event.target.value))}
              className="mt-2.5 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600"
              aria-label="Changer de compte"
            >
              {session.accounts.map((item) => (
                <option key={`${item.type}-${item.id}-${item.familyId ?? ""}`} value={item.id}>
                  {getFullName(item.firstName, item.lastName)}
                  {item.className ? ` · ${item.className}` : ""}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </aside>

      {/* ----------------------------- Zone principale ---------------------------- */}
      <div className="flex min-h-dvh flex-col lg:pl-[252px]">
        <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/85 backdrop-blur-xl">
          <div className="mx-auto flex h-16 w-full max-w-[1400px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="hidden min-w-0 items-center gap-3 lg:flex">
              <h1 className="truncate font-display text-[22px] font-bold tracking-tight text-slate-900">{title}</h1>
            </div>

            <div className="flex items-center lg:hidden">
              <NavLink to="/" aria-label="Accueil École Directe Pro" className="inline-flex rounded-2xl">
                <Logo className="scale-[0.92] origin-left" />
              </NavLink>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="mr-1 hidden items-center gap-2 rounded-full border border-slate-200/80 bg-white px-3.5 py-2 text-[12.5px] font-semibold text-slate-600 xl:inline-flex">
                <CalendarDays className="h-4 w-4 text-brand-500" aria-hidden="true" />
                {todayLabel}
              </span>
              <NavLink
                to="/messagerie"
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:hidden"
                aria-label={unreadCount > 0 ? `Messagerie, ${unreadCount} message(s) non lu(s)` : "Messagerie"}
              >
                <Mail className="h-[19px] w-[19px]" aria-hidden="true" />
                {unreadCount > 0 ? (
                  <span className="absolute right-1 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[9px] font-bold text-white ring-2 ring-white">
                    {unreadCount}
                  </span>
                ) : null}
              </NavLink>
              <button
                type="button"
                onClick={handleRefresh}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-slate-200/80 bg-white px-0 text-[13px] font-semibold text-slate-600 transition-all hover:border-brand-200 hover:bg-brand-50/60 hover:text-brand-700 sm:px-4"
                aria-label="Actualiser les données"
                title="Actualiser les données"
              >
                <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} aria-hidden="true" />
                <span className="hidden sm:inline">Actualiser</span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:px-8 lg:pb-12 lg:pt-7">
          <Outlet />
        </main>
      </div>

      {/* --------------------------- Navigation mobile --------------------------- */}
      <nav
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.7rem,env(safe-area-inset-bottom))] pt-2 lg:hidden"
        aria-label="Navigation mobile"
      >
        <div className="pointer-events-auto mx-auto flex max-w-md items-stretch justify-between gap-1 rounded-[26px] border border-slate-200/80 bg-white/95 px-1.5 py-1.5 shadow-panel backdrop-blur-xl">
          {MOBILE_ITEMS.map((item) => {
            const Icon = item.icon;
            if (item.more) {
              const active = moreOpen || isMoreActive;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setMoreOpen(true)}
                  className={cn(
                    "relative flex flex-1 flex-col items-center justify-center gap-1 rounded-[20px] px-1 py-2 text-[10px] font-semibold leading-none transition-colors",
                    active ? "bg-brand-50 text-brand-700" : "text-slate-400 hover:text-slate-600",
                  )}
                  aria-label="Plus : messagerie, contenu de séance et vie scolaire"
                  aria-expanded={moreOpen}
                >
                  <span className="relative">
                    <Icon className="h-[20px] w-[20px]" strokeWidth={active ? 2.2 : 1.9} aria-hidden="true" />
                    {unreadCount > 0 ? (
                      <span className="absolute -right-1.5 -top-1 h-2.5 w-2.5 rounded-full bg-brand-600 ring-2 ring-white" />
                    ) : null}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            }
            return (
              <NavLink
                key={item.key}
                to={item.to as string}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "relative flex flex-1 flex-col items-center justify-center gap-1 rounded-[20px] px-1 py-2 text-[10px] font-semibold leading-none transition-colors",
                    isActive ? "bg-brand-50 text-brand-700" : "text-slate-400 hover:text-slate-600",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className="h-[20px] w-[20px]" strokeWidth={isActive ? 2.2 : 1.9} aria-hidden="true" />
                    {item.lines ? (
                      <span className="text-center text-[9px] leading-[1.15]">
                        {item.lines[0]}
                        <br />
                        {item.lines[1]}
                      </span>
                    ) : (
                      <span>{item.label}</span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* ------------------------------ Tiroir « Plus » -------------------------- */}
      <Modal
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        panelClassName="sm:max-w-md"
        labelledBy="more-sheet-title"
        closeLabel="Fermer le menu"
      >
        <div className="px-5 pb-7 pt-3 sm:px-7 sm:pb-8 sm:pt-7">
          <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" aria-hidden="true" />
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Plus</p>
          <h2 id="more-sheet-title" className="mt-1 text-[26px] font-bold leading-tight text-slate-900">
            Mon espace
          </h2>

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                navigate("/messagerie");
              }}
              className="flex w-full items-center gap-3.5 rounded-[22px] border border-slate-200/80 bg-white p-3.5 text-left transition-all hover:border-brand-200 hover:bg-brand-50/40 active:scale-[0.99]"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-slate-900">Messagerie</span>
                <span className="mt-0.5 block text-xs text-slate-500">Lire les messages reçus et envoyés</span>
              </span>
              {unreadCount > 0 ? (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              ) : null}
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                navigate("/seances");
              }}
              className="flex w-full items-center gap-3.5 rounded-[22px] border border-slate-200/80 bg-white p-3.5 text-left transition-all hover:border-brand-200 hover:bg-brand-50/40 active:scale-[0.99]"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
                <BookOpenText className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-slate-900">Contenu de séance</span>
                <span className="mt-0.5 block text-xs text-slate-500">Ce qui a été fait en cours, par jour et par matière</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                navigate("/vie-scolaire");
              }}
              className="flex w-full items-center gap-3.5 rounded-[22px] border border-slate-200/80 bg-white p-3.5 text-left transition-all hover:border-brand-200 hover:bg-brand-50/40 active:scale-[0.99]"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-slate-900">Vie scolaire</span>
                <span className="mt-0.5 block text-xs text-slate-500">Absences, retards et sanctions</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-5 rounded-[24px] border border-slate-200/80 bg-slate-50/70 p-4">
            <div className="flex items-center gap-3">
              <Avatar firstName={account.firstName} lastName={account.lastName} src={account.photo} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900">{fullName}</p>
                <p className="truncate text-xs text-slate-500">
                  {account.className ? `${account.className} · ` : ""}
                  {account.schoolName}
                </p>
              </div>
            </div>

            {session.accounts.length > 1 ? (
              <div className="mt-3.5">
                <label htmlFor="mobile-account-switch" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-400">
                  Changer de compte
                </label>
                <select
                  id="mobile-account-switch"
                  value={account.id}
                  onChange={(event) => {
                    switchAccount(Number(event.target.value));
                    setMoreOpen(false);
                  }}
                  className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700"
                >
                  {session.accounts.map((item) => (
                    <option key={`${item.type}-${item.id}-${item.familyId ?? ""}`} value={item.id}>
                      {getFullName(item.firstName, item.lastName)}
                      {item.className ? ` · ${item.className}` : ""}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <button
              type="button"
              onClick={handleLogout}
              className="mt-3.5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-rose-100 bg-white text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Se déconnecter
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
