import { useCallback, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  CloudOff,
  Plus,
  RefreshCw,
  Search,
  SearchX,
  Users,
  X,
} from "lucide-react";
import CreateGroupModal from "../components/groups/CreateGroupModal.jsx";
import GroupCard from "../components/groups/GroupCard.jsx";
import GroupsSkeleton from "../components/groups/GroupsSkeleton.jsx";
import Alert from "../components/ui/Alert.jsx";
import Button from "../components/ui/Button.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import Input from "../components/ui/Input.jsx";
import ReceiptPanel from "../components/ui/ReceiptPanel.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useGroupsData } from "../hooks/useGroupsData.js";

function GroupsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState("");
  const { status, groups, balancesByGroup, errors, fatalError, retry, refresh } =
    useGroupsData();

  const createOpen = searchParams.get("new") === "1";

  const setCreateOpen = useCallback(
    (open) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (open) next.set("new", "1");
          else next.delete("new");
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const openCreateModal = useCallback(() => setCreateOpen(true), [setCreateOpen]);
  const closeCreateModal = useCallback(() => setCreateOpen(false), [setCreateOpen]);

  const handleGroupCreated = useCallback(
    async (group) => {
      closeCreateModal();
      await refresh();
      navigate(`/groups/${encodeURIComponent(String(group._id))}`, {
        state: { created: true },
      });
    },
    [closeCreateModal, navigate, refresh],
  );

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const filteredGroups = useMemo(() => {
    if (!normalizedSearch) return groups;
    return groups.filter((group) =>
      String(group?.name || "").toLowerCase().includes(normalizedSearch),
    );
  }, [groups, normalizedSearch]);

  const affectedGroupCount = new Set(errors.map((error) => error.groupId)).size;

  return (
    <div className="space-y-6 sm:space-y-7">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="financial text-[10px] font-semibold uppercase tracking-[0.18em] text-coral">
            Groups
          </p>
          <h1 className="mt-1 text-3xl font-extrabold leading-tight tracking-[-0.04em] text-ink sm:text-4xl">
            Your shared ledgers.
          </h1>
          <p className="mt-1.5 text-sm leading-6 text-muted">
            Search your groups and open one to review members, expenses, and
            balances.
          </p>
        </div>
        <Button
          type="button"
          onClick={openCreateModal}
          leftIcon={<Plus className="size-4" aria-hidden="true" />}
          className="shrink-0 self-start sm:self-auto"
        >
          New group
        </Button>
      </header>

      {status === "ready" && groups.length > 0 ? (
        <div className="receipt-panel flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
          <Input
            label="Search groups"
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search by group name"
            leadingIcon={<Search className="size-4" aria-hidden="true" />}
            containerClassName="w-full sm:max-w-md"
            trailingAction={
              searchTerm ? (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  aria-label="Clear search"
                  className="focus-ring inline-flex size-8 items-center justify-center rounded-[2px] text-muted transition-colors hover:bg-hover hover:text-ink"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null
            }
          />
          <p className="financial text-[10px] uppercase tracking-[0.1em] text-muted">
            Showing {filteredGroups.length} of {groups.length}{" "}
            {groups.length === 1 ? "group" : "groups"}
          </p>
        </div>
      ) : null}

      {status === "loading" ? <GroupsSkeleton /> : null}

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
                We couldn&apos;t load your groups.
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
                  {groups.length === 1 ? "group" : "groups"} had balance data
                  unavailable. The groups are still listed below.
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

          {groups.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No groups yet"
              description="Create your first group to start tracking shared expenses with your people. You will be added as the admin automatically."
              action={
                <Button
                  type="button"
                  onClick={openCreateModal}
                  leftIcon={<Plus className="size-4" aria-hidden="true" />}
                >
                  Create your first group
                </Button>
              }
            />
          ) : filteredGroups.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="No groups match your search"
              description={`No group name matches “${searchTerm.trim()}”. Try a different search or clear the filter.`}
              action={
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setSearchTerm("")}
                >
                  Clear search
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredGroups.map((group) => (
                <GroupCard
                  key={String(group._id)}
                  group={group}
                  balances={balancesByGroup[String(group._id)] || null}
                  currentUserId={user?._id}
                />
              ))}
            </div>
          )}
        </>
      ) : null}

      <CreateGroupModal
        open={createOpen}
        onClose={closeCreateModal}
        onCreated={handleGroupCreated}
      />
    </div>
  );
}

export default GroupsPage;
