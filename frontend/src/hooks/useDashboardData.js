import { useCallback, useEffect, useRef, useState } from "react";
import {
  getGroupBalances,
  getGroupSettlements,
  getGroups,
} from "../services/groupService.js";

const initialState = {
  status: "loading",
  groups: [],
  summaries: {},
  errors: [],
  fatalError: "",
};

export function useDashboardData() {
  const [state, setState] = useState(initialState);
  const requestId = useRef(0);

  const loadDashboard = useCallback(async () => {
    const currentRequestId = ++requestId.current;
    setState({ ...initialState, status: "loading" });

    try {
      const response = await getGroups();
      if (currentRequestId !== requestId.current) return;

      const groups = Array.isArray(response)
        ? response.filter((group) => group && group._id)
        : [];

      const settled = await Promise.all(
        groups.map(async (group) => {
          const groupId = String(group._id);
          const [balanceResult, settlementResult] = await Promise.allSettled([
            getGroupBalances(groupId),
            getGroupSettlements(groupId),
          ]);

          return { groupId, balanceResult, settlementResult };
        }),
      );

      if (currentRequestId !== requestId.current) return;

      const summaries = {};
      const errors = [];

      for (const { groupId, balanceResult, settlementResult } of settled) {
        const balances =
          balanceResult.status === "fulfilled" ? balanceResult.value : null;
        const settlements =
          settlementResult.status === "fulfilled"
            ? settlementResult.value
            : null;

        summaries[groupId] = { balances, settlements };

        if (!balances) {
          errors.push({
            groupId,
            kind: "balances",
            message:
              balanceResult.reason?.message ||
              "Unable to load group balances.",
          });
        }

        if (!settlements) {
          errors.push({
            groupId,
            kind: "settlements",
            message:
              settlementResult.reason?.message ||
              "Unable to load settlement suggestions.",
          });
        }
      }

      setState({
        status: "ready",
        groups,
        summaries,
        errors,
        fatalError: "",
      });
    } catch (error) {
      if (currentRequestId !== requestId.current) return;

      setState({
        status: "error",
        groups: [],
        summaries: {},
        errors: [],
        fatalError:
          error?.message || "Unable to load dashboard data. Please try again.",
      });
    }
  }, []);

  useEffect(() => {
    loadDashboard();

    return () => {
      requestId.current += 1;
    };
  }, [loadDashboard]);

  return {
    ...state,
    retry: loadDashboard,
  };
}
