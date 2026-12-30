import { Link } from "react-router-dom";
import Barcode from "../common/Barcode.jsx";
import Logo from "../common/Logo.jsx";
import SSStamp from "../common/Stamp.jsx";
import Badge from "../ui/Badge.jsx";
import Divider from "../ui/Divider.jsx";
import ReceiptPanel from "../ui/ReceiptPanel.jsx";

function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-paper text-ink">
      <div
        className="paper-dots pointer-events-none absolute right-0 top-0 h-32 w-32 opacity-60"
        aria-hidden="true"
      />

      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-5 sm:px-6 sm:py-6">
        <header className="flex items-center justify-between gap-4">
          <Link
            to="/"
            aria-label="SplitStack home"
            className="focus-ring inline-flex rounded-[2px]"
          >
            <Logo />
          </Link>
          <Badge variant="neutral">Shared expenses</Badge>
        </header>

        <main className="flex flex-1 items-center justify-center py-8">
          <ReceiptPanel torn="both" className="w-full max-w-md p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-balance text-3xl font-extrabold leading-[1.05] tracking-[-0.04em] text-ink sm:text-4xl">
                  {title}
                </h1>
                {subtitle ? (
                  <p className="mt-2 text-sm leading-6 text-muted">{subtitle}</p>
                ) : null}
              </div>
              <SSStamp size="sm" className="mt-1 hidden sm:inline-grid" />
            </div>

            <Divider variant="dashed" className="my-5" />
            {children}
          </ReceiptPanel>
        </main>

        <footer className="flex flex-wrap items-end justify-between gap-3 text-[10px] uppercase tracking-[0.16em] text-muted">
          <span>Track together. Split fair.</span>
          <Barcode caption="SPLITSTACK" className="scale-75 origin-bottom-right" />
        </footer>
      </div>
    </div>
  );
}

export default AuthLayout;
