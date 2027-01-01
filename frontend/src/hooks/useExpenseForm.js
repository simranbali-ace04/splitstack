import { useEffect, useMemo, useRef, useState } from "react";
import { createExpense, updateExpense } from "../services/expenseService.js";
import {
  computeEqualSplitAmong,
  formatPaiseInput,
  paiseToAmount,
  parseMoneyToPaise,
} from "../utils/expenseUtils.js";
import { formatINR } from "../utils/formatCurrency.js";

const EMPTY_ERRORS = {
  description: "",
  amount: "",
  paidBy: "",
  participants: "",
  splitTotal: "",
  shares: {},
};

function formatInitialAmount(amount) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric < 0) return "";
  return numeric.toFixed(2);
}

function buildInitialShares(expense) {
  const shares = {};
  const splits = Array.isArray(expense?.splitAmong) ? expense.splitAmong : [];
  for (const split of splits) {
    if (!split?.user) continue;
    const share = Number(split.share);
    if (Number.isFinite(share) && share >= 0) {
      shares[String(split.user)] = share.toFixed(2);
    }
  }
  return shares;
}

function hasValidationErrors(errors) {
  return Boolean(
    errors.description ||
      errors.amount ||
      errors.paidBy ||
      errors.participants ||
      errors.splitTotal ||
      Object.keys(errors.shares).length > 0,
  );
}

export function useExpenseForm({
  open,
  mode,
  expense,
  groupId,
  members,
  currentUserId,
  onSaved,
}) {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [paidBy, setPaidBy] = useState("");
  const [splitType, setSplitType] = useState("equal");
  const [participantIds, setParticipantIds] = useState([]);
  const [unequalShares, setUnequalShares] = useState({});
  const [errors, setErrors] = useState(EMPTY_ERRORS);
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submittingRef = useRef(false);
  const mountedRef = useRef(true);

  const memberIdsKey = members
    .map((member) => String(member._id))
    .join("|");

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    const memberIds = members.map((member) => String(member._id));
    const currentId = String(currentUserId || "");
    const defaultPayer = memberIds.includes(currentId)
      ? currentId
      : memberIds[0] || "";

    let nextParticipantIds = memberIds;
    if (mode === "edit" && expense) {
      const expenseParticipants = [
        ...new Set(
          (Array.isArray(expense.splitAmong) ? expense.splitAmong : [])
            .map((split) => (split?.user ? String(split.user) : ""))
            .filter((id) => id && memberIds.includes(id)),
        ),
      ];
      if (expenseParticipants.length > 0) {
        nextParticipantIds = expenseParticipants;
      }
    }

    const expensePayer = expense?.paidBy ? String(expense.paidBy) : "";
    const isEdit = mode === "edit" && expense;

    submittingRef.current = false;
    setDescription(isEdit ? expense.description || "" : "");
    setAmount(isEdit ? formatInitialAmount(expense.amount) : "");
    setPaidBy(
      isEdit && memberIds.includes(expensePayer)
        ? expensePayer
        : defaultPayer,
    );
    setSplitType(
      isEdit && expense.splitType === "unequal" ? "unequal" : "equal",
    );
    setParticipantIds(nextParticipantIds);
    setUnequalShares(isEdit ? buildInitialShares(expense) : {});
    setErrors(EMPTY_ERRORS);
    setSubmitError("");
    setIsSubmitting(false);
    // Members are captured through memberIdsKey so balance refreshes do not
    // reset the form when the member list itself has not changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, expense, groupId, memberIdsKey, currentUserId]);

  const memberIdSet = useMemo(
    () => new Set(members.map((member) => String(member._id))),
    [members],
  );

  const amountPaise = parseMoneyToPaise(amount);
  const validAmountPaise =
    amountPaise !== null && amountPaise > 0 ? amountPaise : null;

  const equalSplit = useMemo(() => {
    if (validAmountPaise === null || participantIds.length === 0) return [];
    return computeEqualSplitAmong(participantIds, validAmountPaise);
  }, [participantIds, validAmountPaise]);

  const equalShareByUser = useMemo(
    () => new Map(equalSplit.map((item) => [item.user, item.sharePaise])),
    [equalSplit],
  );

  const unequalSummary = useMemo(() => {
    let allocatedPaise = 0;
    let hasInvalidShare = false;
    for (const userId of participantIds) {
      const sharePaise = parseMoneyToPaise(unequalShares[userId] ?? "");
      if (sharePaise === null) {
        hasInvalidShare = true;
      } else {
        allocatedPaise += sharePaise;
      }
    }
    return {
      allocatedPaise,
      remainingPaise:
        validAmountPaise === null
          ? null
          : validAmountPaise - allocatedPaise,
      hasInvalidShare,
    };
  }, [participantIds, unequalShares, validAmountPaise]);

  function clearSubmitError() {
    if (submitError) setSubmitError("");
  }

  function clearFieldError(field) {
    setErrors((current) => {
      if (!current[field]) return current;
      return { ...current, [field]: "" };
    });
  }

  function handleDescriptionChange(event) {
    setDescription(event.target.value);
    clearFieldError("description");
    clearSubmitError();
  }

  function handleAmountChange(event) {
    setAmount(event.target.value);
    clearFieldError("amount");
    clearFieldError("splitTotal");
    clearSubmitError();
  }

  function handlePaidByChange(event) {
    setPaidBy(event.target.value);
    clearFieldError("paidBy");
    clearSubmitError();
  }

  function handleSplitTypeChange(nextType) {
    if (nextType === splitType) return;

    if (nextType === "unequal" && validAmountPaise !== null) {
      const preview = computeEqualSplitAmong(
        participantIds,
        validAmountPaise,
      );
      setUnequalShares((current) => {
        const next = { ...current };
        for (const item of preview) {
          next[item.user] = formatPaiseInput(item.sharePaise);
        }
        return next;
      });
    }

    setSplitType(nextType);
    setErrors((current) => ({
      ...current,
      splitTotal: "",
      shares: {},
    }));
    clearSubmitError();
  }

  function toggleParticipant(userId) {
    const id = String(userId);
    if (!memberIdSet.has(id)) return;

    const isSelected = participantIds.includes(id);
    if (isSelected) {
      setParticipantIds(participantIds.filter((item) => item !== id));
    } else {
      setParticipantIds([...participantIds, id]);
      if (splitType === "unequal") {
        setUnequalShares((current) => {
          if (Object.prototype.hasOwnProperty.call(current, id)) return current;
          return { ...current, [id]: "" };
        });
      }
    }

    setErrors((current) => ({
      ...current,
      participants: "",
      splitTotal: "",
      shares: { ...current.shares, [id]: "" },
    }));
    clearSubmitError();
  }

  function handleShareChange(userId, value) {
    const id = String(userId);
    setUnequalShares((current) => ({ ...current, [id]: value }));
    setErrors((current) => ({
      ...current,
      splitTotal: "",
      shares: { ...current.shares, [id]: "" },
    }));
    clearSubmitError();
  }

  function validateForm() {
    const nextErrors = {
      description: "",
      amount: "",
      paidBy: "",
      participants: "",
      splitTotal: "",
      shares: {},
    };
    const normalizedDescription = description.trim();

    if (!normalizedDescription) {
      nextErrors.description = "Description is required.";
    }

    if (amountPaise === null) {
      nextErrors.amount = "Enter a valid amount with up to 2 decimal places.";
    } else if (amountPaise <= 0) {
      nextErrors.amount = "Amount must be greater than 0.";
    }

    if (!paidBy || !memberIdSet.has(String(paidBy))) {
      nextErrors.paidBy = "Select who paid.";
    }

    if (participantIds.length === 0) {
      nextErrors.participants = "Select at least one member to split with.";
    }

    let normalizedShares = [];
    if (splitType === "equal") {
      if (validAmountPaise !== null && participantIds.length > 0) {
        normalizedShares = computeEqualSplitAmong(
          participantIds,
          validAmountPaise,
        ).map((item) => ({ user: item.user, share: item.share }));
      }
    } else {
      let sharesTotalPaise = 0;
      let sharesHaveErrors = false;

      for (const userId of participantIds) {
        const rawShare = unequalShares[userId] ?? "";
        if (!String(rawShare).trim()) {
          nextErrors.shares[userId] = "Enter a share amount.";
          sharesHaveErrors = true;
          continue;
        }
        const sharePaise = parseMoneyToPaise(rawShare);
        if (sharePaise === null) {
          nextErrors.shares[userId] =
            "Enter a valid amount with up to 2 decimal places.";
          sharesHaveErrors = true;
          continue;
        }
        sharesTotalPaise += sharePaise;
        normalizedShares.push({
          user: userId,
          share: paiseToAmount(sharePaise),
        });
      }

      if (
        !sharesHaveErrors &&
        validAmountPaise !== null &&
        participantIds.length > 0 &&
        sharesTotalPaise !== validAmountPaise
      ) {
        nextErrors.splitTotal = `Shares add up to ${formatINR(
          sharesTotalPaise / 100,
        )}. Total must equal ${formatINR(validAmountPaise / 100)}.`;
      }
    }

    if (hasValidationErrors(nextErrors)) {
      return { errors: nextErrors, payload: null };
    }

    return {
      errors: nextErrors,
      payload: {
        description: normalizedDescription,
        amount: paiseToAmount(amountPaise),
        paidBy: String(paidBy),
        splitType,
        splitAmong: normalizedShares,
      },
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submittingRef.current) return;

    const validation = validateForm();
    if (!validation.payload) {
      setErrors(validation.errors);
      setSubmitError("");
      return;
    }

    setErrors(EMPTY_ERRORS);
    setSubmitError("");
    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const response =
        mode === "edit"
          ? await updateExpense(groupId, expense._id, validation.payload)
          : await createExpense(groupId, validation.payload);

      if (!response?.expense?._id) {
        throw new Error("The server returned an unexpected expense response.");
      }

      await onSaved?.(response.expense, mode);
    } catch (error) {
      if (mountedRef.current) {
        setSubmitError(
          error?.message || "Unable to save the expense. Please try again.",
        );
      }
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setIsSubmitting(false);
    }
  }

  return {
    description,
    amount,
    paidBy,
    splitType,
    participantIds,
    unequalShares,
    errors,
    submitError,
    isSubmitting,
    amountPaise: validAmountPaise,
    equalShareByUser,
    unequalSummary,
    handleDescriptionChange,
    handleAmountChange,
    handlePaidByChange,
    handleSplitTypeChange,
    toggleParticipant,
    handleShareChange,
    handleSubmit,
  };
}
