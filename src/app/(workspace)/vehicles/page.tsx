import { withWorkspacePage } from "@/lib/workspace-page";
import Link from "next/link";
import { CarFront, ArrowUpRight } from "lucide-react";
import { workspace, ledger, totals } from "@/lib/services";
import { PageHeader, AddButton, Empty } from "@/components/shared";
import { Card } from "@/components/ui/card";
import { ConfirmAction } from "@/components/confirm-action";
import { distance, money } from "@/lib/utils";
import { getDb } from "@/lib/db";
import { attachments } from "@/lib/db/schema";
async function Vehicles({
  searchParams,
}: {
  searchParams: Promise<{ archived?: string }>;
}) {
  const w = workspace();
  const showArchived = (await searchParams).archived === "true";
  const list = w.vehicles.filter((v) => (showArchived ? !!v.archivedAt : !v.archivedAt));
  const rows = ledger();
  const images = getDb().select().from(attachments).all();
  return (
    <>
      <PageHeader
        title="Vehicles"
        description="Every vehicle has a story. Keep yours together."
        action={<AddButton href="/vehicles/new" label="Add vehicle" />}
      />
      <div className="tabs">
        <Link className={!showArchived ? "selected" : ""} href="/vehicles">
          Active vehicles ({w.vehicles.filter((v) => !v.archivedAt).length})
        </Link>
        <Link className={showArchived ? "selected" : ""} href="/vehicles?archived=true">
          Archived ({w.vehicles.filter((v) => v.archivedAt).length})
        </Link>
      </div>
      {!w.vehicles.length ? (
        <Empty />
      ) : !list.length ? (
        <Empty
          title="No vehicles in this view"
          description="Archived vehicles keep their expenses and can be restored at any time."
        />
      ) : (
        <div className="vehicle-grid">
          {list.map((v) => {
            const image = images.find((a) => a.vehicleId === v.id);
            return (
              <Card className="vehicle-card" key={v.id}>
                <div className="vehicle-card-top">
                  <span className="vehicle-symbol large">
                    {image ? (
                      // Private local uploads are served directly; keep the existing thumbnail sizing.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/attachments/${image.id}`} alt={v.name} />
                    ) : (
                      <CarFront size={32} />
                    )}
                  </span>
                  <span className="badge neutral">{v.type}</span>
                </div>
                <Link href={`/vehicles/${v.id}`}>
                  <h2>
                    {v.name}
                    <ArrowUpRight size={18} />
                  </h2>
                </Link>
                <p>{[v.manufacturer, v.model, v.year].filter(Boolean).join(" ") || v.fuelType}</p>
                <div className="registration">{v.registration ?? "Registration not added"}</div>
                <div className="vehicle-metrics">
                  <div>
                    <small>Current odometer</small>
                    <strong>{distance(v.currentOdometerM, w.settings.distanceUnit)}</strong>
                  </div>
                  <div>
                    <small>Total expenses</small>
                    <strong>
                      {money(
                        totals(rows.filter((r) => r.vehicle.id === v.id)).total,
                        w.settings.currency,
                        w.settings.exponent,
                      )}
                    </strong>
                  </div>
                </div>
                <div className="vehicle-card-actions">
                  <Link className="text-link" href={`/vehicles/${v.id}`}>
                    View vehicle →
                  </Link>
                  <ConfirmAction
                    action={v.archivedAt ? "restore" : "archive"}
                    id={v.id}
                    label={v.archivedAt ? "Restore" : "Archive"}
                  />
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}

export default withWorkspacePage(Vehicles);
