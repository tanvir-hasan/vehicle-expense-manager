import Link from "next/link";
import { Wrench, ArrowUpRight } from "lucide-react";
import type { Reminder, Settings, Vehicle } from "@/lib/db/schema";
import { reminderStatus } from "@/lib/calculations";
import { dateText, distance } from "@/lib/utils";
import { ConfirmAction } from "./confirm-action";
export function ReminderList({
  reminders,
  vehicles,
  settings,
  compact = false,
}: {
  reminders: Reminder[];
  vehicles: Vehicle[];
  settings: Settings;
  compact?: boolean;
}) {
  return (
    <div className="reminder-list">
      {!reminders.length && (
        <div className="small-empty">
          <Wrench size={24} />
          <h3>Nothing on the horizon</h3>
          <p>Schedule maintenance to keep your next service in sight.</p>
          <Link href="/maintenance/new" className="text-link">
            Schedule maintenance →
          </Link>
        </div>
      )}
      {reminders.map((r) => {
        const v = vehicles.find((v) => v.id === r.vehicleId);
        const status = reminderStatus(
          r,
          v?.currentOdometerM ?? 0,
          settings.dueSoonDays,
          settings.dueSoonDistanceM,
        );
        return (
          <div className="reminder" key={r.id}>
            <span className="reminder-symbol">
              <Wrench size={17} />
            </span>
            <div className="reminder-info">
              <Link href={`/maintenance/${r.id}`}>
                <strong>{r.title}</strong>
              </Link>
              <small>
                {v?.name ?? "Vehicle"} ·{" "}
                {r.dueDate ? dateText(r.dueDate, settings.dateFormat) : "Mileage based"}
              </small>
              {r.dueOdometerM !== null && (
                <small>
                  {distance(r.dueOdometerM, settings.distanceUnit)} · last reading{" "}
                  {v?.currentOdometerDate}
                </small>
              )}
              <span className={`badge status-${status.toLowerCase().replace(" ", "-")}`}>
                {status}
              </span>
            </div>
            {!compact && (
              <div className="inline-actions">
                {!r.completedAt && (
                  <Link
                    className="text-link"
                    href={`/expenses/new?kind=maintenance&reminder=${r.id}`}
                  >
                    Log service <ArrowUpRight size={14} />
                  </Link>
                )}
                <ConfirmAction
                  action="deleteReminder"
                  id={r.id}
                  label="Remove"
                  description="Remove this reminder? Service history will be preserved."
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
