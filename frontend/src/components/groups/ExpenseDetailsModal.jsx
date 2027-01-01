import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Pencil, Trash2 } from "lucide-react";
import Alert from "../ui/Alert.jsx";
import Avatar from "../ui/Avatar.jsx";
import Badge from "../ui/Badge.jsx";
import Button from "../ui/Button.jsx";
import Modal from "../ui/Modal.jsx";
import { deleteExpense } from "../../services/expenseService.js";
import { formatINR } from "../../utils/formatCurrency.js";
import {
  resolveDirectoryUser,
  getUserDisplayName,
  getUserMeta,
} from "../../utils/groupUtils.js";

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

function ExpenseDetailsModal({
  groupId,
  expense,
  directory,
  canModify = false,
  onClose,
  onEdit,
  onDeleted,
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const deletingRef = useRef(false);
  const mountedRef = useRef(true);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setConfirmingDelete(false);
    setDeleteError("");
    setIsDeleting(false);
    deletingRef.current = false;
  }, [expense?._id]);

  function handleClose() {
    if (deletingRef.current) return;
    onCloseRef.current?.();
  }

  async function handleConfirmDelete() {
    if (deletingRef.current) return;
    deletingRef.current = true;
    setIsDeleting(true);
    setDeleteError("");

    try {
      await deleteExpense(groupId, expense._id);
      await onDeleted?.(expense._id);
    } catch (error) {
      if (mountedRef.current) {
        setDeleteError(
          error?.message || "Unable to delete the expense. Please try again.",
        );
      }
    } finally {
      deletingRef.current = false;
      if (mountedRef.current) setIsDeleting(false);
    }
  }

  const payer = useMemo(
    () => resolveDirectoryUser(directory, expense?.paidBy),
    [directory, expense?.paidBy],
  );
  const creator = useMemo(
    () => resolveDirectoryUser(directory, expense?.createdBy),
    [directory, expense?.createdBy],
  );
  const splits = useMemo(() => {
    const rawSplits = Array.isArray(expense?.splitAmong)
      ? expense.splitAmong
      : [];
    return rawSplits.map((split, index) => {
      const user = resolveDirectoryUser(directory, split?.user);
      return {
        key: `${user._id || "split"}-${index}`,
        user,
        share: Number(split?.share) || 0,
      };
    });
  }, [directory, expense?.splitAmong]);
  const totalShares = useMemo(
    () => splits.reduce((sum, split) => sum + split.share, 0),
    [splits],
  );

  if (!expense) return null;

  return (
    <Modal
      open
      onClose={handleClose}
      title="Expense details"
      description="Review how this cost was paid and split."
      size="md"
      footer={
        confirmingDelete ? (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmingDelete(false)}
              disabled={isDeleting}
            >
              Keep expense
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmDelete}
              loading={isDeleting}
              loadingLabel="Deleting…"
              leftIcon={<Trash2 className="size-4" aria-hidden="true" />}
            >
              Delete expense
            </Button>
          </div>
        ) : (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            {canModify ? (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => {
                  setDeleteError("");
                  setConfirmingDelete(true);
                }}
                leftIcon={<Trash2 className="size-3.5" aria-hidden="true" />}
              >
                Delete
              </Button>
            ) : (
              <span aria-hidden="true" />
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button
                type="button"
                variant="secondary"
                onClick={handleClose}
              >
                Close
              </Button>
              {canModify ? (
                <Button
                  type="button"
                  onClick={() => onEdit?.(expense)}
                  leftIcon={
                    <Pencil className="size-4" aria-hidden="true" />
                  }
                >
                  Edit expense
                </Button>
              ) : null}
            </div>
          </div>
        )
      }
    >
      <div className="space-y-5">
        {deleteError ? <Alert variant="error">{deleteError}</Alert> : null}

        {confirmingDelete ? (
          <div className="rounded-[2px] border border-negative/35 bg-negative/10 px-3.5 py-3 text-sm leading-6 text-negative">
            <p className="font-bold">Delete this expense?</p>
            <p className="mt-1">
              “{expense.description || "Untitled expense"}” will be removed from
              the group ledger and balances will be recalculated. This action
              cannot be undone.
            </p>
          </div>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="financial text-[10px] font-semibold uppercase tracking-[0.16em] text-coral">
              Receipt item
            </p>
            <h3 className="mt-0.5 break-words text-lg font-extrabold tracking-tight text-ink">
              {expense.description || "Untitled expense"}
            </h3>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-5 text-muted">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              <span>{formatDate(expense.createdAt)}</span>
              {creator._id ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Added by {getUserDisplayName(creator)}</span>
                </>
              ) : null}
            </p>
          </div>
          <div className="shrink-0 sm:text-right">
            <p className="financial text-2xl font-extrabold tabular-nums tracking-tight text-ink">
              {formatINR(expense.amount)}
            </p>
            <Badge variant="neutral" size="sm" className="mt-1.5">
              {expense.splitType === "unequal"
                ? "Unequal split"
                : "Equal split"}
            </Badge>
          </div>
        </div>

        <div className="rounded-[2px] border border-dashed border-line bg-paper px-3.5 py-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
            Paid by
          </p>
          <div className="mt-2 flex items-center gap-2.5">
            <Avatar name={getUserDisplayName(payer)} size="xs" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">
                {getUserDisplayName(payer)}
              </p>
              <p
                title={getUserMeta(payer)}
                className="financial mt-0.5 truncate text-[10px] text-muted"
              >
                {getUserMeta(payer)}
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-dashed border-line pt-4">
          <div className="flex items-center justify-between gap-3">
            <h4 className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink">
              Split breakdown
            </h4>
            <Badge variant="neutral" size="sm">
              {splits.length} {splits.length === 1 ? "person" : "people"}
            </Badge>
          </div>

          {splits.length === 0 ? (
            <p className="mt-3 text-sm leading-6 text-muted">
              No split participants were recorded for this expense.
            </p>
          ) : (
            <ul aria-label="Expense split breakdown" className="mt-2">
              {splits.map((split) => (
                <li
                  key={split.key}
                  className="flex items-center gap-2.5 border-b border-dashed border-line py-2.5 last:border-b-0 last:pb-0"
                >
                  <Avatar name={getUserDisplayName(split.user)} size="xs" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {getUserDisplayName(split.user)}
                    </p>
                    <p
                      title={getUserMeta(split.user)}
                      className="financial mt-0.5 truncate text-[10px] text-muted"
                    >
                      {getUserMeta(split.user)}
                    </p>
                  </div>
                  <span className="financial shrink-0 text-sm font-bold tabular-nums text-ink">
                    {formatINR(split.share)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 flex items-center justify-between gap-3 border-t border-dashed border-line pt-2.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
              Split total
            </span>
            <span className="financial text-sm font-bold tabular-nums text-ink">
              {formatINR(totalShares)}
            </span>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default ExpenseDetailsModal;
