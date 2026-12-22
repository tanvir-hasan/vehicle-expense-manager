import type { Category, Vehicle } from "@/lib/db/schema";
import type { Filters } from "@/lib/services";
import { Button } from "./ui/button";
export function FiltersBar({
  vehicles,
  categories,
  filters,
  search = false,
  grouping = false,
  groupFilter = false,
}: {
  vehicles: Vehicle[];
  categories?: Category[];
  filters: Filters & { preset?: string; grouping?: string };
  search?: boolean;
  grouping?: boolean;
  groupFilter?: boolean;
}) {
  return (
    <form className="filter-bar" method="get">
      <label>
        <span>Vehicle</span>
        <select name="vehicle" defaultValue={filters.vehicle ?? ""}>
          <option value="">All vehicles</option>
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
              {v.archivedAt ? " (archived)" : ""}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Period</span>
        <select name="preset" defaultValue={filters.preset ?? "all"}>
          {[
            ["all", "All time"],
            ["month", "This month"],
            ["lastMonth", "Last month"],
            ["3months", "Last 3 months"],
            ["6months", "Last 6 months"],
            ["year", "This year"],
            ["previousYear", "Previous year"],
            ["custom", "Custom dates"],
          ].map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>From (custom)</span>
        <input name="from" type="date" defaultValue={filters.from} />
      </label>
      <label>
        <span>To (custom)</span>
        <input name="to" type="date" defaultValue={filters.to} />
      </label>
      {categories && (
        <label>
          <span>Category</span>
          <select name="category" defaultValue={filters.category ?? ""}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option value={c.id} key={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {groupFilter && <label><span>Expense group</span><select name="group" defaultValue={filters.group??""}><option value="">All spending</option><option value="fuel">Fuel & energy</option><option value="maintenance">Maintenance</option><option value="other">Other expenses</option></select></label>}
      {grouping && (
        <label>
          <span>Group by</span>
          <select name="grouping" defaultValue={filters.grouping ?? "monthly"}>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
            <option value="yearly">Yearly</option>
          </select>
        </label>
      )}
      {search && (
        <label className="search-filter">
          <span>Search</span>
          <input name="q" placeholder="Expense or vehicle…" defaultValue={filters.q} />
        </label>
      )}
      <Button type="submit" variant="outline" size="sm">
        Apply filters
      </Button>
    </form>
  );
}
