function toPaise(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.round(numeric * 100) : 0;
}

export function getCurrentUserNetBalance(balanceSummary, userId) {
  if (!balanceSummary || !Array.isArray(balanceSummary.balances) || !userId) {
    return null;
  }

  const entry = balanceSummary.balances.find(
    (balance) =>
      String(balance?.user?._id ?? balance?.user ?? "") === String(userId),
  );

  if (!entry) return 0;
  return toPaise(entry.netBalance) / 100;
}

function groupTimestamp(group) {
  const raw = group?.updatedAt || group?.createdAt;
  const timestamp = raw ? Date.parse(raw) : 0;
  return Number.isFinite(timestamp) ? timestamp : 0;
}

export function buildDashboardMetrics({ groups = [], summaries = {}, userId }) {
  let balanceGroupsLoaded = 0;
  let balanceGroupsFailed = 0;
  let settlementGroupsLoaded = 0;
  let settlementGroupsFailed = 0;
  let totalExpenses = 0;
  let netBalancePaise = 0;
  let settlementCount = 0;

  for (const group of groups) {
    const groupId = String(group._id);
    const summary = summaries[groupId] || {};

    if (summary.balances) {
      balanceGroupsLoaded += 1;
      totalExpenses += Number(summary.balances.expenseCount) || 0;
      netBalancePaise += toPaise(
        getCurrentUserNetBalance(summary.balances, userId) ?? 0,
      );
    } else {
      balanceGroupsFailed += 1;
    }

    if (summary.settlements) {
      settlementGroupsLoaded += 1;
      settlementCount +=
        Number(summary.settlements.totals?.settlementCount) ||
        (Array.isArray(summary.settlements.settlements)
          ? summary.settlements.settlements.length
          : 0);
    } else {
      settlementGroupsFailed += 1;
    }
  }

  const recentGroups = [...groups]
    .sort((a, b) => groupTimestamp(b) - groupTimestamp(a))
    .slice(0, 4)
    .map((group) => {
      const groupId = String(group._id);
      const balances = summaries[groupId]?.balances || null;
      const netBalance = balances
        ? getCurrentUserNetBalance(balances, userId)
        : null;

      return {
        group,
        memberCount: balances
          ? Number(balances.memberCount) || 0
          : Array.isArray(group.members)
            ? group.members.length
            : 0,
        expenseCount: balances ? Number(balances.expenseCount) || 0 : null,
        netBalance,
      };
    });

  return {
    totalGroups: groups.length,
    totalExpenses,
    netBalance: netBalancePaise / 100,
    settlementCount,
    recentGroups,
    balanceGroupsLoaded,
    balanceGroupsFailed,
    settlementGroupsLoaded,
    settlementGroupsFailed,
    isBalancePartial: balanceGroupsFailed > 0,
    isSettlementPartial: settlementGroupsFailed > 0,
  };
}
