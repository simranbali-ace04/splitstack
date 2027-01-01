import { Eye, Plus, ReceiptText, RefreshCw } from "lucide-react";
import Alert from "../ui/Alert.jsx";
import Badge from "../ui/Badge.jsx";
import Button from "../ui/Button.jsx";
import Divider from "../ui/Divider.jsx";
import ReceiptPanel from "../ui/ReceiptPanel.jsx";
import { formatINR } from "../../utils/formatCurrency.js";
import {
  getUserDisplayName,
  resolveDirectoryUser,
} from "../../utils/groupUtils.js";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function formatDate(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return dateFormatter.format(date);
}

function ExpensesPanel({
  expenses,
  directory,
  error,
  onRetry,
  onAddExpense,
  onViewExpense,
}) {
  return (
    <ReceiptPanel torn="bottom" className="p-5 sm:p-6 sm:pb-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="financial text-[10px] font-semibold uppercase tracking-[0.16em] text-coral">
            Receipt line items
          </p>
          <h2 className="mt-0.5 text-lg font-extrabold tracking-tight text-ink">
            Expenses
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!error ? (
            <Badge variant="neutral">
              {expenses.length} {expenses.length === 1 ? "expense" : "expenses"}
            </Badge>
          ) : null}
          <Button
            type="button"
            size="sm"
            onClick={onAddExpense}
            leftIcon={<Plus className="size-3.5" aria-hidden="true" />}
          >
            Add expense
          </Button>
        </div>
      </div>

      <Divider variant="dashed" className="my-4" />

      {error ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error || "Unable to load this section."}</span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onRetry}
              leftIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
            >
              Try again
            </Button>
          </div>
        </Alert>
      ) : expenses.length === 0 ? (
        <div className="flex flex-col items-center px-4 py-8 text-center">
          <span
            className="mb-4 inline-flex size-12 items-center justify-center rounded-full border border-line bg-paper text-muted"
            aria-hidden="true"
          >
            <ReceiptText className="size-5" strokeWidth={1.75} />
          </span>
          <h3 className="text-base font-bold tracking-tight text-ink">
            No expenses yet
          </h3>
          <p className="mt-1.5 max-w-xs text-sm leading-6 text-muted">
            Expenses recorded for this group will appear here with the payer
            and split details. Use Add expense to record the first one.
          </p>
        </div>
      ) : (
        <ul>
          {expenses.map((expense) => {
            const payer = resolveDirectoryUser(directory, expense.paidBy);
            const splitCount = Array.isArray(expense.splitAmong)
              ? expense.splitAmong.length
              : 0;

            return (
              <li
                key={String(expense._id)}
                className="border-b border-dashed border-line py-4 first:pt-0 last:border-b-0 last:pb-0"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="break-words text-sm font-bold text-ink">
                      {expense.description || "Untitled expense"}
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-muted">
                      Paid by{" "}
                      <span className="font-semibold text-ink">
                        {getUserDisplayName(payer)}
                      </span>
                      {" · "}
                      {formatDate(expense.createdAt)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="financial text-base font-bold tabular-nums text-ink">
                      {formatINR(expense.amount)}
                    </p>
                    <Badge variant="neutral" size="sm" className="mt-1.5">
                      {expense.splitType === "unequal"
                        ? "Unequal split"
                        : "Equal split"}
                    </Badge>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs leading-5 text-muted">
                    Split among {splitCount}{" "}
                    {splitCount === 1 ? "person" : "people"}
                  </p>
                  <Button
                    type="button"
                    variant="subtle"
                    size="sm"
                    onClick={() => onViewExpense(expense)}
                    leftIcon={<Eye className="size-3.5" aria-hidden="true" />}
                  >
                    View details
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </ReceiptPanel>
  );
}

export default ExpensesPanel;
