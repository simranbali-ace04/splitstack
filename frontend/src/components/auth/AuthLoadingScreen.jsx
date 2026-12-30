import Logo from "../common/Logo.jsx";
import Spinner from "../ui/Spinner.jsx";

function AuthLoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <div className="receipt-panel w-full max-w-sm p-6 text-center">
        <div className="mb-5 flex justify-center">
          <Logo compact />
        </div>
        <Spinner label="Checking your session" />
        <p className="mt-3 text-sm text-muted">Checking your session…</p>
      </div>
    </div>
  );
}

export default AuthLoadingScreen;
