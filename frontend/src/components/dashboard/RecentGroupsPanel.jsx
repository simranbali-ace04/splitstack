import { Link } from "react-router-dom";
import { ChevronRight, Users } from "lucide-react";
import { formatINR } from "../../utils/formatCurrency.js";
import Divider from "../ui/Divider.jsx";
import ReceiptPanel from "../ui/ReceiptPanel.jsx";

function memberLabel(count) {
  return `${count} ${count === 1 ? "member" : "members"}`;
}

function expenseLabel(count) {
  if (count === null) return "expense data unavailable";
  return `${count} ${count === 1 ? "expense" : "expenses"}`;
}

function GroupBalance({ netBalance }) {
  if (netBalance === null) {
    return (
      <p className="max-w-[7.5rem] text-right text-xs leading-5 text-muted">
        Balance unavailable
      </p>
    );
  }

  if (netBalance > 0) {
    return (
      <div className="text-right">
        <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-positive">
          You get
        </p>
        <p className="financial text-sm font-bold tabular-nums text-positive">
          {formatINR(netBalance, { signed: true })}
        </p>
      </div>
    );
  }

  if (netBalance < 0) {
    return (
      <div className="text-right">
        <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-negative">
          You owe
        </p>
        <p className="financial text-sm font-bold tabular-nums text-negative">
          {formatINR(netBalance, { signed: true })}
        </p>
      </div>
    );
  }

  return (
    <div className="text-right">
      <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
        Settled up
      </p>
      <p className="financial text-sm font-semibold tabular-nums text-muted">
        {formatINR(0)}
      </p>
    </div>
  );
}

function RecentGroupsPanel({ recentGroups = [] }) {
  return (
    <ReceiptPanel torn="bottom" className="overflow-hidden pb-4">
      <div className="flex items-center justify-between gap-3 px-4 pb-4 pt-5 sm:px-6">
        <div>
          <p className="financial text-[10px] font-semibold uppercase tracking-[0.16em] text-coral">
            Your ledger
          </p>
          <h2 className="mt-0.5 text-lg font-extrabold tracking-tight text-ink sm:text-xl">
            Recent groups
          </h2>
        </div>
        <Link
          to="/groups"
          className="focus-ring rounded-[2px] text-xs font-bold text-coral underline decoration-coral/35 underline-offset-4 transition-colors hover:text-[#bd3023]"
        >
          View all
        </Link>
      </div>

      <Divider variant="dashed" />

      {recentGroups.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-10 text-center sm:py-12">
          <span
            className="mb-4 inline-flex size-12 items-center justify-center rounded-full border border-line bg-paper text-muted"
            aria-hidden="true"
          >
            <Users className="size-5" strokeWidth={1.75} />
          </span>
          <h3 className="text-lg font-bold tracking-tight text-ink">
            No groups yet
          </h3>
          <p className="mt-1.5 max-w-sm text-sm leading-6 text-muted">
            Groups you create or join will appear here with their balance and
            suggested settlements.
          </p>
        </div>
      ) : (
        <ul>
          {recentGroups.map((item) => {
            const group = item.group;
            const groupName = group?.name || "Unnamed group";
            const groupId = group?._id;

            return (
              <li
                key={groupId}
                className="border-b border-dashed border-line last:border-b-0"
              >
                <Link
                  to={`/groups/${encodeURIComponent(String(groupId))}`}
                  className="focus-ring flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-hover sm:px-6"
                >
                  <span
                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink"
                    aria-hidden="true"
                  >
                    <Users className="size-4" strokeWidth={1.9} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink">
                      {groupName}
                    </p>
                    <p className="financial mt-0.5 truncate text-[10px] uppercase tracking-[0.06em] text-muted">
                      {memberLabel(item.memberCount)} ·{" "}
                      {expenseLabel(item.expenseCount)}
                    </p>
                  </div>

                  <GroupBalance netBalance={item.netBalance} />

                  <ChevronRight
                    className="size-4 shrink-0 text-muted"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </ReceiptPanel>
  );
}

export default RecentGroupsPanel;
