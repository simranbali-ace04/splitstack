import { Sparkles } from "lucide-react";
import ButtonLink from "../components/ui/ButtonLink.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";

function ComingSoonPage({ title, description }) {
  return (
    <div className="space-y-6">
      <header>
        <p className="financial text-[10px] font-semibold uppercase tracking-[0.18em] text-coral">
          SplitStack
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.04em] text-ink sm:text-4xl">
          {title}
        </h1>
      </header>

      <EmptyState
        icon={Sparkles}
        title={`${title} is coming soon`}
        description={description}
        action={
          <ButtonLink to="/dashboard" variant="secondary" size="sm">
            Back to dashboard
          </ButtonLink>
        }
      />
    </div>
  );
}

export default ComingSoonPage;
