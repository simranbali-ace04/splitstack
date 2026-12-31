import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { formatINR } from "../../utils/formatCurrency.js";
import { getCurrentUserNetBalance } from "../../utils/dashboardMetrics.js";
import {
  getGroupMembers,
  getUserDisplayName,
} from "../../utils/groupUtils.js";
import Avatar from "../ui/Avatar.jsx";

function getBalancePresentation(balances, currentUserId) {
  if (!balances) {
    return {
      label: "Balance unavailable",
      value: "Retry to load",
      valueClassName: "text-xs font-semibold text-muted",
    };
  }

  const netBalance = getCurrentUserNetBalance(balances, currentUserId);

  if (netBalance === null) {
    return {
      label: "Balance unavailable",
      value: "Retry to load",
      valueClassName: "text-xs font-semibold text-muted",
    };
  }

  if (netBalance > 0) {
    return {
      label: "You are owed",
      value: formatINR(netBalance, { signed: true }),
      valueClassName: "financial text-base font-bold tabular-nums text-positive",
    };
  }

  if (netBalance < 0) {
    return {
      label: "You owe",
      value: formatINR(netBalance, { signed: true }),
      valueClassName: "financial text-base font-bold tabular-nums text-negative",
    };
  }

  return {
    label: "Settled up",
    value: formatINR(0),
    valueClassName: "financial text-base font-semibold tabular-nums text-muted",
  };
}

function GroupCard({ group, balances, currentUserId }) {
  const groupId = String(group._id);
  const groupName = group.name || "Unnamed group";
  const members = getGroupMembers(group, balances);
  const memberCount = balances
    ? Number(balances.memberCount) || 0
    : members.length;
  const memberNames =
    members.length > 0
      ? members.map((member) => getUserDisplayName(member)).join(", ")
      : "No members listed";
  const balance = getBalancePresentation(balances, currentUserId);
  const visibleMembers = members.slice(0, 4);
  const extraMembers = members.length - visibleMembers.length;

  return (
    <Link
      to={`/groups/${encodeURIComponent(groupId)}`}
      aria-label={`Open ${groupName}`}
      className="receipt-panel receipt-panel-hover focus-ring flex h-full flex-col p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="financial text-[10px] font-semibold uppercase tracking-[0.16em] text-coral">
            Group ledger
          </p>
          <h2 className="mt-0.5 truncate text-lg font-extrabold tracking-tight text-ink">
            {groupName}
          </h2>
        </div>
        <ChevronRight
          className="mt-1 size-4 shrink-0 text-muted"
          aria-hidden="true"
        />
      </div>

      <div className="mt-4 flex items-center gap-3">
        <div className="flex shrink-0 items-center">
          {visibleMembers.map((member, index) => (
            <span
              key={member.key}
              className={index === 0 ? "inline-flex" : "-ml-2 inline-flex"}
            >
              <Avatar
                name={getUserDisplayName(member)}
                size="xs"
                className="ring-2 ring-card"
              />
            </span>
          ))}
          {extraMembers > 0 ? (
            <span className="financial -ml-2 inline-flex size-7 items-center justify-center rounded-full border border-line bg-card text-[10px] font-bold text-muted ring-2 ring-card">
              +{extraMembers}
            </span>
          ) : null}
        </div>

        <div className="min-w-0 flex-1">
          <p
            title={memberNames}
            className="truncate text-xs font-semibold text-ink"
          >
            {memberNames}
          </p>
          <p className="financial mt-0.5 text-[10px] uppercase tracking-[0.06em] text-muted">
            {memberCount} {memberCount === 1 ? "member" : "members"}
          </p>
        </div>
      </div>

      <div className="mt-auto flex items-end justify-between gap-3 border-t border-dashed border-line pt-3.5">
        <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
          {balance.label}
        </span>
        <span className={balance.valueClassName}>{balance.value}</span>
      </div>
    </Link>
  );
}

export default GroupCard;
