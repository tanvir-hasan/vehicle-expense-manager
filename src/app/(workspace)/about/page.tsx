import { withWorkspacePage } from "@/lib/workspace-page";
import { CarFront } from "lucide-react";
import { PageHeader } from "@/components/shared";
import { Card } from "@/components/ui/card";
function About() {
  return (
    <>
      <PageHeader title="About" description="A simple home for the details behind every journey." />
      <Card className="about-card">
        <span className="brand-symbol">
          <CarFront size={32} />
        </span>
        <h2>Vehicle Expense Manager</h2>
        <span className="badge neutral">Version 0.1.0</span>
        <p>
          Track the cost of owning your vehicles, understand your fuel habits, and keep maintenance
          in sight. Built for personal use, with your records stored on your computer.
        </p>
        <div className="about-values">
          <span>Local accounts</span>
          <span>Local SQLite</span>
          <span>Offline everyday use</span>
        </div>
        <hr />
        <h3>Built with</h3>
        <p>
          Next.js · React · TypeScript · Tailwind CSS · shadcn/ui patterns · Lucide · Drizzle ORM ·
          SQLite · Recharts · React Hook Form · Zod · TanStack Table · Sonner · date-fns
        </p>
        <h3>Developer information</h3>
        <p>A personal software project. Developer attribution can be added by the project owner.</p>
        <small>
          © {new Date().getFullYear()} Vehicle Expense Manager. Personal workspace edition.
        </small>
        <p className="hint">
          Runs as a local web application with a Node server and browser. Native Windows packaging
          is a future step.
        </p>
      </Card>
    </>
  );
}

export default withWorkspacePage(About);
