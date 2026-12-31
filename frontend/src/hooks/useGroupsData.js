import { useCallback, useEffect, useRef, useState } from "react";
import { getGroupBalances, getGroups } from "../services/groupService.js";

const initialState = {
  status: "loading",
  groups: [],
  balancesByGroup: {},
  errors: [],
  fatalError: "",
};

export function useGroupsData() {
  const [state, setState] = useState(initialState);
  const requestId = useRef(0);

  const loadGroups = useCallback(async () => {
    const currentRequestId = ++requestId.current;
    setState({ ...initialState, status: "loading" });

    try {
      const response = await getGroups();
      if (currentRequestId !== requestId.current) return null;

      const groups = Array.isArray(response)
        ? response.filter((group) => group && group._id)
        : [];

      const settled = await Promise.all(
        groups.map(async (group) => {
          const groupId = String(group._id);
          try {
            const balances = await getGroupBalances(groupId);
            return { groupId, balances, error: "" };
          } catch (error) {
            return {
              groupId,
              balances: null,
              error:
                error?.message || "Unable to load this group's balance.",
            };
          }
        }),
      );

      if (currentRequestId !== requestId.current) return null;

      const balancesByGroup = {};
      const errors = [];

      for (const result of settled) {
        balancesByGroup[result.groupId] = result.balances;
        if (result.error) {
          errors.push({ groupId: result.groupId, message: result.error });
        }
      }

      setState({
        status: "ready",
        groups,
        balancesByGroup,
        errors,
        fatalError: "",
      });

      return groups;
    } catch (error) {
      if (currentRequestId !== requestId.current) return null;

      setState({
        ...initialState,
        status: "error",
        fatalError:
          error?.message || "Unable to load your groups. Please try again.",
      });

      return null;
    }
  }, []);

  useEffect(() => {
    loadGroups();

    return () => {
      requestId.current += 1;
    };
  }, [loadGroups]);

  return {
    ...state,
    retry: loadGroups,
    refresh: loadGroups,
  };
}
