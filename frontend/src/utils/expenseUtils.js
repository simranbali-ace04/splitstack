const MAX_SAFE_PAISE = Number.MAX_SAFE_INTEGER;

export function parseMoneyToPaise(value) {
  const normalized = String(value ?? "").trim();
  if (!/^\d+(?:\.\d{0,2})?$/.test(normalized)) return null;

  const [wholePart, fractionPart = ""] = normalized.split(".");
  const whole = Number(wholePart);
  if (!Number.isSafeInteger(whole)) return null;

  const fraction = Number(fractionPart.padEnd(2, "0"));
  const paise = whole * 100 + fraction;
  return Number.isSafeInteger(paise) && paise <= MAX_SAFE_PAISE ? paise : null;
}

export function paiseToAmount(paise) {
  return Number((paise / 100).toFixed(2));
}

export function formatPaiseInput(paise) {
  return (paise / 100).toFixed(2);
}

export function computeEqualSharePaiseList(totalPaise, count) {
  if (!Number.isInteger(count) || count <= 0) return [];
  const baseShare = Math.floor(totalPaise / count);
  const remainder = totalPaise % count;
  return Array.from(
    { length: count },
    (_, index) => baseShare + (index < remainder ? 1 : 0),
  );
}

export function computeEqualSplitAmong(participantIds, totalPaise) {
  const shares = computeEqualSharePaiseList(totalPaise, participantIds.length);
  return participantIds.map((userId, index) => ({
    user: String(userId),
    sharePaise: shares[index],
    share: paiseToAmount(shares[index]),
  }));
}

export function canModifyExpense(expense, userId, isGroupAdmin) {
  if (!expense || !userId) return false;
  if (isGroupAdmin) return true;
  const createdBy = expense.createdBy;
  if (!createdBy) return false;
  const creatorId =
    typeof createdBy === "object"
      ? String(createdBy._id || createdBy.id || "")
      : String(createdBy);
  return Boolean(creatorId) && creatorId === String(userId);
}
