import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowLeftRight,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  ReceiptText,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { cn } from "../../utils/cn.js";
import Barcode from "../common/Barcode.jsx";
import Logo from "../common/Logo.jsx";
import Avatar from "../ui/Avatar.jsx";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/groups", label: "Groups", icon: Users },
  { to: "/expenses", label: "Expenses", icon: ReceiptText },
  { to: "/settlements", label: "Settlements", icon: ArrowLeftRight },
  { to: "/activity", label: "Activity", icon: Activity },
  { to: "/profile", label: "Profile", icon: UserRound },
];

export function SidebarContent({ onNavigate, onClose, closeButtonRef }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setLogoutError("");

    try {
      await logout();
      onNavigate?.();
      navigate("/login", { replace: true });
    } catch (error) {
      setLogoutError(error?.message || "Unable to log out. Please try again.");
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-paper">
      <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-5">
        <Link
          to="/dashboard"
          onClick={onNavigate}
          aria-label="SplitStack dashboard"
          className="focus-ring inline-flex rounded-[2px]"
        >
          <Logo />
        </Link>
        {onClose ? (
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="focus-ring inline-flex size-9 shrink-0 items-center justify-center rounded-[2px] border border-line bg-card text-ink transition-colors hover:bg-hover"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <nav aria-label="Application navigation" className="flex-1 px-3 py-4">
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      "focus-ring flex items-center gap-3 rounded-[2px] border-l-2 px-3 py-2.5 text-sm font-semibold transition-colors",
                      isActive
                        ? "border-coral bg-coral/10 text-coral"
                        : "border-transparent text-muted hover:bg-hover hover:text-ink",
                    )
                  }
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>

        <div className="mt-6 border-t border-dashed border-line px-2 pt-5">
          <div className="rounded-[2px] border border-dashed border-line bg-card p-3">
            <Barcode className="scale-75 origin-top-left" />
            <p className="mt-2 text-[10px] font-bold uppercase leading-[1.5] tracking-[0.12em] text-muted">
              Track together.
              <br />
              Split fair.
            </p>
          </div>
        </div>
      </nav>

      <div className="border-t border-line px-4 py-4">
        <div className="flex items-center gap-3">
          <Avatar name={user?.name} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-ink">
              {user?.name || "Signed-in user"}
            </p>
            <p className="truncate text-[11px] text-muted">
              {user?.email || "No email available"}
            </p>
          </div>
        </div>

        {logoutError ? (
          <p role="alert" className="mt-3 text-xs leading-5 text-negative">
            {logoutError}
          </p>
        ) : null}

        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="focus-ring mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-[2px] border border-line bg-card px-3 text-xs font-semibold text-ink transition-colors hover:border-[#c5baa7] hover:bg-hover disabled:pointer-events-none disabled:opacity-45"
        >
          {isLoggingOut ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogOut className="size-4" aria-hidden="true" />
          )}
          <span>{isLoggingOut ? "Logging out…" : "Log out"}</span>
        </button>
      </div>
    </div>
  );
}

function AppSidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-line bg-paper lg:block xl:w-72">
      <SidebarContent />
    </aside>
  );
}

export default AppSidebar;
