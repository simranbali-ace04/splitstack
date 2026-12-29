import { useCallback, useState } from "react";
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Info,
  Search,
  Sparkles,
} from "lucide-react";
import PageContainer from "../components/layout/PageContainer.jsx";
import Logo from "../components/common/Logo.jsx";
import SSStamp from "../components/common/Stamp.jsx";
import Barcode from "../components/common/Barcode.jsx";
import Avatar from "../components/ui/Avatar.jsx";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import Card from "../components/ui/Card.jsx";
import Divider from "../components/ui/Divider.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import Input from "../components/ui/Input.jsx";
import Modal from "../components/ui/Modal.jsx";
import ReceiptPanel from "../components/ui/ReceiptPanel.jsx";
import Skeleton from "../components/ui/Skeleton.jsx";
import Spinner from "../components/ui/Spinner.jsx";
import Tabs from "../components/ui/Tabs.jsx";

const PALETTE = [
  { name: "Background", token: "paper", hex: "#F4F0E8", text: "text-ink" },
  { name: "Card", token: "card", hex: "#FAF7F2", text: "text-ink" },
  { name: "Hover", token: "hover", hex: "#F0EAE1", text: "text-ink" },
  { name: "Primary text", token: "ink", hex: "#1C1917", text: "text-paper" },
  { name: "Secondary text", token: "muted", hex: "#78716C", text: "text-paper" },
  { name: "Coral", token: "coral", hex: "#D93829", text: "text-paper" },
  { name: "Positive", token: "positive", hex: "#15803D", text: "text-paper" },
  { name: "Negative", token: "negative", hex: "#DC2626", text: "text-paper" },
  { name: "Borders", token: "line", hex: "#D6CEBE", text: "text-ink" },
];

function PreviewSection({ number, title, description, children }) {
  return (
    <section className="border-t border-line pt-8 first:border-t-0 first:pt-0">
      <div className="mb-5 flex items-start gap-3">
        <span className="financial mt-0.5 text-xs font-semibold text-coral">
          {number}
        </span>
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-ink">
            {title}
          </h2>
          {description ? (
            <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      {children}
    </section>
  );
}

function DesignPreviewPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [activeTab, setActiveTab] = useState("expenses");
  const [modalOpen, setModalOpen] = useState(false);

  const closeModal = useCallback(() => {
    setModalOpen(false);
  }, []);

  const tabItems = [
    {
      id: "expenses",
      label: "Expenses",
      content: (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-4 border-b border-dashed border-line pb-3">
            <div>
              <p className="text-sm font-semibold text-ink">Tab panel content</p>
              <p className="mt-0.5 text-xs text-muted">
                Active tab styling and keyboard navigation are built in.
              </p>
            </div>
            <span className="financial text-sm font-semibold tabular-nums text-ink">
              ₹1,250.00
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-ink">Second row</p>
              <p className="mt-0.5 text-xs text-muted">
                Dotted and dashed dividers keep receipt rhythm.
              </p>
            </div>
            <span className="financial text-xs text-muted">24 May 2025</span>
          </div>
        </div>
      ),
    },
    {
      id: "balances",
      label: "Balances",
      count: 2,
      content: (
        <p className="text-sm leading-6 text-muted">
          Tab panels support icons, counts, and any content block.
        </p>
      ),
    },
    {
      id: "settlements",
      label: "Settlements",
      content: (
        <p className="text-sm leading-6 text-muted">
          Keep labels short so the tab row stays readable on mobile.
        </p>
      ),
    },
  ];

  return (
    <div className="relative min-h-screen overflow-hidden bg-paper text-ink">
      <div
        className="paper-dots pointer-events-none absolute right-0 top-0 h-28 w-28 opacity-60"
        aria-hidden="true"
      />

      <header className="border-b border-line bg-paper/95">
        <PageContainer className="flex flex-wrap items-center justify-between gap-4 py-4">
          <Logo />
          <div className="flex items-center gap-2">
            <Badge variant="coral">Phase 1</Badge>
            <Badge variant="neutral">Design foundation</Badge>
          </div>
        </PageContainer>
      </header>

      <PageContainer className="space-y-10 py-8 sm:py-10">
        <section className="grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-coral">
              <Sparkles className="size-3.5" aria-hidden="true" />
              Design system preview
            </div>
            <h1 className="text-balance text-4xl font-extrabold leading-[1.05] tracking-[-0.045em] text-ink sm:text-5xl">
              Receipt paper,
              <br />
              <span className="text-coral">sharp little details.</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-muted sm:text-base">
              Temporary visual verification page for SplitStack&apos;s tokens,
              typography, controls, and receipt-inspired primitives. No live
              data or API calls.
            </p>
          </div>

          <div className="flex items-center gap-5 md:pb-1">
            <Barcode caption="SPLITSTACK / 01" />
            <SSStamp size="lg" />
          </div>
        </section>

        <PreviewSection
          number="01"
          title="Typography"
          description="Plus Jakarta Sans sets the voice; JetBrains Mono makes money and receipt details easy to scan. Specimen values below are for visual testing only."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="space-y-5 p-5 sm:p-6">
              <div>
                <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                  Display — Plus Jakarta Sans
                </p>
                <p className="text-balance text-3xl font-extrabold leading-tight tracking-[-0.04em] text-ink">
                  Split expenses. Not friendships.
                </p>
              </div>
              <Divider variant="dashed" />
              <div>
                <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                  Heading / body
                </p>
                <h3 className="text-lg font-bold tracking-tight text-ink">
                  Group heading
                </h3>
                <p className="mt-1 max-w-md text-sm leading-6 text-muted">
                  Body copy stays compact and clear on warm paper surfaces, with
                  comfortable line height for longer descriptions.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Badge variant="positive">Positive</Badge>
                <span className="text-xs text-muted">Label / caption</span>
                <span className="financial text-[11px] uppercase tracking-[0.12em] text-muted">
                  RECEIPT 0042
                </span>
              </div>
            </Card>

            <Card className="space-y-5 p-5 sm:p-6">
              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                  Financial — JetBrains Mono
                </p>
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-sm text-muted">Amount owed</span>
                    <span className="financial text-2xl font-bold tabular-nums text-positive">
                      +₹1,250.00
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-sm text-muted">Amount due</span>
                    <span className="financial text-2xl font-bold tabular-nums text-negative">
                      −₹320.00
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-sm text-muted">Total</span>
                    <span className="financial text-lg font-bold tabular-nums text-ink">
                      ₹1,250.00
                    </span>
                  </div>
                </div>
              </div>
              <Divider variant="dotted" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="financial text-xs tabular-nums text-muted">
                  24 May 2025
                </span>
                <span className="financial text-xs tabular-nums text-muted">
                  TXN 0001
                </span>
                <Badge variant="neutral">Tabular numerals</Badge>
              </div>
            </Card>
          </div>
        </PreviewSection>

        <PreviewSection
          number="02"
          title="Color palette"
          description="Warm paper tones, ink text, coral actions, and two clear balance colors."
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {PALETTE.map((swatch) => (
              <div
                key={swatch.token}
                className="receipt-panel overflow-hidden"
              >
                <div
                  className={`flex h-20 items-end justify-between border-b border-line p-2.5 ${swatch.text}`}
                  style={{ backgroundColor: swatch.hex }}
                >
                  <span className="text-[10px] font-bold uppercase tracking-[0.08em]">
                    {swatch.name}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                  <code className="financial text-[10px] text-muted">
                    {swatch.hex}
                  </code>
                  <span className="financial text-[10px] font-medium text-ink">
                    {swatch.token}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </PreviewSection>

        <PreviewSection
          number="03"
          title="Buttons & inputs"
          description="Flat borders, restrained press states, visible focus rings, and clear validation messaging."
        >
          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="space-y-5 p-5 sm:p-6">
              <div>
                <h3 className="mb-3 text-sm font-bold uppercase tracking-[0.08em] text-ink">
                  Buttons
                </h3>
                <div className="flex flex-wrap items-center gap-3">
                  <Button rightIcon={<ArrowRight className="size-4" aria-hidden="true" />}>
                    Primary
                  </Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="subtle">Subtle</Button>
                  <Button variant="ghost">Ghost</Button>
                  <Button variant="danger">Danger</Button>
                </div>
              </div>
              <Divider variant="dashed" />
              <div className="flex flex-wrap items-center gap-3">
                <Button size="sm">Small</Button>
                <Button size="md">Medium</Button>
                <Button size="lg">Large</Button>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button loading loadingLabel="Working">
                  Submit
                </Button>
                <Button disabled>Disabled</Button>
                <Button
                  variant="secondary"
                  leftIcon={<Check className="size-4" aria-hidden="true" />}
                >
                  Confirmed
                </Button>
              </div>
            </Card>

            <Card className="space-y-5 p-5 sm:p-6">
              <div>
                <h3 className="mb-3 text-sm font-bold uppercase tracking-[0.08em] text-ink">
                  Inputs
                </h3>
                <div className="space-y-4">
                  <Input
                    label="Search"
                    placeholder="Search groups"
                    leadingIcon={<Search className="size-4" aria-hidden="true" />}
                  />
                  <Input
                    label="Password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter a password"
                    hint="Use the eye control to reveal or hide input."
                    trailingAction={
                      <button
                        type="button"
                        onClick={() => setShowPassword((visible) => !visible)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="focus-ring inline-flex size-8 items-center justify-center rounded-[2px] text-muted hover:bg-hover hover:text-ink"
                      >
                        {showPassword ? (
                          <EyeOff className="size-4" aria-hidden="true" />
                        ) : (
                          <Eye className="size-4" aria-hidden="true" />
                        )}
                      </button>
                    }
                  />
                  <Input
                    label="Amount"
                    placeholder="0.00"
                    defaultValue="1250.00"
                    error="Enter a valid amount to continue."
                    leadingIcon={<span className="financial text-sm">₹</span>}
                  />
                  <Input
                    label="Disabled input"
                    placeholder="Not editable"
                    disabled
                  />
                </div>
              </div>
              <div className="flex items-start gap-2 rounded-[2px] border border-line bg-paper px-3 py-2.5 text-xs leading-5 text-muted">
                <Info className="mt-0.5 size-4 shrink-0 text-coral" aria-hidden="true" />
                Helper text and validation states use restrained ink and coral.
              </div>
            </Card>
          </div>
        </PreviewSection>

        <PreviewSection
          number="04"
          title="Receipt panels"
          description="Paper surfaces with tin borders, tear-off edges, dotted rules, stamps, and barcode details."
        >
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="pb-4">
              <ReceiptPanel torn="both" className="p-5 sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="coral">Receipt panel</Badge>
                      <span className="financial text-[10px] text-muted">
                        #001
                      </span>
                    </div>
                    <h3 className="mt-3 text-lg font-extrabold tracking-tight text-ink">
                      Paper surface
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-muted">
                      Visual specimen only — no live financial records.
                    </p>
                  </div>
                  <SSStamp size="sm" />
                </div>

                <Divider variant="dashed" label="Summary" className="my-5" />

                <dl className="space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-muted">Line item</dt>
                    <dd className="financial tabular-nums text-ink">₹800.00</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-muted">Line item</dt>
                    <dd className="financial tabular-nums text-ink">₹450.00</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-t border-ink pt-3">
                    <dt className="font-bold text-ink">Total</dt>
                    <dd className="financial text-xl font-bold tabular-nums text-ink">
                      ₹1,250.00
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex items-end justify-between gap-4">
                  <Barcode className="scale-90 origin-bottom-left" />
                  <span className="financial text-[9px] uppercase tracking-[0.16em] text-muted">
                    Keep track. Split fair.
                  </span>
                </div>
              </ReceiptPanel>
            </div>

            <div className="space-y-5">
              <Card className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold tracking-tight text-ink">
                      Standard card
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-muted">
                      Understated border, paper fill, and small shadow.
                    </p>
                  </div>
                  <Badge variant="positive">Paid</Badge>
                </div>
                <Divider variant="dotted" className="my-4" />
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-[2px] border border-line bg-paper p-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                      Upper label
                    </p>
                    <p className="financial mt-1 text-lg font-bold tabular-nums text-ink">
                      ₹0.00
                    </p>
                  </div>
                  <div className="rounded-[2px] border border-line bg-hover p-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                      Hover surface
                    </p>
                    <p className="financial mt-1 text-lg font-bold tabular-nums text-positive">
                      +₹850.00
                    </p>
                  </div>
                </div>
              </Card>

              <Card className="receipt-panel-hover p-5 sm:p-6">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Avatar name="Split Stack" />
                    <div>
                      <p className="text-sm font-bold text-ink">Avatar & badge sample</p>
                      <p className="text-xs text-muted">Initial-based avatar</p>
                    </div>
                  </div>
                  <Badge variant="coral">Admin</Badge>
                </div>
              </Card>
            </div>
          </div>
        </PreviewSection>

        <PreviewSection
          number="05"
          title="Badges, avatars & dividers"
          description="Compact status labels, initials-based members, and receipt rhythm."
        >
          <Card className="space-y-6 p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="neutral">Neutral</Badge>
              <Badge variant="coral">Coral</Badge>
              <Badge variant="positive">Positive</Badge>
              <Badge variant="negative">Negative</Badge>
              <Badge variant="ink">Ink</Badge>
              <Badge variant="neutral" size="sm">
                Small
              </Badge>
            </div>

            <div className="flex flex-wrap items-end gap-5">
              <div className="flex items-center gap-2.5">
                <Avatar name="Split Stack" size="xs" />
                <Avatar name="Split Stack" size="sm" />
                <Avatar name="Demo User" size="md" />
                <Avatar name="Receipt Panel" size="lg" />
              </div>
              <p className="text-xs text-muted">
                Sizes: xs · sm · md · lg
              </p>
            </div>

            <div className="space-y-3">
              <Divider variant="solid" />
              <Divider variant="dashed" />
              <Divider variant="dotted" />
              <Divider variant="dashed" label="Dashed label" />
              <Divider variant="dotted" label="Dotted label" />
            </div>
          </Card>
        </PreviewSection>

        <PreviewSection
          number="06"
          title="Tabs, modal & states"
          description="Interactive primitives with keyboard support, loading feedback, and empty-state guidance."
        >
          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="p-5 sm:p-6">
              <h3 className="mb-4 text-sm font-bold uppercase tracking-[0.08em] text-ink">
                Tabs
              </h3>
              <Tabs
                items={tabItems}
                value={activeTab}
                onChange={setActiveTab}
                ariaLabel="Design preview tabs"
              />
            </Card>

            <Card className="flex flex-col justify-between gap-5 p-5 sm:p-6">
              <div>
                <h3 className="mb-2 text-sm font-bold uppercase tracking-[0.08em] text-ink">
                  Modal
                </h3>
                <p className="text-xs leading-5 text-muted">
                  Focus-trapped dialog with Escape and backdrop dismissal.
                </p>
              </div>
              <div>
                <Button variant="secondary" onClick={() => setModalOpen(true)}>
                  Open modal preview
                </Button>
              </div>
            </Card>
          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-3">
            <Card className="flex flex-col items-center justify-center gap-4 p-6">
              <h3 className="text-sm font-bold uppercase tracking-[0.08em] text-ink">
                Loading
              </h3>
              <div className="flex items-center gap-5">
                <Spinner size="sm" />
                <Spinner size="md" />
                <Spinner size="lg" />
              </div>
              <p className="text-xs text-muted">Spinner states</p>
            </Card>

            <Card className="space-y-3 p-6">
              <h3 className="text-sm font-bold uppercase tracking-[0.08em] text-ink">
                Skeleton
              </h3>
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
              <Skeleton className="h-9 w-full" />
            </Card>

            <EmptyState
              title="Nothing here yet"
              description="Empty states pair a small icon with one clear next step."
              action={
                <Button size="sm" variant="secondary">
                  Example action
                </Button>
              }
            />
          </div>
        </PreviewSection>
      </PageContainer>

      <footer className="border-t border-line">
        <PageContainer className="flex flex-col items-start justify-between gap-4 py-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <Logo compact />
            <span className="text-xs text-muted">
              Phase 1 · Design foundation preview
            </span>
          </div>
          <span className="financial text-[10px] uppercase tracking-[0.16em] text-muted">
            Track together. Split fair.
          </span>
        </PageContainer>
      </footer>

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title="Receipt preview"
        description="Accessible dialog shell for confirmations and compact forms."
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={closeModal}>
              Cancel
            </Button>
            <Button size="sm" onClick={closeModal}>
              Close preview
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4 rounded-[2px] border border-dashed border-line bg-paper p-4">
            <div>
              <p className="text-sm font-bold text-ink">Paper modal surface</p>
              <p className="mt-1 text-xs text-muted">
                Thin border, warm background, small shadow.
              </p>
            </div>
            <SSStamp size="sm" />
          </div>
          <Input
            label="Example field"
            placeholder="Type here"
            data-autofocus="true"
          />
          <Divider variant="dotted" />
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs text-muted">Muted receipt detail</span>
            <span className="financial text-sm font-semibold tabular-nums text-ink">
              ₹1,250.00
            </span>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default DesignPreviewPage;
