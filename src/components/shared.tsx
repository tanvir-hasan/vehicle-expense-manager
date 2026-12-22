import Link from "next/link";
import { CarFront, ArrowRight, Plus, Wallet, Fuel, Wrench, Ellipsis } from "lucide-react";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { money } from "@/lib/utils";
import type { Settings } from "@/lib/db/schema";
export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <div className="eyebrow">YOUR VEHICLES, IN FOCUS</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </header>
  );
}
export function AddButton({
  href = "/expenses/new",
  label = "Add expense",
}: {
  href?: string;
  label?: string;
}) {
  return (
    <Button asChild>
      <Link href={href}>
        <Plus size={17} />
        {label}
      </Link>
    </Button>
  );
}
export function Empty({
  title = "A fresh start for your vehicles",
  description = "Add your first vehicle to start tracking expenses, fuel, and maintenance. Everything stays on this computer.",
  href = "/vehicles/new",
  label = "Add Your First Vehicle",
}: {
  title?: string;
  description?: string;
  href?: string;
  label?: string;
}) {
  return (
    <Card className="empty-state">
      <div className="empty-icon">
        <CarFront size={32} />
      </div>
      <span className="eyebrow">A LITTLE ORGANIZATION. A CLEARER PICTURE.</span>
      <h2>{title}</h2>
      <p>{description}</p>
      <Button asChild>
        <Link href={href}>
          <Plus size={17} />
          {label}
          <ArrowRight size={16} />
        </Link>
      </Button>
      <small>Local storage · Separate workspaces · Your data stays yours</small>
    </Card>
  );
}
export function SummaryCards({
  totals,
  settings,
}: {
  totals: { total: number; fuel: number; maintenance: number; other: number };
  settings: Settings;
}) {
  return (
    <div className="stats-grid">
      {[
        ["Total expenses", totals.total, Wallet, "blue"],
        ["Fuel expenses", totals.fuel, Fuel, "green"],
        ["Maintenance", totals.maintenance, Wrench, "purple"],
        ["Other expenses", totals.other, Ellipsis, "amber"],
      ].map(([label, amount, Icon, tone]) => {
        const Symbol = Icon as typeof Wallet;
        return (
          <Card className="stat" key={String(label)}>
            <div className={`stat-icon ${tone}`}>
              <Symbol size={21} />
            </div>
            <div>
              <p>{String(label)}</p>
              <strong>{money(Number(amount), settings.currency, settings.exponent)}</strong>
              <small>Selected period</small>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
