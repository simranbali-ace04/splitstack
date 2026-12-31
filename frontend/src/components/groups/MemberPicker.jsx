import { useEffect, useId, useMemo, useState } from "react";
import {
  Check,
  LoaderCircle,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import { searchUsers } from "../../services/userService.js";
import { cn } from "../../utils/cn.js";
import Avatar from "../ui/Avatar.jsx";
import Button from "../ui/Button.jsx";
import Input from "../ui/Input.jsx";

const MIN_QUERY_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 300;
const DEFAULT_HELP_TEXT =
  "Search by name or email. Email addresses stay private. You will be added automatically as the group admin.";

function MemberPicker({
  selectedMembers = [],
  onChange,
  disabled = false,
  excludedMemberIds = [],
  label = "Members",
  optional = true,
  helpText = DEFAULT_HELP_TEXT,
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [retryCount, setRetryCount] = useState(0);

  const sectionLabelId = useId();
  const helpId = useId();
  const listboxId = useId();

  const normalizedQuery = query.trim();
  const canSearch = normalizedQuery.length >= MIN_QUERY_LENGTH;
  const selectedIds = useMemo(
    () => new Set(selectedMembers.map((member) => String(member._id))),
    [selectedMembers],
  );
  const excludedKey = excludedMemberIds.map((id) => String(id)).join("|");
  const excludedIds = new Set(excludedMemberIds.map((id) => String(id)));

  useEffect(() => {
    if (!canSearch || disabled) {
      setResults([]);
      setStatus("idle");
      setErrorMessage("");
      setActiveIndex(-1);
      return undefined;
    }

    let cancelled = false;
    const controller = new AbortController();

    setResults([]);
    setStatus("loading");
    setErrorMessage("");
    setActiveIndex(-1);

    const timer = setTimeout(async () => {
      try {
        const response = await searchUsers(normalizedQuery, {
          signal: controller.signal,
        });
        if (cancelled) return;

        if (!response || !Array.isArray(response.users)) {
          throw new Error(
            "The server returned an unexpected user search response.",
          );
        }

        const users = response.users
          .filter(
            (user) =>
              user && user._id && !excludedIds.has(String(user._id)),
          )
          .map((user) => ({
            _id: String(user._id),
            name:
              typeof user.name === "string" && user.name.trim()
                ? user.name.trim()
                : "Unknown user",
          }));

        setResults(users);
        setStatus("ready");
      } catch (error) {
        if (cancelled || error?.name === "AbortError") return;
        setResults([]);
        setStatus("error");
        setErrorMessage(
          error?.message || "Unable to search for users. Please try again.",
        );
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [canSearch, disabled, excludedKey, normalizedQuery, retryCount]);

  function toggleMember(user) {
    if (disabled) return;
    const userId = String(user._id);
    if (excludedIds.has(userId)) return;

    if (selectedIds.has(userId)) {
      onChange(
        selectedMembers.filter((member) => String(member._id) !== userId),
      );
      return;
    }

    onChange([...selectedMembers, { _id: userId, name: user.name }]);
  }

  function removeMember(userId) {
    if (disabled) return;
    onChange(
      selectedMembers.filter((member) => String(member._id) !== userId),
    );
  }

  function handleKeyDown(event) {
    if (event.key === "ArrowDown") {
      if (results.length === 0) return;
      event.preventDefault();
      setActiveIndex((current) =>
        current < 0 ? 0 : Math.min(current + 1, results.length - 1),
      );
      return;
    }

    if (event.key === "ArrowUp") {
      if (results.length === 0) return;
      event.preventDefault();
      setActiveIndex((current) =>
        current <= 0 ? results.length - 1 : current - 1,
      );
      return;
    }

    if (event.key === "Enter" && canSearch) {
      event.preventDefault();
      if (activeIndex >= 0 && results[activeIndex]) {
        toggleMember(results[activeIndex]);
      }
      return;
    }

    if (event.key === "Escape" && query) {
      event.preventDefault();
      event.stopPropagation();
      setQuery("");
      setResults([]);
      setStatus("idle");
      setActiveIndex(-1);
    }
  }

  const activeOptionId =
    activeIndex >= 0 && results[activeIndex]
      ? `${listboxId}-option-${activeIndex}`
      : undefined;
  const showPanel = canSearch && !disabled && status !== "idle";

  return (
    <div
      role="group"
      aria-labelledby={sectionLabelId}
      className="space-y-2.5"
    >
      <div className="flex items-center justify-between gap-3">
        <p
          id={sectionLabelId}
          className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink"
        >
          {label}
          {optional ? (
            <>
              {" "}
              <span className="font-medium normal-case tracking-normal text-muted">
                (optional)
              </span>
            </>
          ) : null}
        </p>
        {selectedMembers.length > 0 ? (
          <span className="financial text-[10px] uppercase tracking-[0.08em] text-muted">
            {selectedMembers.length} selected
          </span>
        ) : null}
      </div>

      {selectedMembers.length > 0 ? (
        <ul
          aria-label="Selected members"
          className="flex flex-wrap gap-2"
        >
          {selectedMembers.map((member) => (
            <li
              key={member._id}
              className="inline-flex max-w-full items-center gap-1.5 rounded-[2px] border border-line bg-paper py-1 pl-1.5 pr-1 text-xs font-semibold text-ink"
            >
              <Avatar name={member.name} size="xs" />
              <span className="max-w-[12rem] truncate">{member.name}</span>
              <button
                type="button"
                onClick={() => removeMember(member._id)}
                disabled={disabled}
                aria-label={`Remove ${member.name}`}
                className="focus-ring inline-flex size-6 shrink-0 items-center justify-center rounded-[2px] text-muted transition-colors hover:bg-hover hover:text-ink disabled:pointer-events-none disabled:opacity-45"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <Input
        label="Search users"
        type="search"
        autoComplete="off"
        placeholder="Search by name or email"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        leadingIcon={<Search className="size-4" aria-hidden="true" />}
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={showPanel ? `${listboxId}-panel` : undefined}
        aria-autocomplete="list"
        aria-activedescendant={activeOptionId}
        aria-describedby={helpId}
        trailingAction={
          query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              disabled={disabled}
              aria-label="Clear member search"
              className="focus-ring inline-flex size-8 items-center justify-center rounded-[2px] text-muted transition-colors hover:bg-hover hover:text-ink disabled:pointer-events-none disabled:opacity-45"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : null
        }
      />

      {showPanel ? (
        <div
          id={`${listboxId}-panel`}
          className="overflow-hidden rounded-[2px] border border-line bg-paper"
        >
          {status === "loading" ? (
            <div
              role="status"
              className="flex items-center gap-2 px-3 py-3 text-xs text-muted"
            >
              <LoaderCircle
                className="size-4 animate-spin text-coral"
                aria-hidden="true"
              />
              <span>Searching users…</span>
            </div>
          ) : null}

          {status === "error" ? (
            <div
              role="alert"
              className="flex flex-col gap-2.5 px-3 py-3 text-xs leading-5 text-negative sm:flex-row sm:items-center sm:justify-between"
            >
              <span>{errorMessage}</span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setRetryCount((count) => count + 1)}
                leftIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
                className="shrink-0 self-start sm:self-auto"
              >
                Try again
              </Button>
            </div>
          ) : null}

          {status === "ready" && results.length === 0 ? (
            <div
              role="status"
              className="flex items-start gap-2.5 px-3 py-3 text-xs leading-5 text-muted"
            >
              <Users
                className="mt-0.5 size-4 shrink-0 text-muted"
                aria-hidden="true"
              />
              <p>
                No users found for “{normalizedQuery}”. Try a different name or
                email.
              </p>
            </div>
          ) : null}

          {status === "ready" && results.length > 0 ? (
            <ul
              id={listboxId}
              role="listbox"
              aria-label="Matching users"
              aria-multiselectable="true"
              className="m-0 max-h-56 list-none overflow-y-auto p-1"
            >
              {results.map((user, index) => {
                const isSelected = selectedIds.has(user._id);
                const isActive = index === activeIndex;

                return (
                  <li
                    key={user._id}
                    id={`${listboxId}-option-${index}`}
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => toggleMember(user)}
                    className={cn(
                      "flex cursor-pointer items-center gap-2.5 rounded-[2px] px-2.5 py-2 text-sm transition-colors",
                      isActive ? "bg-hover" : "bg-transparent",
                    )}
                  >
                    <Avatar name={user.name} size="xs" />
                    <span className="min-w-0 flex-1 truncate font-semibold text-ink">
                      {user.name}
                    </span>
                    {isSelected ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold uppercase tracking-[0.08em] text-coral">
                        <Check className="size-3.5" aria-hidden="true" />
                        Selected
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      ) : null}

      <p id={helpId} className="text-xs leading-5 text-muted">
        {helpText}
      </p>
    </div>
  );
}

export default MemberPicker;
