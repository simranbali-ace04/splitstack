import { useState } from "react";
import { LogOut } from "lucide-react";
import Logo from "../components/common/Logo.jsx";
import SSStamp from "../components/common/Stamp.jsx";
import Avatar from "../components/ui/Avatar.jsx";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import Divider from "../components/ui/Divider.jsx";
import ReceiptPanel from "../components/ui/ReceiptPanel.jsx";
import { useAuth } from "../context/AuthContext.jsx";

function DashboardPlaceholderPage() {
  const { user, logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setLogoutError("");

    try {
      await logout();
    } catch (error) {
      setLogoutError(
        error?.message || "Unable to log out. Please try again.",
      );
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="relative min-h-screen bg-paper text-ink">
      <div
        className="paper-dots pointer-events-none absolute right-0 top-0 h-32 w-32 opacity-60"
        aria-hidden="true"
      />

      <div className="relative mx-auto flex min-h-screen w-full max-w-4xl flex-col px-4 py-6 sm:px-6">
        <header className="flex items-center justify-between gap-4">
          <Logo />
          <Badge variant="coral">Authenticated</Badge>
        </header>

        <main className="flex flex-1 items-center justify-center py-10">
          <ReceiptPanel torn="both" className="w-full max-w-lg p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Badge variant="neutral">Phase 2 placeholder</Badge>
                <h1 className="mt-3 text-3xl font-extrabold leading-[1.05] tracking-[-0.04em] text-ink">
                  You are logged in.
                </h1>
                <p className="mt-2 text-sm leading-6 text-muted">
                  The full dashboard arrives in a later phase. For now this
                  protected page verifies your session and logout flow.
                </p>
              </div>
              <SSStamp size="sm" className="mt-1 hidden sm:inline-grid" />
            </div>

            <Divider variant="dashed" className="my-6" />

            <div className="flex items-center gap-3">
              <Avatar name={user?.name} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">
                  {user?.name || "Signed-in user"}
                </p>
                <p className="truncate text-xs text-muted">
                  {user?.email || "No email available"}
                </p>
              </div>
            </div>

            {logoutError ? (
              <p
                role="alert"
                className="mt-5 rounded-[2px] border border-negative/35 bg-negative/10 px-3 py-2.5 text-sm text-negative"
              >
                {logoutError}
              </p>
            ) : null}

            <div className="mt-6">
              <Button
                variant="secondary"
                onClick={handleLogout}
                loading={isLoggingOut}
                loadingLabel="Logging out…"
                leftIcon={<LogOut className="size-4" aria-hidden="true" />}
              >
                Log out
              </Button>
            </div>
          </ReceiptPanel>
        </main>

        <footer className="text-center text-[10px] uppercase tracking-[0.16em] text-muted">
          SplitStack · Phase 2 authentication shell
        </footer>
      </div>
    </div>
  );
}

export default DashboardPlaceholderPage;
