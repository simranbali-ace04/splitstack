import { useCallback, useEffect, useRef, useState } from "react";
import { getGroupExpenses } from "../services/expenseService.js";
import { getGroupBalances, getGroupById } from "../services/groupService.js";

const initialState = {
  status: "loading",
  group: null,
  expenses: [],
  balances: null,
  sectionErrors: { expenses: "", balances: "" },
  fatalError: "",
};

export function useGroupDetails(groupId) {
  const [state, setState] = useState(initialState);
  const requestId = useRef(0);

  const loadGroupDetails = useCallback(async () => {
    const currentRequestId = ++requestId.current;
    setState({ ...initialState, status: "loading" });

    if (!groupId) {
      setState({
        ...initialState,
        status: "error",
        fatalError: "Group ID is missing.",
      });
      return;
    }

    let group;
    try {
      const response = await getGroupById(groupId);
      if (currentRequestId !== requestId.current) return;

      if (!response || typeof response !== "object" || !response._id) {
        setState({
          ...initialState,
          status: "error",
          fatalError: "The server returned an unexpected group response.",
        });
        return;
      }

      group = response;
    } catch (error) {
      if (currentRequestId !== requestId.current) return;

      setState({
        ...initialState,
        status: "error",
        fatalError:
          error?.message || "Unable to load this group. Please try again.",
      });
      return;
    }

    const [expensesResult, balancesResult] = await Promise.allSettled([
      getGroupExpenses(groupId),
      getGroupBalances(groupId),
    ]);

    if (currentRequestId !== requestId.current) return;

    const expensesLoaded =
      expensesResult.status === "fulfilled" &&
      Array.isArray(expensesResult.value);
    const balancesLoaded =
      balancesResult.status === "fulfilled" &&
      balancesResult.value &&
      Array.isArray(balancesResult.value.balances);

    setState({
      status: "ready",
      group,
      expenses: expensesLoaded ? expensesResult.value : [],
      balances: balancesLoaded ? balancesResult.value : null,
      sectionErrors: {
        expenses: expensesLoaded
          ? ""
          : expensesResult.status === "rejected"
            ? expensesResult.reason?.message ||
              "Unable to load group expenses."
            : "The server returned an unexpected expenses response.",
        balances: balancesLoaded
          ? ""
          : balancesResult.status === "rejected"
            ? balancesResult.reason?.message ||
              "Unable to load group balances."
            : "The server returned an unexpected balances response.",
      },
      fatalError: "",
    });
  }, [groupId]);

  const applyGroupUpdate = useCallback(
    (updatedGroup, { refreshBalances = false } = {}) => {
      if (!updatedGroup?._id) return;
      const expectedRequestId = requestId.current;

      setState((current) => {
        if (
          !current.group ||
          String(current.group._id) !== String(updatedGroup._id)
        ) {
          return current;
        }
        return { ...current, group: updatedGroup };
      });

      if (!refreshBalances) return;

      getGroupBalances(groupId)
        .then((response) => {
          if (
            expectedRequestId !== requestId.current ||
            !response ||
            !Array.isArray(response.balances)
          ) {
            return;
          }
          setState((current) => {
            if (
              !current.group ||
              String(current.group._id) !== String(groupId)
            ) {
              return current;
            }
            return {
              ...current,
              balances: response,
              sectionErrors: { ...current.sectionErrors, balances: "" },
            };
          });
        })
        .catch((error) => {
          if (expectedRequestId !== requestId.current) return;
          setState((current) => {
            if (
              !current.group ||
              String(current.group._id) !== String(groupId)
            ) {
              return current;
            }
            return {
              ...current,
              sectionErrors: {
                ...current.sectionErrors,
                balances:
                  error?.message || "Unable to refresh group balances.",
              },
            };
          });
        });
    },
    [groupId],
  );

  useEffect(() => {
    loadGroupDetails();

    return () => {
      requestId.current += 1;
    };
  }, [loadGroupDetails]);

  return {
    ...state,
    retry: loadGroupDetails,
    applyGroupUpdate,
  };
}
