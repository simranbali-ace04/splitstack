import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CloudOff,
  RefreshCw,
  Scale,
  Settings,
  Users,
} from "lucide-react";
import ExpenseDetailsModal from "../components/groups/ExpenseDetailsModal.jsx";
import ExpenseFormModal from "../components/groups/ExpenseFormModal.jsx";
import ExpensesPanel from "../components/groups/ExpensesPanel.jsx";
import GroupDetailsSkeleton from "../components/groups/GroupDetailsSkeleton.jsx";
import ManageGroupModal from "../components/groups/ManageGroupModal.jsx";
import Alert from "../components/ui/Alert.jsx";
import Avatar from "../components/ui/Avatar.jsx";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import Divider from "../components/ui/Divider.jsx";
import ReceiptPanel from "../components/ui/ReceiptPanel.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useGroupDetails } from "../hooks/useGroupDetails.js";
import { cn } from "../utils/cn.js";
import { canModifyExpense } from "../utils/expenseUtils.js";
import { formatINR } from "../utils/formatCurrency.js";
import {
  buildUserDirectory,
  getEntityId,
  getGroupMembers,
  getUserDisplayName,
  getUserMeta,
  resolveDirectoryUser,
} from "../utils/groupUtils.js";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function formatDate(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return dateFormatter.format(date);
}

function SectionError({ message, onRetry }) {
  return (
    <Alert variant="error">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span>{message || "Unable to load this section."}</span>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onRetry}
          leftIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
        >
          Try again
        </Button>
      </div>
    </Alert>
  );
}

function MembersPanel({ members, currentUserId }) {
  return (
    <ReceiptPanel torn="bottom" className="p-5 sm:p-6 sm:pb-8">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="financial text-[10px] font-semibold uppercase tracking-[0.16em] text-coral">
            People
          </p>
          <h2 className="mt-0.5 text-lg font-extrabold tracking-tight text-ink">
            Members
          </h2>
        </div>
        <Badge variant="neutral">
          {members.length} {members.length === 1 ? "member" : "members"}
        </Badge>
      </div>

      <Divider variant="dashed" className="my-4" />

      {members.length === 0 ? (
        <p className="py-4 text-sm leading-6 text-muted">
          No member records were returned for this group.
        </p>
      ) : (
        <ul>
          {members.map((member) => {
            const isCurrentUser =
              Boolean(currentUserId) &&
              member._id === String(currentUserId);

            return (
              <li
                key={member.key}
                className="flex items-center gap-3 border-b border-dashed border-line py-3 first:pt-0 last:border-b-0 last:pb-0"
              >
                <Avatar name={getUserDisplayName(member)} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-bold text-ink">
                      {getUserDisplayName(member)}
                    </p>
                    {isCurrentUser ? (
                      <Badge variant="coral" size="sm">
                        You
                      </Badge>
                    ) : null}
                  </div>
                  <p
                    title={getUserMeta(member)}
                    className="financial mt-0.5 truncate text-[10px] text-muted"
                  >
                    {getUserMeta(member)}
                  </p>
                </div>
                <Badge
                  variant={member.role === "admin" ? "coral" : "neutral"}
                  size="sm"
                >
                  {member.role === "admin" ? "Admin" : "Member"}
                </Badge>
              </li>
            );
          })}
        </ul>
      )}
    </ReceiptPanel>
  );
}

function BalancesPanel({
  balances,
  balanceEntries,
  error,
  onRetry,
  currentUserId,
}) {
  return (
    <ReceiptPanel torn="bottom" className="p-5 sm:p-6 sm:pb-8">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="financial text-[10px] font-semibold uppercase tracking-[0.16em] text-coral">
            Settle summary
          </p>
          <h2 className="mt-0.5 flex items-center gap-2 text-lg font-extrabold tracking-tight text-ink">
            <Scale className="size-4 text-muted" aria-hidden="true" />
            Balances
          </h2>
        </div>
        {balances && !error ? (
          <Badge variant="neutral">
            {balances.expenseCount ?? 0}{" "}
            {(balances.expenseCount ?? 0) === 1 ? "expense" : "expenses"}
          </Badge>
        ) : null}
      </div>

      <Divider variant="dashed" className="my-4" />

      {error ? (
        <SectionError message={error} onRetry={onRetry} />
      ) : balanceEntries.length === 0 ? (
        <p className="py-4 text-sm leading-6 text-muted">
          No balances are available for this group yet.
        </p>
      ) : (
        <ul>
          {balanceEntries.map((entry) => {
            const isCurrentUser =
              Boolean(currentUserId) &&
              entry.user._id === String(currentUserId);
            const isOwed = entry.netBalance > 0;
            const owes = entry.netBalance < 0;

            return (
              <li
                key={entry.key}
                className="border-b border-dashed border-line py-3.5 first:pt-0 last:border-b-0 last:pb-0"
              >
                <div className="flex items-start gap-3">
                  <Avatar name={getUserDisplayName(entry.user)} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-bold text-ink">
                        {getUserDisplayName(entry.user)}
                      </p>
                      {isCurrentUser ? (
                        <Badge variant="coral" size="sm">
                          You
                        </Badge>
                      ) : null}
                      {!entry.isCurrentMember ? (
                        <Badge variant="neutral" size="sm">
                          Former participant
                        </Badge>
                      ) : null}
                    </div>
                    <p
                      title={getUserMeta(entry.user)}
                      className="financial mt-0.5 truncate text-[10px] text-muted"
                    >
                      {getUserMeta(entry.user)}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <p
                      className={cn(
                        "financial text-sm font-bold tabular-nums",
                        isOwed
                          ? "text-positive"
                          : owes
                            ? "text-negative"
                            : "text-muted",
                      )}
                    >
                      {formatINR(entry.netBalance, { signed: true })}
                    </p>
                    <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                      {isOwed ? "Is owed" : owes ? "Owes" : "Settled"}
                    </p>
                  </div>
                </div>

                <dl className="mt-2.5 grid grid-cols-2 gap-3 border-t border-dotted border-line pt-2 text-[10px] text-muted sm:ml-12">
                  <div>
                    <dt className="font-bold uppercase tracking-[0.08em]">
                      Paid
                    </dt>
                    <dd className="financial mt-0.5 text-xs font-semibold text-ink">
                      {formatINR(entry.totalPaid)}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-bold uppercase tracking-[0.08em]">
                      Share
                    </dt>
                    <dd className="financial mt-0.5 text-xs font-semibold text-ink">
                      {formatINR(entry.totalOwed)}
                    </dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </ReceiptPanel>
  );
}

function GroupDetailsPage() {
  const { groupId } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const {
    status,
    group,
    expenses,
    balances,
    sectionErrors,
    fatalError,
    retry,
    applyGroupUpdate,
    applyExpenseCreated,
    applyExpenseUpdated,
    applyExpenseDeleted,
  } = useGroupDetails(groupId);
  const [isManageOpen, setIsManageOpen] = useState(false);
  const [expenseDialog, setExpenseDialog] = useState(null);
  const [expenseNotice, setExpenseNotice] = useState("");

  const members = useMemo(
    () => (group ? getGroupMembers(group, balances) : []),
    [group, balances],
  );

  const directory = useMemo(
    () => buildUserDirectory(group, balances),
    [group, balances],
  );

  const balanceEntries = useMemo(() => {
    const rawBalances = Array.isArray(balances?.balances)
      ? balances.balances
      : [];

    return rawBalances.map((entry, index) => {
      const resolvedUser = resolveDirectoryUser(directory, entry?.user);
      return {
        key: `${resolvedUser._id || "participant"}-${index}`,
        user: resolvedUser,
        isCurrentMember: entry?.isCurrentMember !== false,
        totalPaid: Number(entry?.totalPaid) || 0,
        totalOwed: Number(entry?.totalOwed) || 0,
        netBalance: Number(entry?.netBalance) || 0,
      };
    });
  }, [balances, directory]);

  const sortedExpenses = useMemo(() => {
    return [...expenses].sort((a, b) => {
      const timeA = Date.parse(a?.createdAt || a?.updatedAt || 0) || 0;
      const timeB = Date.parse(b?.createdAt || b?.updatedAt || 0) || 0;
      return timeB - timeA;
    });
  }, [expenses]);

  const currentUserRole = useMemo(() => {
    const currentUserId = String(user?._id || "");
    if (!currentUserId || !group) return "";
    const currentMember = (group.members || []).find(
      (member) => getEntityId(member?.user) === currentUserId,
    );
    return currentMember?.role === "admin" ? "admin" : "member";
  }, [group, user?._id]);

  const isGroupAdmin = useMemo(() => {
    const currentUserId = String(user?._id || "");
    if (!currentUserId || !group) return false;
    return (
      currentUserRole === "admin" ||
      getEntityId(group.createdBy) === currentUserId
    );
  }, [currentUserRole, group, user?._id]);

  useEffect(() => {
    if (!expenseNotice) return undefined;
    const timer = setTimeout(() => setExpenseNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [expenseNotice]);

  const closeExpenseDialog = useCallback(() => setExpenseDialog(null), []);

  const openCreateExpense = useCallback(
    () => setExpenseDialog({ mode: "create" }),
    [],
  );

  const openExpenseDetails = useCallback(
    (expense) => setExpenseDialog({ mode: "details", expense }),
    [],
  );

  const openEditExpense = useCallback(
    (expense) => setExpenseDialog({ mode: "edit", expense }),
    [],
  );

  const handleExpenseSaved = useCallback(
    (expense, mode) => {
      if (!expense?._id) return;
      if (mode === "edit") {
        applyExpenseUpdated(expense);
      } else {
        applyExpenseCreated(expense);
      }
      setExpenseDialog(null);
      setExpenseNotice(
        mode === "edit"
          ? "Expense updated successfully."
          : "Expense added successfully.",
      );
    },
    [applyExpenseCreated, applyExpenseUpdated],
  );

  const handleExpenseDeleted = useCallback(
    (expenseId) => {
      applyExpenseDeleted(expenseId);
      setExpenseDialog(null);
      setExpenseNotice("Expense deleted successfully.");
    },
    [applyExpenseDeleted],
  );

  if (status === "loading") {
    return <GroupDetailsSkeleton />;
  }

  if (status === "error") {
    return (
      <div className="space-y-6 sm:space-y-7">
        <Link
          to="/groups"
          className="focus-ring inline-flex items-center gap-1.5 rounded-[2px] text-xs font-bold uppercase tracking-[0.12em] text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          All groups
        </Link>

        <ReceiptPanel torn="bottom" className="p-6 pb-8 sm:p-8 sm:pb-10">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <span
              className="inline-flex size-12 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-coral"
              aria-hidden="true"
            >
              <CloudOff className="size-5" strokeWidth={1.75} />
            </span>
            <div className="flex-1">
              <h1 className="text-lg font-extrabold tracking-tight text-ink">
                We couldn&apos;t load this group.
              </h1>
              <p className="mt-1 max-w-xl text-sm leading-6 text-muted">
                {fatalError ||
                  "The group may be unavailable, or you may not have access to it."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={retry}
                leftIcon={<RefreshCw className="size-4" aria-hidden="true" />}
              >
                Try again
              </Button>
            </div>
          </div>
        </ReceiptPanel>
      </div>
    );
  }

  const groupName = group?.name || "Unnamed group";
  const memberCount = balances
    ? Number(balances.memberCount) || 0
    : members.length;

  return (
    <div className="space-y-6 sm:space-y-7">
      <div>
        <Link
          to="/groups"
          className="focus-ring inline-flex items-center gap-1.5 rounded-[2px] text-xs font-bold uppercase tracking-[0.12em] text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          All groups
        </Link>

        <header className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="financial text-[10px] font-semibold uppercase tracking-[0.18em] text-coral">
              Group ledger
            </p>
            <h1 className="mt-1 break-words text-3xl font-extrabold leading-tight tracking-[-0.04em] text-ink sm:text-4xl">
              {groupName}
            </h1>
            <p className="mt-1.5 text-sm leading-6 text-muted">
              {memberCount} {memberCount === 1 ? "member" : "members"} · Created{" "}
              {formatDate(group?.createdAt)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {currentUserRole ? (
              <Badge variant={isGroupAdmin ? "coral" : "neutral"}>
                {isGroupAdmin ? "You are admin" : "You are a member"}
              </Badge>
            ) : null}
            {isGroupAdmin ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setIsManageOpen(true)}
                leftIcon={<Settings className="size-3.5" aria-hidden="true" />}
              >
                Manage group
              </Button>
            ) : null}
          </div>
        </header>
      </div>

      {location.state?.created ? (
        <Alert variant="success">
          Group created successfully. You are now viewing its ledger.
        </Alert>
      ) : null}

      {expenseNotice ? <Alert variant="success">{expenseNotice}</Alert> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start">
        <div className="min-w-0 space-y-5">
          <MembersPanel members={members} currentUserId={user?._id} />

          <BalancesPanel
            balances={balances}
            balanceEntries={balanceEntries}
            error={sectionErrors.balances}
            onRetry={retry}
            currentUserId={user?._id}
          />
        </div>

        <div className="min-w-0">
          <ExpensesPanel
            expenses={sortedExpenses}
            directory={directory}
            error={sectionErrors.expenses}
            onRetry={retry}
            onAddExpense={openCreateExpense}
            onViewExpense={openExpenseDetails}
          />
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-[2px] border border-dashed border-line bg-card px-3.5 py-3 text-xs leading-5 text-muted">
        <Users
          className="mt-0.5 size-3.5 shrink-0 text-coral"
          aria-hidden="true"
        />
        <p>
          Balances are calculated by SplitStack from recorded group expenses.
          Settlement payments are not available yet.
        </p>
      </div>

      {isGroupAdmin ? (
        <ManageGroupModal
          open={isManageOpen}
          group={group}
          members={members}
          currentUserId={user?._id}
          onClose={() => setIsManageOpen(false)}
          onGroupUpdated={applyGroupUpdate}
        />
      ) : null}

      {expenseDialog?.mode === "create" || expenseDialog?.mode === "edit" ? (
        <ExpenseFormModal
          key={
            expenseDialog.mode === "edit"
              ? `edit-${expenseDialog.expense._id}`
              : "create-expense"
          }
          open
          mode={expenseDialog.mode}
          expense={
            expenseDialog.mode === "edit" ? expenseDialog.expense : null
          }
          groupId={groupId}
          members={members}
          currentUserId={user?._id}
          onClose={closeExpenseDialog}
          onSaved={handleExpenseSaved}
        />
      ) : null}

      {expenseDialog?.mode === "details" ? (
        <ExpenseDetailsModal
          key={`details-${expenseDialog.expense._id}`}
          groupId={groupId}
          expense={expenseDialog.expense}
          directory={directory}
          canModify={canModifyExpense(
            expenseDialog.expense,
            user?._id,
            isGroupAdmin,
          )}
          onClose={closeExpenseDialog}
          onEdit={openEditExpense}
          onDeleted={handleExpenseDeleted}
        />
      ) : null}
    </div>
  );
}

export default GroupDetailsPage;
