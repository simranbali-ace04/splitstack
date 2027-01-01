import { useCallback, useEffect, useId, useMemo, useRef } from "react";
import { IndianRupee, Plus, Save } from "lucide-react";
import Alert from "../ui/Alert.jsx";
import Avatar from "../ui/Avatar.jsx";
import Button from "../ui/Button.jsx";
import Input from "../ui/Input.jsx";
import Modal from "../ui/Modal.jsx";
import { useExpenseForm } from "../../hooks/useExpenseForm.js";
import { cn } from "../../utils/cn.js";
import { formatINR } from "../../utils/formatCurrency.js";

function ExpenseFormModal({
  open,
  mode = "create",
  expense = null,
  groupId,
  members = [],
  currentUserId,
  onClose,
  onSaved,
}) {
  const isEdit = mode === "edit";
  const payerId = useId();
  const onCloseRef = useRef(onClose);
  const submittingRef = useRef(false);

  const {
    description,
    amount,
    paidBy,
    splitType,
    participantIds,
    unequalShares,
    errors,
    submitError,
    isSubmitting,
    equalShareByUser,
    unequalSummary,
    handleDescriptionChange,
    handleAmountChange,
    handlePaidByChange,
    handleSplitTypeChange,
    toggleParticipant,
    handleShareChange,
    handleSubmit,
  } = useExpenseForm({
    open,
    mode,
    expense,
    groupId,
    members,
    currentUserId,
    onSaved,
  });

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    submittingRef.current = isSubmitting;
  }, [isSubmitting]);

  const handleClose = useCallback(() => {
    if (submittingRef.current) return;
    onCloseRef.current?.();
  }, []);

  const memberOptions = useMemo(
    () =>
      members.map((member) => ({
        ...member,
        id: String(member._id),
        displayName:
          String(member._id) === String(currentUserId)
            ? `${member.name} (You)`
            : member.name,
      })),
    [members, currentUserId],
  );

  const participantSet = useMemo(
    () => new Set(participantIds),
    [participantIds],
  );

  const remainingPaise = unequalSummary.remainingPaise;

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={isEdit ? "Edit expense" : "Add expense"}
      description={
        isEdit
          ? "Update the expense details or change how the cost is split."
          : "Record a shared cost and choose how it is split."
      }
      size="md"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="expense-form"
            loading={isSubmitting}
            loadingLabel={isEdit ? "Saving changes…" : "Adding expense…"}
            leftIcon={
              isEdit ? (
                <Save className="size-4" aria-hidden="true" />
              ) : (
                <Plus className="size-4" aria-hidden="true" />
              )
            }
          >
            {isEdit ? "Save changes" : "Add expense"}
          </Button>
        </div>
      }
    >
      <form
        id="expense-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-5"
      >
        {submitError ? <Alert variant="error">{submitError}</Alert> : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Input
              label="Description"
              name="description"
              type="text"
              autoComplete="off"
              placeholder="Dinner at the cafe"
              value={description}
              onChange={handleDescriptionChange}
              error={errors.description}
              disabled={isSubmitting}
              data-autofocus
            />
          </div>

          <Input
            label="Amount (INR)"
            name="amount"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={amount}
            onChange={handleAmountChange}
            error={errors.amount}
            hint="Up to 2 decimal places."
            leadingIcon={<IndianRupee className="size-4" aria-hidden="true" />}
            disabled={isSubmitting}
          />

          <div className="space-y-1.5">
            <label
              htmlFor={payerId}
              className="block text-[11px] font-bold uppercase tracking-[0.1em] text-ink"
            >
              Paid by
            </label>
            <select
              id={payerId}
              name="paidBy"
              value={paidBy}
              onChange={handlePaidByChange}
              disabled={isSubmitting || memberOptions.length === 0}
              aria-invalid={errors.paidBy ? "true" : undefined}
              className={cn(
                "focus-ring h-11 w-full rounded-[2px] border bg-card px-3 text-sm text-ink transition-colors disabled:bg-hover disabled:text-muted",
                errors.paidBy
                  ? "border-negative"
                  : "border-line hover:border-[#c5baa7]",
              )}
            >
              {memberOptions.length === 0 ? (
                <option value="">No group members available</option>
              ) : null}
              {memberOptions.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.displayName}
                </option>
              ))}
            </select>
            {errors.paidBy ? (
              <p role="alert" className="text-xs font-medium text-negative">
                {errors.paidBy}
              </p>
            ) : null}
          </div>
        </div>

        <fieldset className="space-y-2" disabled={isSubmitting}>
          <legend className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink">
            Split type
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <label
              className={cn(
                "flex cursor-pointer items-start gap-2.5 rounded-[2px] border px-3 py-2.5 transition-colors",
                splitType === "equal"
                  ? "border-coral bg-coral/5"
                  : "border-line bg-card hover:bg-hover",
              )}
            >
              <input
                type="radio"
                name="splitType"
                value="equal"
                checked={splitType === "equal"}
                onChange={() => handleSplitTypeChange("equal")}
                className="mt-0.5 accent-coral"
              />
              <span>
                <span className="block text-sm font-semibold text-ink">
                  Equal split
                </span>
                <span className="mt-0.5 block text-xs leading-5 text-muted">
                  Same share for each selected member.
                </span>
              </span>
            </label>

            <label
              className={cn(
                "flex cursor-pointer items-start gap-2.5 rounded-[2px] border px-3 py-2.5 transition-colors",
                splitType === "unequal"
                  ? "border-coral bg-coral/5"
                  : "border-line bg-card hover:bg-hover",
              )}
            >
              <input
                type="radio"
                name="splitType"
                value="unequal"
                checked={splitType === "unequal"}
                onChange={() => handleSplitTypeChange("unequal")}
                className="mt-0.5 accent-coral"
              />
              <span>
                <span className="block text-sm font-semibold text-ink">
                  Unequal split
                </span>
                <span className="mt-0.5 block text-xs leading-5 text-muted">
                  Set a custom amount for each person.
                </span>
              </span>
            </label>
          </div>
        </fieldset>

        <fieldset className="space-y-2.5" disabled={isSubmitting}>
          <legend className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink">
            Split among{" "}
            <span className="financial ml-2 text-[10px] font-medium normal-case tracking-[0.04em] text-muted">
              {participantIds.length} selected
            </span>
          </legend>

          {memberOptions.length === 0 ? (
            <Alert variant="info">
              No group members are available to select.
            </Alert>
          ) : (
            <div className="max-h-64 space-y-2 overflow-y-auto pr-0.5">
              {memberOptions.map((member) => {
                const selected = participantSet.has(member.id);
                const equalSharePaise = equalShareByUser.get(member.id);
                const shareValue = unequalShares[member.id] ?? "";
                const shareError = errors.shares[member.id];

                return (
                  <div
                    key={member.id}
                    className={cn(
                      "rounded-[2px] border px-3 py-2.5 transition-colors",
                      selected
                        ? "border-line bg-paper"
                        : "border-dashed border-line bg-card",
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleParticipant(member.id)}
                          className="size-4 shrink-0 accent-coral"
                        />
                        <Avatar name={member.name} size="xs" />
                        <span className="min-w-0 truncate text-sm font-semibold text-ink">
                          {member.displayName}
                        </span>
                      </label>

                      {selected &&
                      splitType === "equal" &&
                      equalSharePaise !== undefined ? (
                        <span className="financial shrink-0 text-xs font-semibold tabular-nums text-muted">
                          {formatINR(equalSharePaise / 100)}
                        </span>
                      ) : null}

                      {selected && splitType === "unequal" ? (
                        <div className="w-28 shrink-0">
                          <input
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            placeholder="0.00"
                            aria-label={`Share for ${member.name}`}
                            aria-invalid={shareError ? "true" : undefined}
                            value={shareValue}
                            onChange={(event) =>
                              handleShareChange(member.id, event.target.value)
                            }
                            disabled={isSubmitting}
                            className={cn(
                              "financial focus-ring h-9 w-full rounded-[2px] border bg-card px-2 text-right text-xs font-semibold tabular-nums text-ink transition-colors placeholder:text-muted/70 disabled:bg-hover disabled:text-muted",
                              shareError
                                ? "border-negative"
                                : "border-line hover:border-[#c5baa7]",
                            )}
                          />
                        </div>
                      ) : null}
                    </div>

                    {selected &&
                    splitType === "unequal" &&
                    shareError ? (
                      <p className="mt-1.5 text-right text-xs font-medium text-negative">
                        {shareError}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}

          {errors.participants ? (
            <p role="alert" className="text-xs font-medium text-negative">
              {errors.participants}
            </p>
          ) : null}

          {splitType === "unequal" ? (
            <div className="space-y-1.5 border-t border-dashed border-line pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-muted">
                  Allocated{" "}
                  <span className="financial font-semibold text-ink">
                    {formatINR(unequalSummary.allocatedPaise / 100)}
                  </span>
                </span>
                {remainingPaise !== null && !unequalSummary.hasInvalidShare ? (
                  <span
                    className={cn(
                      "font-semibold",
                      remainingPaise === 0 ? "text-positive" : "text-negative",
                    )}
                  >
                    {remainingPaise === 0
                      ? "Matches expense total"
                      : remainingPaise > 0
                        ? `${formatINR(remainingPaise / 100)} remaining`
                        : `${formatINR(Math.abs(remainingPaise) / 100)} over total`}
                  </span>
                ) : null}
              </div>
              {errors.splitTotal ? (
                <p role="alert" className="text-xs font-medium text-negative">
                  {errors.splitTotal}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-xs leading-5 text-muted">
              Equal shares are calculated in paise by the server; remaining
              paise go to the first selected members.
            </p>
          )}
        </fieldset>
      </form>
    </Modal>
  );
}

export default ExpenseFormModal;
