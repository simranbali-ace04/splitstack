import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { Menu, Plus } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import Logo from "../common/Logo.jsx";
import Avatar from "../ui/Avatar.jsx";
import ButtonLink from "../ui/ButtonLink.jsx";
import AppSidebar, { SidebarContent } from "./AppSidebar.jsx";

function AppLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const closeButtonRef = useRef(null);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") setMobileNavOpen(false);
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileNavOpen]);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <a
        href="#app-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-[2px] focus:border focus:border-coral focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink"
      >
        Skip to main content
      </a>

      <AppSidebar />

      {mobileNavOpen ? (
        <div
          id="mobile-app-navigation"
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            aria-hidden="true"
            onClick={() => setMobileNavOpen(false)}
            className="absolute inset-0 bg-ink/35"
          />
          <div className="absolute inset-y-0 left-0 w-[min(19rem,85vw)] border-r border-line bg-paper shadow-paper-modal">
            <SidebarContent
              onNavigate={() => setMobileNavOpen(false)}
              onClose={() => setMobileNavOpen(false)}
              closeButtonRef={closeButtonRef}
            />
          </div>
        </div>
      ) : null}

      <div className="flex min-h-screen flex-col lg:pl-64 xl:pl-72">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-paper px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-app-navigation"
              className="focus-ring inline-flex size-9 items-center justify-center rounded-[2px] border border-line bg-card text-ink transition-colors hover:bg-hover"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <Link
              to="/dashboard"
              aria-label="SplitStack dashboard"
              className="focus-ring inline-flex rounded-[2px]"
            >
              <Logo compact />
            </Link>
          </div>

          <div className="hidden items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted lg:flex">
            <span className="h-1 w-5 bg-coral" aria-hidden="true" />
            SplitStack ledger
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <ButtonLink
              to="/groups?new=1"
              size="sm"
              leftIcon={<Plus className="size-3.5" aria-hidden="true" />}
              className="hidden sm:inline-flex"
            >
              New group
            </ButtonLink>
            <span className="hidden sm:inline-flex">
              <Avatar name={user?.name} size="sm" />
            </span>
            <span className="inline-flex sm:hidden">
              <Avatar name={user?.name} size="xs" />
            </span>
          </div>
        </header>

        <main
          id="app-main-content"
          className="flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-8"
        >
          <div className="mx-auto w-full max-w-6xl">
            <Outlet />
          </div>
        </main>

        <footer className="border-t border-line px-4 py-4 text-center text-[10px] uppercase tracking-[0.16em] text-muted sm:px-6 lg:px-8">
          SplitStack · Shared expenses, settled simply
        </footer>
      </div>
    </div>
  );
}

export default AppLayout;
