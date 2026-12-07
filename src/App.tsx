import { useProductContext } from "@class-kit/react";
import { Loader2 } from "lucide-react";
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";

import {
  authPath,
  isAuthPath,
  isHealthDeclarationPath,
  isLessonsPath,
  isManagerPath,
  isPricingPath,
  isProfilePath,
  isTermsPath,
  profilePath,
} from "@/content/site-content";
import { BrowserStorageNotice } from "@/components/site/browser-storage-notice";
import { InstallAppPrompt } from "@/components/site/install-app-prompt";
import { SiteHeader } from "@/components/site/site-header";
import { FrontendPreviewNotice } from "@/components/site/frontend-preview-notice";
import { useLowEntriesNotice } from "@/features/account/low-entries-notice";
import { PendingSignupTermsAcceptance } from "@/features/documents/pending-signup-terms-acceptance";
import { productDocumentTypes } from "@/features/documents/product-document-types";
import type { ManagerAccessSnapshot } from "@/features/manager/manager-page";
import {
  getManagerExitPathname,
  getManagerRoute,
  getManagerTabPathname,
  type ManagerTab,
} from "@/features/manager/manager-routes";
import { useTheme } from "@/hooks/use-theme";
import { captureActiveElement, restoreFocus } from "@/lib/focus";
import { isFrontendPreview } from "@/lib/frontend-preview";

const MANAGER_ACCESS_CACHE_KEY = "noya.manager.lastAccess";
const MANAGER_ACCESS_CACHE_TTL_MS = 5 * 60 * 1000;

const AuthPage = lazy(() =>
  import("@/features/account/auth-page").then((module) => ({
    default: module.AuthPage,
  })),
);
const ProfilePage = lazy(() =>
  import("@/features/account/profile-page").then((module) => ({
    default: module.ProfilePage,
  })),
);
const LandingPage = lazy(() =>
  import("@/features/landing/landing-page").then((module) => ({
    default: module.LandingPage,
  })),
);
const MobileMenu = lazy(() =>
  import("@/features/landing/mobile-menu").then((module) => ({
    default: module.MobileMenu,
  })),
);
const LessonsPage = lazy(() =>
  import("@/features/lessons/lessons-page").then((module) => ({
    default: module.LessonsPage,
  })),
);
const PricingPage = lazy(() =>
  import("@/features/pricing/pricing-page").then((module) => ({
    default: module.PricingPage,
  })),
);
const ManagerPage = lazy(() =>
  import("@/features/manager/manager-page").then((module) => ({
    default: module.ManagerPage,
  })),
);
const ProductDocumentPage = lazy(() =>
  import("@/features/documents/product-document-page").then((module) => ({
    default: module.ProductDocumentPage,
  })),
);

type StoredManagerAccess = ManagerAccessSnapshot & {
  userId: string;
  checkedAt: number;
};

function RouteFallback() {
  const { t } = useTranslation();

  return (
    <div
      className="grid min-h-[45vh] place-items-center bg-background px-5 py-10 text-foreground"
      aria-busy="true"
    >
      <div className="flex items-center gap-3 rounded-2xl border border-blush/24 bg-card/72 px-5 py-4 text-sm text-foreground/68 shadow-soft">
        <Loader2
          className="size-4 shrink-0 animate-spin text-blush-strong"
          aria-hidden="true"
        />
        {t("app.loading")}
      </div>
    </div>
  );
}

function getCurrentRoute() {
  return {
    pathname: window.location.pathname,
    search: window.location.search,
  };
}

function readStoredManagerAccess(userId: string | null) {
  if (!userId) return null;

  try {
    const rawValue = window.localStorage.getItem(MANAGER_ACCESS_CACHE_KEY);
    if (!rawValue) return null;

    const parsed = JSON.parse(rawValue) as Partial<StoredManagerAccess>;
    const expired =
      typeof parsed.checkedAt !== "number" ||
      Date.now() - parsed.checkedAt > MANAGER_ACCESS_CACHE_TTL_MS;

    if (parsed.userId !== userId || expired) {
      window.localStorage.removeItem(MANAGER_ACCESS_CACHE_KEY);
      return null;
    }

    if (!parsed.dashboard || !Array.isArray(parsed.permissions)) return null;

    return {
      dashboard: {
        can_manage_classes: Boolean(parsed.dashboard.can_manage_classes),
        can_manage_roles: Boolean(parsed.dashboard.can_manage_roles),
        can_manage_users: Boolean(parsed.dashboard.can_manage_users),
      },
      permissions: parsed.permissions.filter(
        (permission): permission is string => typeof permission === "string",
      ),
    };
  } catch {
    window.localStorage.removeItem(MANAGER_ACCESS_CACHE_KEY);
    return null;
  }
}

function writeStoredManagerAccess(
  userId: string,
  snapshot: ManagerAccessSnapshot,
) {
  window.localStorage.setItem(
    MANAGER_ACCESS_CACHE_KEY,
    JSON.stringify({
      ...snapshot,
      userId,
      checkedAt: Date.now(),
    } satisfies StoredManagerAccess),
  );
}

export default function App() {
  const { capabilities, loading, session, signOut } = useProductContext();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const [route, setRoute] = useState(getCurrentRoute);
  const { notice: lowEntriesNotice, readProfile } = useLowEntriesNotice(
    !isAuthPath(route.pathname) && !isProfilePath(route.pathname),
  );
  const [managerAccessSnapshot, setManagerAccessSnapshot] =
    useState<ManagerAccessSnapshot | null>(null);
  const menuFocusReturnRef = useRef<HTMLElement | null>(null);
  const imageFocusReturnRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    function handleNavigation() {
      setRoute(getCurrentRoute());
    }

    window.addEventListener("popstate", handleNavigation);
    return () => window.removeEventListener("popstate", handleNavigation);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen || activeImage ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen, activeImage]);

  useEffect(() => {
    if (!menuOpen && !activeImage) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;

      if (activeImage) {
        closeImage();
        return;
      }

      closeMenu();
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [activeImage, menuOpen]);

  const canEnterManager = capabilities.dashboard.can_enter;
  const managerUserId = session?.user.id ?? null;
  const managerRoute = getManagerRoute(route.pathname);

  useEffect(() => {
    if (managerRoute.kind !== "manager-root") return;

    const timeoutId = window.setTimeout(() => {
      window.history.replaceState(
        {},
        "",
        getManagerTabPathname(route.pathname, "classes"),
      );
      setRoute(getCurrentRoute());
      setMenuOpen(false);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [managerRoute.kind, route.pathname]);

  useEffect(() => {
    let timeoutId: number | null = null;

    function setCachedSnapshot(snapshot: ManagerAccessSnapshot | null) {
      timeoutId = window.setTimeout(() => {
        setManagerAccessSnapshot(snapshot);
      }, 0);
    }

    if (!isManagerPath(route.pathname) || !managerUserId) {
      setCachedSnapshot(null);
    } else {
      setCachedSnapshot(readStoredManagerAccess(managerUserId));
    }

    return () => {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };
  }, [managerUserId, route.pathname]);

  useEffect(() => {
    if (!isManagerPath(route.pathname) || loading || !managerUserId) return;
    let timeoutId: number | null = null;

    function setCachedSnapshot(snapshot: ManagerAccessSnapshot | null) {
      timeoutId = window.setTimeout(() => {
        setManagerAccessSnapshot(snapshot);
      }, 0);
    }

    if (canEnterManager) {
      const snapshot = {
        dashboard: {
          can_manage_classes: Boolean(
            capabilities.dashboard.can_manage_classes,
          ),
          can_manage_roles: Boolean(capabilities.dashboard.can_manage_roles),
          can_manage_users: Boolean(capabilities.dashboard.can_manage_users),
        },
        permissions: capabilities.permissions,
      };
      writeStoredManagerAccess(managerUserId, snapshot);
      setCachedSnapshot(snapshot);
    } else {
      window.localStorage.removeItem(MANAGER_ACCESS_CACHE_KEY);
      setCachedSnapshot(null);
    }

    return () => {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };
  }, [
    canEnterManager,
    capabilities.dashboard.can_manage_classes,
    capabilities.dashboard.can_manage_roles,
    capabilities.dashboard.can_manage_users,
    capabilities.permissions,
    loading,
    managerUserId,
    route.pathname,
  ]);

  useEffect(() => {
    if (
      !isManagerPath(route.pathname) ||
      loading ||
      canEnterManager ||
      managerAccessSnapshot
    ) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      window.history.replaceState(
        {},
        "",
        getManagerExitPathname(route.pathname),
      );
      setRoute(getCurrentRoute());
      setMenuOpen(false);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [canEnterManager, loading, managerAccessSnapshot, route.pathname]);

  function navigateTo(path: string, options: { replace?: boolean } = {}) {
    const nextUrl = new URL(
      path,
      new URL(import.meta.env.BASE_URL, window.location.origin),
    );
    window.history[options.replace ? "replaceState" : "pushState"](
      {},
      "",
      `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`,
    );
    setRoute(getCurrentRoute());
    closeMenu({ restore: false });

    window.setTimeout(() => {
      if (nextUrl.hash) {
        const target = document.getElementById(
          decodeURIComponent(nextUrl.hash.slice(1)),
        );
        target?.scrollIntoView({ block: "start" });
        return;
      }

      window.scrollTo({ top: 0 });
    }, 0);
  }

  function replaceTo(path: string) {
    navigateTo(path, { replace: true });
  }

  function navigateToManagerTab(tab: ManagerTab) {
    navigateTo(getManagerTabPathname(route.pathname, tab));
  }

  function replaceManagerTab(tab: ManagerTab) {
    replaceTo(getManagerTabPathname(route.pathname, tab));
  }

  function openManager() {
    navigateTo(getManagerTabPathname(route.pathname, "classes"));
  }

  function openAccount() {
    navigateTo(session ? profilePath : authPath);
  }

  async function signOutFromMenu() {
    closeMenu({ restore: false });
    await signOut();
    navigateTo(authPath);
  }

  function openMenu() {
    menuFocusReturnRef.current = captureActiveElement();
    setMenuOpen(true);
  }

  function closeMenu(options: { restore?: boolean } = {}) {
    setMenuOpen(false);
    if (options.restore !== false) {
      restoreFocus(menuFocusReturnRef.current);
    }
  }

  function selectImage(image: string) {
    imageFocusReturnRef.current = captureActiveElement();
    setActiveImage(image);
  }

  function closeImage() {
    setActiveImage(null);
    restoreFocus(imageFocusReturnRef.current);
  }

  const authMode =
    new URLSearchParams(route.search).get("mode") === "signup"
      ? "signup"
      : "signin";

  function renderWithMenu(page: ReactNode, showHeader: boolean) {
    return (
      <>
        {isFrontendPreview && <FrontendPreviewNotice />}
        {showHeader && (
          <div className="bg-background text-foreground">
            <SiteHeader
              theme={theme}
              menuOpen={menuOpen}
              compact={isManagerPath(route.pathname)}
              onToggleTheme={toggleTheme}
              onOpenAccount={openAccount}
              onOpenMenu={openMenu}
              onNavigate={navigateTo}
            />
          </div>
        )}
        <Suspense fallback={<RouteFallback />}>{page}</Suspense>
        {menuOpen && (
          <Suspense fallback={null}>
            <MobileMenu
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenAccount={openAccount}
              onOpenManager={openManager}
              canEnterManager={canEnterManager}
              isSignedIn={Boolean(session)}
              onSignOut={signOutFromMenu}
              onClose={closeMenu}
              onNavigate={navigateTo}
            />
          </Suspense>
        )}
      </>
    );
  }

  function renderPage(page: ReactNode, showHeader: boolean) {
    return (
      <>
        {renderWithMenu(page, showHeader)}
        {lowEntriesNotice}
        <PendingSignupTermsAcceptance />
        <InstallAppPrompt />
        <BrowserStorageNotice />
      </>
    );
  }

  if (isAuthPath(route.pathname)) {
    return renderPage(
      <AuthPage requestedMode={authMode} onNavigate={navigateTo} />,
      true,
    );
  }

  if (isProfilePath(route.pathname)) {
    return renderPage(
      <ProfilePage onNavigate={navigateTo} readProfile={readProfile} />,
      true,
    );
  }

  if (isManagerPath(route.pathname)) {
    if (loading) {
      if (managerAccessSnapshot) {
        return renderPage(
          <ManagerPage
            accessSnapshot={managerAccessSnapshot}
            pathname={route.pathname}
            onNavigate={navigateTo}
            onSelectTab={navigateToManagerTab}
            onReplaceTab={replaceManagerTab}
          />,
          true,
        );
      }

      return renderPage(
        <ManagerPage
          loading
          pathname={route.pathname}
          onNavigate={navigateTo}
          onSelectTab={navigateToManagerTab}
          onReplaceTab={replaceManagerTab}
        />,
        true,
      );
    }

    if (canEnterManager) {
      return renderPage(
        <ManagerPage
          pathname={route.pathname}
          onNavigate={navigateTo}
          onSelectTab={navigateToManagerTab}
          onReplaceTab={replaceManagerTab}
        />,
        true,
      );
    }
  }

  if (isLessonsPath(route.pathname)) {
    return renderPage(
      <LessonsPage search={route.search} onNavigate={navigateTo} readProfile={readProfile} />,
      true,
    );
  }

  if (isPricingPath(route.pathname)) {
    return renderPage(<PricingPage onNavigate={navigateTo} />, true);
  }

  if (isTermsPath(route.pathname)) {
    return renderPage(
      <ProductDocumentPage
        documentType={productDocumentTypes.terms}
        titleKey="documents.terms.title"
        emptyKey="documents.terms.empty"
        onNavigate={navigateTo}
      />,
      true,
    );
  }

  if (isHealthDeclarationPath(route.pathname)) {
    return renderPage(
      <ProductDocumentPage
        documentType={productDocumentTypes.healthDeclaration}
        titleKey="documents.healthDeclaration.title"
        emptyKey="documents.healthDeclaration.empty"
        onNavigate={navigateTo}
      />,
      true,
    );
  }

  return renderPage(
    <LandingPage
      theme={theme}
      menuOpen={menuOpen}
      aboutExpanded={aboutExpanded}
      activeImage={activeImage}
      onToggleTheme={toggleTheme}
      onOpenAccount={openAccount}
      onOpenMenu={openMenu}
      onToggleAbout={() => setAboutExpanded((current) => !current)}
      onSelectImage={selectImage}
      onCloseImage={closeImage}
      onNavigate={navigateTo}
    />,
    false,
  );
}
