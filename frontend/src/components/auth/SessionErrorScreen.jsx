import { CloudOff, RefreshCw } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import Logo from "../common/Logo.jsx";
import Alert from "../ui/Alert.jsx";
import Button from "../ui/Button.jsx";

function SessionErrorScreen() {
  const { sessionError, retrySession } = useAuth();

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4 py-8">
      <div className="receipt-panel w-full max-w-md p-6 text-center sm:p-8">
        <div className="mb-5 flex justify-center">
          <Logo compact />
        </div>

        <span
          className="mx-auto mb-4 inline-flex size-12 items-center justify-center rounded-full border border-line bg-paper text-coral"
          aria-hidden="true"
        >
          <CloudOff className="size-5" strokeWidth={1.75} />
        </span>

        <h1 className="text-balance text-2xl font-extrabold leading-tight tracking-[-0.035em] text-ink">
          We couldn&apos;t verify your session.
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          The server may be unavailable. You have not been signed out — retry
          once the connection is back.
        </p>

        {sessionError ? (
          <Alert variant="error" className="mt-4 text-left">
            {sessionError}
          </Alert>
        ) : null}

        <Button
          type="button"
          size="lg"
          onClick={retrySession}
          leftIcon={<RefreshCw className="size-4" aria-hidden="true" />}
          className="mt-5 w-full"
        >
          Retry session check
        </Button>
      </div>
    </div>
  );
}

export default SessionErrorScreen;
