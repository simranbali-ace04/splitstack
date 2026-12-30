import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  Menu,
  ReceiptText,
  Scale,
  Users,
  X,
} from "lucide-react";
import HeroIllustration from "../components/landing/HeroIllustration.jsx";
import Barcode from "../components/common/Barcode.jsx";
import Logo from "../components/common/Logo.jsx";
import SSStamp from "../components/common/Stamp.jsx";
import PageContainer from "../components/layout/PageContainer.jsx";
import Badge from "../components/ui/Badge.jsx";
import ButtonLink from "../components/ui/ButtonLink.jsx";
import { getButtonClasses } from "../components/ui/Button.jsx";
import Divider from "../components/ui/Divider.jsx";
import ReceiptPanel from "../components/ui/ReceiptPanel.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const NAV_LINKS = [
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how-it-works" },
  { label: "About", href: "#about" },
];

const FEATURES = [
  {
    icon: Users,
    title: "Create groups",
    description:
      "Start a shared space for a trip, flat, or event and bring your people together.",
  },
  {
    icon: ReceiptText,
    title: "Add expenses",
    description:
      "Record who paid and split equally or with custom shares that add up.",
  },
  {
    icon: Scale,
    title: "See balances",
    description:
      "Clear, backend-calculated totals show exactly who owes whom in every group.",
  },
  {
    icon: ArrowLeftRight,
    title: "Settle up",
    description:
      "Review easy-to-follow settlement suggestions, then pay each other directly.",
  },
];

const STEPS = [
  {
    number: "01",
    title: "Create a group",
    description:
      "Add the people sharing the cost and keep every trip or household in one place.",
  },
  {
    number: "02",
    title: "Log the expense",
    description:
      "Note what was spent, who paid, and how the amount should be shared.",
  },
  {
    number: "03",
    title: "Review suggestions",
    description:
      "Open balances and suggested settlements. SplitStack never moves money or records payments.",
  },
];

function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return undefined;

    function handleKeyDown(event) {
      if (event.key === "Escape") setMenuOpen(false);
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-paper">
        <PageContainer className="flex h-20 items-center justify-between gap-4 py-4">
          <Link
            to="/"
            aria-label="SplitStack home"
            className="focus-ring inline-flex rounded-[2px]"
          >
            <Logo />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="focus-ring rounded-[2px] text-xs font-bold uppercase tracking-[0.1em] text-muted transition-colors hover:text-ink"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            {isAuthenticated ? (
              <ButtonLink to="/dashboard" size="sm" className="hidden sm:inline-flex">
                Open dashboard
              </ButtonLink>
            ) : (
              <>
                <Link
                  to="/login"
                  className="focus-ring hidden rounded-[2px] px-2 py-1 text-xs font-bold uppercase tracking-[0.08em] text-ink transition-colors hover:text-coral sm:inline-flex"
                >
                  Log in
                </Link>
                <ButtonLink to="/register" size="sm" className="hidden sm:inline-flex">
                  Get started
                </ButtonLink>
              </>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-controls="landing-mobile-nav"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="focus-ring inline-flex size-10 items-center justify-center rounded-[2px] border border-line bg-card text-ink transition-colors hover:bg-hover md:hidden"
            >
              {menuOpen ? (
                <X className="size-5" aria-hidden="true" />
              ) : (
                <Menu className="size-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </PageContainer>

        {menuOpen ? (
          <div
            id="landing-mobile-nav"
            className="border-t border-line bg-card md:hidden"
          >
            <nav
              aria-label="Mobile navigation"
              className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-4 sm:px-6"
            >
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={closeMenu}
                  className="focus-ring rounded-[2px] px-3 py-2.5 text-sm font-bold uppercase tracking-[0.08em] text-ink transition-colors hover:bg-hover"
                >
                  {link.label}
                </a>
              ))}

              <Divider variant="dashed" className="my-3" />

              {isAuthenticated ? (
                <ButtonLink
                  to="/dashboard"
                  onClick={closeMenu}
                  className="w-full"
                >
                  Open dashboard
                </ButtonLink>
              ) : (
                <div className="grid gap-2">
                  <ButtonLink
                    to="/login"
                    variant="secondary"
                    onClick={closeMenu}
                    className="w-full"
                  >
                    Log in
                  </ButtonLink>
                  <ButtonLink
                    to="/register"
                    onClick={closeMenu}
                    className="w-full"
                  >
                    Get started
                  </ButtonLink>
                </div>
              )}
            </nav>
          </div>
        ) : null}
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div
            className="paper-dots pointer-events-none absolute right-0 top-0 h-28 w-28 opacity-50"
            aria-hidden="true"
          />
          <PageContainer className="relative py-12 sm:py-16 lg:py-20">
            <div className="grid items-center gap-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12">
              <div>
                <div className="mb-5 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-muted">
                  <span className="h-1 w-6 bg-coral" aria-hidden="true" />
                  Shared expenses, settled simply
                </div>

                <h1 className="text-balance text-5xl font-extrabold leading-[0.98] tracking-[-0.055em] text-ink sm:text-6xl lg:text-7xl">
                  Split expenses.
                  <br />
                  <span className="text-coral">Not friendships.</span>
                </h1>

                <p className="mt-5 max-w-lg text-base leading-7 text-muted sm:text-lg">
                  Track shared expenses, settle up easily and keep every group
                  trip stress-free.
                </p>

                <div className="mt-7 flex flex-wrap gap-3">
                  <ButtonLink
                    to={isAuthenticated ? "/dashboard" : "/register"}
                    size="lg"
                    rightIcon={
                      <ArrowRight className="size-4" aria-hidden="true" />
                    }
                  >
                    {isAuthenticated ? "Open dashboard" : "Get started"}
                  </ButtonLink>
                  <a
                    href="#how-it-works"
                    className={getButtonClasses({ variant: "secondary", size: "lg" })}
                  >
                    Learn more
                  </a>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <Check
                      className="size-3.5 text-positive"
                      aria-hidden="true"
                    />
                    Real balances from your groups
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check
                      className="size-3.5 text-positive"
                      aria-hidden="true"
                    />
                    Suggestions only — no automatic payments
                  </span>
                </div>
              </div>

              <div className="relative">
                <HeroIllustration className="mx-auto w-full max-w-xl" />
              </div>
            </div>
          </PageContainer>
        </section>

        <section id="features" className="scroll-mt-24 border-y border-line bg-card">
          <PageContainer className="py-12 sm:py-14">
            <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="financial text-[10px] font-semibold uppercase tracking-[0.18em] text-coral">
                  Receipt essentials
                </p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-[-0.035em] text-ink sm:text-3xl">
                  Everything a shared tab needs.
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-6 text-muted">
                Simple tools for the group part of shared money — without the
                awkward reminders.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <article
                    key={feature.title}
                    className="receipt-panel receipt-panel-hover p-5"
                  >
                    <span
                      className="mb-4 inline-flex size-10 items-center justify-center rounded-full border border-line bg-paper text-coral"
                      aria-hidden="true"
                    >
                      <Icon className="size-4" strokeWidth={1.9} />
                    </span>
                    <h3 className="text-base font-extrabold tracking-tight text-ink">
                      {feature.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-6 text-muted">
                      {feature.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </PageContainer>
        </section>

        <section id="how-it-works" className="scroll-mt-24">
          <PageContainer className="py-12 sm:py-16">
            <div className="mb-7 max-w-xl">
              <p className="financial text-[10px] font-semibold uppercase tracking-[0.18em] text-coral">
                How it works
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-[-0.035em] text-ink sm:text-3xl">
                Three steps. No mental math.
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                SplitStack keeps the records. You and your group decide how to
                settle up outside the app.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {STEPS.map((step) => (
                <article
                  key={step.number}
                  className="receipt-panel p-5 sm:p-6"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="financial text-xs font-semibold tracking-[0.08em] text-coral">
                      {step.number}
                    </span>
                    <span
                      className="h-px flex-1 border-t border-dashed border-line"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mt-4 text-lg font-extrabold tracking-tight text-ink">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-6 text-muted">
                    {step.description}
                  </p>
                </article>
              ))}
            </div>
          </PageContainer>
        </section>

        <section id="about" className="scroll-mt-24 border-t border-line">
          <PageContainer className="py-12 sm:py-16">
            <div className="pb-4">
              <ReceiptPanel
                torn="both"
                className="grid gap-8 px-6 py-9 sm:px-10 sm:py-11 lg:grid-cols-[1fr_auto] lg:items-center"
              >
                <div>
                  <Badge variant="coral">About SplitStack</Badge>
                  <h2 className="mt-4 text-balance text-3xl font-extrabold leading-[1.05] tracking-[-0.04em] text-ink sm:text-4xl">
                    Warm paper for the
                    <br />
                    <span className="text-coral">shared tab.</span>
                  </h2>
                  <p className="mt-4 max-w-xl text-sm leading-6 text-muted">
                    Built for trips, flatmates, and everything in between.
                    SplitStack keeps balances readable like a receipt and
                    settlement suggestions honest and transparent.
                  </p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <ButtonLink
                      to={isAuthenticated ? "/dashboard" : "/register"}
                      rightIcon={
                        <ArrowRight className="size-4" aria-hidden="true" />
                      }
                    >
                      {isAuthenticated ? "Open dashboard" : "Create an account"}
                    </ButtonLink>
                    {!isAuthenticated ? (
                      <ButtonLink to="/login" variant="secondary">
                        Log in
                      </ButtonLink>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-6 lg:flex-col lg:items-end">
                  <div className="flex items-center gap-4">
                    <Barcode caption="SPLITSTACK / PAPER" />
                    <SSStamp size="lg" />
                  </div>
                </div>
              </ReceiptPanel>
            </div>
          </PageContainer>
        </section>
      </main>

      <footer className="border-t border-line">
        <PageContainer className="flex flex-col items-start justify-between gap-4 py-6 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <Logo compact />
            <span className="text-xs text-muted">
              Split expenses. Not friendships.
            </span>
          </div>
          <span className="financial text-[10px] uppercase tracking-[0.16em] text-muted">
            Track together. Split fair.
          </span>
        </PageContainer>
      </footer>
    </div>
  );
}

export default LandingPage;
