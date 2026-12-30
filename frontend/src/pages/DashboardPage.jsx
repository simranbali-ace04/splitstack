import { useMemo } from "react";
import {
  ArrowLeftRight,
  CloudOff,
  Info,
  ReceiptText,
  RefreshCw,
  Users,
  Wallet,
} from "lucide-react";
import RecentGroupsPanel from "../components/dashboard/RecentGroupsPanel.jsx";
import DashboardSkeleton from "../components/dashboard/DashboardSkeleton.jsx";
import StatCard from "../components/dashboard/StatCard.jsx";
import Alert from "../components/ui/Alert.jsx";
import Button from "../components/ui/Button.jsx";
import ReceiptPanel from "../components/ui/ReceiptPanel.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useDashboardData } from "../hooks/useDashboardData.js";
import { buildDashboardMetrics } from "../utils/dashboardMetrics.js";
import { formatINR } from "../utils/formatCurrency.js";

function getFirstName(name) {
  if (typeof name !== "string") return "there";
  const trimmed = name.trim();
  if (!trimmed) return "there";
  return trimmed.split(/\s+/)[0];
}

function DashboardPage() {
  const { user } = useAuth();
  const { status, groups, summaries, errors, fatalError, retry } =
    useDashboardData();

  const metrics = useMemo(
    () =>
      buildDashboardMetrics({
        groups,
        summaries,
        userId: user?._id,
      }),
    [groups, summaries, user?._id],
  );

  const firstName = getFirstName(user?.name);
  const affectedGroupCount = new Set(errors.map((error) => error.groupId)).size;

  let balanceTone = "default";
  let balanceCaption = "All settled up";
  if (metrics.isBalancePartial && metrics.balanceGroupsLoaded === 0) {
    balanceCaption = "Balance unavailable";
  } else if (metrics.netBalance > 0) {
    balanceTone = "positive";
    balanceCaption = "You are owed";
  } else if (metrics.netBalance < 0) {
    balanceTone = "negative";
    balanceCaption = "You owe";
  }

  const balanceValue =
    metrics.isBalancePartial && metrics.balanceGroupsLoaded === 0
      ? "—"
      : formatINR(metrics.netBalance, { signed: true });

  const expensesValue =
    metrics.isBalancePartial && metrics.balanceGroupsLoaded === 0
      ? "—"
      : metrics.totalExpenses;

  const settlementsValue =
    metrics.isSettlementPartial && metrics.settlementGroupsLoaded === 0
      ? "—"
      : metrics.settlementCount;

  return (
    <div className="space-y-6 sm:space-y-7">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="financial text-[10px] font-semibold uppercase tracking-[0.18em] text-coral">
            Dashboard
          </p>
          <h1 className="mt-1 text-3xl font-extrabold leading-tight tracking-[-0.04em] text-ink sm:text-4xl">
            Hey, {firstName}!
          </h1>
          <p className="mt-1.5 text-sm leading-6 text-muted">
            Here&apos;s what&apos;s happening with your groups.
          </p>
        </div>
        <p className="hidden max-w-xs text-right text-xs leading-5 text-muted sm:block">
          Balances are calculated by SplitStack from your groups&apos; recorded
          expenses.
        </p>
      </header>

      {status === "loading" ? <DashboardSkeleton /> : null}

      {status === "error" ? (
        <ReceiptPanel torn="bottom" className="p-6 pb-8 sm:p-8 sm:pb-10">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <span
              className="inline-flex size-12 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-coral"
              aria-hidden="true"
            >
              <CloudOff className="size-5" strokeWidth={1.75} />
            </span>
            <div className="flex-1">
              <h2 className="text-lg font-extrabold tracking-tight text-ink">
                We couldn&apos;t load your dashboard.
              </h2>
              <p className="mt-1 max-w-xl text-sm leading-6 text-muted">
                {fatalError ||
                  "The server may be unavailable. Nothing has been changed — try again once the connection is back."}
              </p>
            </div>
            <Button
              type="button"
              onClick={retry}
              leftIcon={<RefreshCw className="size-4" aria-hidden="true" />}
              className="shrink-0"
            >
              Try again
            </Button>
          </div>
        </ReceiptPanel>
      ) : null}

      {status === "ready" ? (
        <>
          {errors.length > 0 ? (
            <Alert variant="error">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="max-w-2xl">
                  {affectedGroupCount} of {groups.length}{" "}
                  {groups.length === 1 ? "group" : "groups"} had incomplete
                  data. Totals marked partial use only the data that loaded.
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={retry}
                  leftIcon={
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                  }
                >
                  Retry
                </Button>
              </div>
            </Alert>
          ) : null}

          <section
            aria-label="Dashboard summary"
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
          >
            <StatCard
              icon={Wallet}
              label="Your balance"
              value={balanceValue}
              caption={balanceCaption}
              tone={balanceTone}
              badge={metrics.isBalancePartial ? "Partial" : undefined}
              badgeVariant="coral"
            />

            <StatCard
              icon={Users}
              label="Total groups"
              value={metrics.totalGroups}
              caption={
                metrics.totalGroups === 0
                  ? "No groups yet"
                  : metrics.totalGroups === 1
                    ? "Active group"
                    : "Active groups"
              }
            />

            <StatCard
              icon={ReceiptText}
              label="Total expenses"
              value={expensesValue}
              caption={
                metrics.isBalancePartial
                  ? "Partial — across loaded groups"
                  : "Across all groups"
              }
              badge={metrics.isBalancePartial ? "Partial" : undefined}
              badgeVariant="coral"
            />

            <StatCard
              icon={ArrowLeftRight}
              label="Suggested settlements"
              value={settlementsValue}
              caption={
                metrics.isSettlementPartial
                  ? "Partial — suggestions only"
                  : "Suggestions only"
              }
              badge={metrics.isSettlementPartial ? "Partial" : undefined}
              badgeVariant="coral"
            />
          </section>

          <div className="flex items-start gap-2.5 rounded-[2px] border border-dashed border-line bg-card px-3.5 py-3 text-xs leading-5 text-muted">
            <Info
              className="mt-0.5 size-3.5 shrink-0 text-coral"
              aria-hidden="true"
            />
            <p>
              Suggested settlements show who could pay whom based on group
              balances. SplitStack does not move money or record payments.
            </p>
          </div>

          <RecentGroupsPanel recentGroups={metrics.recentGroups} />

          {metrics.totalGroups > 0 && errors.length === 0 ? (
            <p className="text-center text-[10px] uppercase tracking-[0.16em] text-muted">
              Showing up to 4 most recently updated groups ·{" "}
              {metrics.totalGroups} total
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

export default DashboardPage;
