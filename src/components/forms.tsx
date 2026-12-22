"use client";
import { useEffect, useState } from "react";
import { FormProvider, useForm, useFormContext } from "react-hook-form";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { useTheme } from "next-themes";
import {
  saveVehicle,
  saveExpense,
  saveReminder,
  saveSettings,
  saveCategory,
  saveTemplate,
  type ActionResult,
} from "@/app/actions";
import type { Category, Settings, Vehicle, Reminder, RecurringTemplate } from "@/lib/db/schema";
import type { LedgerRow } from "@/lib/services";
import { today, decimal, fuelAmount } from "@/lib/calculations";
import { vehicleTypes, powertrains, payments } from "@/lib/validation";
import { money } from "@/lib/utils";
import { Button } from "./ui/button";
type Option = string | { value: string; label: string };
function Field({
  name,
  label,
  options,
  area = false,
  hint,
  ...props
}: {
  name: string;
  label: string;
  options?: Option[];
  area?: boolean;
  hint?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const {
    register,
    formState: { errors },
  } = useFormContext();
  const error = errors[name]?.message;
  return (
    <div className={`field ${area ? "field-wide" : ""}`}>
      <label htmlFor={name}>
        {label}
        {props.required && <span className="required"> *</span>}
      </label>
      {options ? (
        <select
          id={name}
          className="input"
          required={props.required}
          aria-invalid={!!error}
          aria-describedby={`${name}-hint`}
          {...register(name)}
        >
          {options.map((o) => (
            <option
              key={typeof o === "string" ? o : o.value}
              value={typeof o === "string" ? o : o.value}
            >
              {typeof o === "string" ? o : o.label}
            </option>
          ))}
        </select>
      ) : area ? (
        <textarea
          id={name}
          className="input"
          rows={3}
          aria-invalid={!!error}
          aria-describedby={`${name}-hint`}
          {...register(name)}
        />
      ) : (
        <input
          id={name}
          className="input"
          aria-invalid={!!error}
          aria-describedby={`${name}-hint`}
          {...props}
          {...register(name)}
        />
      )}
      <small id={`${name}-hint`} className={error ? "field-error" : ""}>
        {error ? String(error) : hint}
      </small>
    </div>
  );
}
function Hidden({ name, value }: { name: string; value: string | number }) {
  return <input type="hidden" name={name} value={value} />;
}
function Form({
  children,
  action,
  defaults,
  redirectTo,
  submit = "Save",
  onSaved,
}: {
  children: React.ReactNode;
  action: (data: FormData) => Promise<ActionResult>;
  defaults: Record<string, unknown>;
  redirectTo?: string;
  submit?: string;
  onSaved?: (data: FormData) => void;
}) {
  const methods = useForm({ defaultValues: defaults });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  return (
    <FormProvider {...methods}>
      <form
        className="form-card card"
        onSubmit={(event) => {
          // Capture before RHF's asynchronous validation; currentTarget is transient.
          const form = event.currentTarget;
          void methods.handleSubmit(async () => {
            setPending(true);
            setError("");
            try {
              const submitted = new FormData(form);
              const result = await action(submitted);
              if (!result.ok) {
                setError(result.message);
                Object.entries(result.errors ?? {}).forEach(([field, messages]) =>
                  methods.setError(field, { message: messages[0] }),
                );
                toast.error(result.message);
              } else {
                toast.success(result.message);
                onSaved?.(submitted);
                if (redirectTo)
                  router.push(
                    redirectTo === "vehicle"
                      ? `/vehicles/${result.id}`
                      : redirectTo === "expense"
                        ? `/expenses/${result.id}`
                        : redirectTo,
                  );
                router.refresh();
              }
            } catch {
              setError("The request failed. Your input is preserved. Please retry.");
            } finally {
              setPending(false);
            }
          })(event);
        }}
      >
        {error && (
          <div className="error-banner" role="alert">
            {error}
          </div>
        )}
        {children}
        <div className="form-actions">
          <Button asChild variant="outline">
            <Link
              href={
                redirectTo === "vehicle"
                  ? "/vehicles"
                  : redirectTo === "expense"
                    ? "/history"
                    : (redirectTo ?? "/dashboard")
              }
            >
              Cancel
            </Link>
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : submit}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
const odometerValue = (m: number | null | undefined, unit: string) =>
  m === null || m === undefined
    ? ""
    : (m / (unit === "mi" ? 1609.344 : 1000)).toFixed(3).replace(/\.?0+$/, "");
export function VehicleForm({ vehicle, settings }: { vehicle?: Vehicle; settings: Settings }) {
  const v = vehicle;
  return (
    <Form
      action={saveVehicle}
      redirectTo="vehicle"
      defaults={{
        ...v,
        name: v?.name ?? "",
        type: v?.type ?? "Car",
        manufacturer: v?.manufacturer ?? "",
        model: v?.model ?? "",
        year: v?.year ?? "",
        registration: v?.registration ?? "",
        registrationDate: v?.registrationDate ?? "",
        purchaseDate: v?.purchaseDate ?? "",
        purchasePrice:
          v?.purchasePriceMinor !== null && v?.purchasePriceMinor !== undefined
            ? (v.purchasePriceMinor / 10 ** settings.exponent).toFixed(settings.exponent)
            : "",
        fuelType: v?.fuelType ?? "Petrol",
        engineCc: v?.engineCc ?? "",
        odometer: odometerValue(v?.currentOdometerM, settings.distanceUnit) || "0",
        baselineDate: v?.baselineDate ?? today(),
        currentOdometerDate: v?.currentOdometerDate ?? today(),
        notes: v?.notes ?? "",
      }}
    >
      <Hidden name="id" value={v?.id ?? ""} />
      <Hidden name="revision" value={v?.revision ?? 0} />
      <div className="form-section">
        <h2>Vehicle details</h2>
        <p>A few details to make this vehicle your own.</p>
        <div className="form-grid">
          <Field name="name" label="Vehicle name" required placeholder="e.g. My Toyota Corolla" />
          <Field name="type" label="Vehicle type" options={[...vehicleTypes]} />
          <Field name="manufacturer" label="Manufacturer" placeholder="Toyota" />
          <Field name="model" label="Model" placeholder="Corolla" />
          <Field name="year" label="Manufacturing year" inputMode="numeric" />
          <Field name="registration" label="Registration number" />
          <Field name="registrationDate" label="Registration date" type="date" />
          <Field name="fuelType" label="Fuel / powertrain" options={[...powertrains]} />
          <Field name="engineCc" label="Engine capacity (cc)" inputMode="numeric" />
          <Field
            name="attachment"
            label="Vehicle image (optional)"
            type="file"
            accept="image/png,image/jpeg"
            hint="PNG or JPEG, up to 5 MiB"
          />
        </div>
      </div>
      <div className="form-section">
        <h2>Ownership & mileage</h2>
        <p>Purchase price contributes to lifetime ownership cost, separately from expenses.</p>
        <div className="form-grid">
          <Field name="purchaseDate" label="Purchase date" type="date" />
          <Field
            name="purchasePrice"
            label={`Purchase price (${settings.currency})`}
            inputMode="decimal"
          />
          <Field
            name="odometer"
            label={`Current odometer (${settings.distanceUnit})`}
            required
            inputMode="decimal"
          />
          <Field name="currentOdometerDate" label="Reading observed on" type="date" required />
          <Field
            name="baselineDate"
            label="Tracking started on"
            type="date"
            required
            readOnly={!!v}
            hint={
              v ? "Tracking baseline is preserved." : "This reading becomes your tracking baseline."
            }
          />
          <Field name="notes" label="Notes" area />
        </div>
      </div>
    </Form>
  );
}
function ExpenseFields({
  categories,
  vehicles,
  settings,
  row,
  reminderId,
}: {
  categories: Category[];
  vehicles: Vehicle[];
  settings: Settings;
  row?: LedgerRow;
  reminderId?: string;
}) {
  const { watch, register, setValue } = useFormContext();
  const categoryId = watch("categoryId");
  const cat = categories.find((c) => c.id === categoryId);
  useEffect(() => {
    const selected = categories.find((c) => c.id === categoryId);
    if (selected?.group === "fuel" && selected.systemKey) {
      setValue("fuelType", selected.name);
      setValue(
        "unit",
        selected.name === "Electricity" ? "kWh" : selected.name === "CNG" ? "kg" : "L",
      );
    }
  }, [categories, categoryId, setValue]);
  const group = cat?.group;
  const fuelType = watch("fuelType");
  let preview = "Enter quantity and unit price to calculate cost.";
  try {
    preview = money(
      fuelAmount(
        decimal(String(watch("quantity") || "0"), 3),
        decimal(String(watch("unitPrice") || "0"), 6),
        settings.exponent,
      ),
      settings.currency,
      settings.exponent,
    );
  } catch {
    /* validation is displayed on save */
  }
  return (
    <>
      <Hidden name="id" value={row?.expense.id ?? ""} />
      <Hidden name="revision" value={row?.expense.revision ?? 0} />
      <input type="hidden" {...register("submissionKey")} />
      {reminderId && <Hidden name="reminderId" value={reminderId} />}
      <div className="form-section">
        <h2>Expense details</h2>
        <p>One entry. A complete picture of your vehicle’s costs.</p>
        <div className="form-grid">
          <Field
            name="vehicleId"
            label="Vehicle"
            options={vehicles
              .filter((v) => !v.archivedAt || v.id === row?.vehicle.id)
              .map((v) => ({ value: v.id, label: v.name }))}
          />
          <Field
            name="categoryId"
            label="Category"
            options={categories
              .filter((c) => !c.archivedAt || c.id === row?.category.id)
              .filter((c) => !row || c.group === row.category.group)
              .map((c) => ({
                value: c.id,
                label: `${c.group[0]!.toUpperCase() + c.group.slice(1)} · ${c.name}`,
              }))}
          />
          <Field
            name="title"
            label="Expense title"
            required
            placeholder="What was this expense for?"
          />
          <Field name="occurredOn" label="Date" type="date" required max={today()} />
          {group !== "fuel" && (
            <Field
              name="amount"
              label={`Amount (${settings.currency})`}
              required
              inputMode="decimal"
            />
          )}
          <Field
            name="odometer"
            label={`Odometer (${settings.distanceUnit})`}
            inputMode="decimal"
            hint="Optional. Add a dated reading for better statistics."
          />
          <Field name="paymentMethod" label="Payment method" options={[...payments]} />
        </div>
      </div>
      {group === "fuel" && (
        <div className="form-section">
          <h2>Fuel & energy</h2>
          <div className="form-grid">
            <Field
              name="fuelType"
              label="Fuel type"
              options={["Petrol", "Diesel", "Octane", "CNG", "LPG", "Electricity", "Other"]}
            />
            <Field name="unit" label="Quantity unit" options={["L", "kWh", "kg", "m3"]} />
            <Field name="quantity" label="Quantity" inputMode="decimal" required />
            <Field
              name="unitPrice"
              label={`Price per unit (${settings.currency})`}
              inputMode="decimal"
              required
            />
            <Field name="station" label="Fuel station / charging location" />
            <div className="calculated">
              <span>Calculated total</span>
              <strong>{preview}</strong>
            </div>
          </div>
          <label className="checkbox">
            <input type="checkbox" {...register("full")} disabled={fuelType === "Electricity"} />
            Filled to a full tank
          </label>
          <label className="checkbox">
            <input type="checkbox" {...register("valid")} />
            Complete history since the previous fill (no missing purchases)
          </label>
          <p className="hint">
            Efficiency requires consecutive full fills and complete odometer readings. Charging
            records track kWh and cost; consumption needs additional state-of-charge observations.
          </p>
        </div>
      )}
      {group === "maintenance" && (
        <div className="form-section">
          <h2>Service details</h2>
          <div className="form-grid">
            <Field name="workshop" label="Workshop / service provider" />
            <Field name="parts" label="Parts replaced" />
            {!row && (
              <>
                <Field name="dueDate" label="Next service date" type="date" />
                <Field
                  name="dueOdometer"
                  label={`Next service odometer (${settings.distanceUnit})`}
                  inputMode="decimal"
                />
              </>
            )}
          </div>
        </div>
      )}
      <div className="form-section">
        <h2>A little more context</h2>
        <div className="form-grid">
          <Field name="description" label="Description / notes" area />
          <Field
            name="attachment"
            label="Receipt (optional)"
            type="file"
            accept="image/png,image/jpeg,application/pdf"
            hint="PNG, JPEG or PDF, up to 10 MiB. Existing receipts remain attached."
          />
        </div>
      </div>
    </>
  );
}
export function ExpenseForm({
  categories,
  vehicles,
  settings,
  row,
  kind,
  vehicleId,
  reminder,
  submissionKey,
  template,
}: {
  categories: Category[];
  vehicles: Vehicle[];
  settings: Settings;
  row?: LedgerRow;
  kind?: string;
  vehicleId?: string;
  reminder?: Reminder;
  submissionKey: string;
  template?: RecurringTemplate;
}) {
  const [key] = useState(submissionKey);
  const e = row?.expense;
  const initialCat =
    row?.category ??
    categories.find((c) => c.id === template?.categoryId) ??
    categories.find((c) => c.id === reminder?.categoryId) ??
    categories.find((c) => c.group === (kind ?? "other") && !c.archivedAt);
  return (
    <Form
      action={saveExpense}
      redirectTo="expense"
      submit={template ? "Record payment" : "Save"}
      defaults={{
        submissionKey: key,
        vehicleId:
          e?.vehicleId ??
          template?.vehicleId ??
          reminder?.vehicleId ??
          vehicleId ??
          vehicles.find((v) => !v.archivedAt)?.id,
        categoryId: initialCat?.id,
        title: e?.title ?? template?.title ?? reminder?.title ?? "",
        occurredOn: e?.occurredOn ?? today(),
        amount: e || template ? ((e?.amountMinor ?? template!.amountMinor) / 10 ** settings.exponent).toFixed(settings.exponent) : "",
        odometer: odometerValue(e?.odometerM, settings.distanceUnit),
        paymentMethod: e?.paymentMethod ?? template?.paymentMethod ?? settings.paymentMethod,
        description: e?.description ?? template?.description ?? "",
        quantity: row?.fuel ? String(row.fuel.quantityMilli / 1000) : "",
        unitPrice: row?.fuel ? String(row.fuel.unitPriceMicro / 1000000) : "",
        fuelType:
          row?.fuel?.fuelType ?? (initialCat?.group === "fuel" ? initialCat.name : "Petrol"),
        unit:
          row?.fuel?.unit ??
          (initialCat?.name === "Electricity" ? "kWh" : initialCat?.name === "CNG" ? "kg" : "L"),
        station: row?.fuel?.station ?? "",
        full: row?.fuel?.full ?? false,
        valid: row?.fuel?.valid ?? true,
        workshop: row?.service?.workshop ?? "",
        parts: row?.service?.parts ?? "",
        dueDate: "",
        dueOdometer: "",
      }}
    >
      {template && <><Hidden name="templateId" value={template.id} /><Hidden name="templateDue" value={template.nextDueDate} /><p className="hint">Review the actual amount and payment date. Saving records one payment for the occurrence due {template.nextDueDate} and advances the schedule once.</p></>}
      <ExpenseFields categories={template ? categories.filter(c => c.id === template.categoryId) : categories} vehicles={template ? vehicles.filter(v => v.id === template.vehicleId) : vehicles} {...{ settings, row }} reminderId={reminder?.id} />
    </Form>
  );
}
export function TemplateForm({ vehicles, categories, settings, template }: {
  vehicles: Vehicle[]; categories: Category[]; settings: Settings; template?: RecurringTemplate;
}) {
  return <Form action={saveTemplate} redirectTo="/expenses/recurring" submit="Save template" defaults={{
    vehicleId: template?.vehicleId ?? vehicles.find(v => !v.archivedAt)?.id,
    categoryId: template?.categoryId ?? categories.find(c => c.group === "other" && !c.archivedAt)?.id,
    title: template?.title ?? "", amount: template ? (template.amountMinor / 10 ** settings.exponent).toFixed(settings.exponent) : "",
    frequency: template?.frequency ?? "monthly", nextDueDate: template?.nextDueDate ?? today(),
    paymentMethod: template?.paymentMethod ?? settings.paymentMethod, description: template?.description ?? "",
  }}>
    <Hidden name="id" value={template?.id ?? ""} /><Hidden name="revision" value={template?.revision ?? 0} />
    <div className="form-section"><h2>Recurring fixed expense</h2><p>A template prepares an entry for review. Expenses are recorded only when you confirm a payment.</p>
      <div className="form-grid">
        <Field name="vehicleId" label="Vehicle" options={vehicles.filter(v => !v.archivedAt).map(v => ({value:v.id,label:v.name}))} />
        <Field name="categoryId" label="Category" options={categories.filter(c => c.group === "other" && !c.archivedAt).map(c => ({value:c.id,label:c.name}))} />
        <Field name="title" label="Expense title" required maxLength={200} />
        <Field name="amount" label={`Expected amount (${settings.currency})`} required inputMode="decimal" />
        <Field name="frequency" label="Repeat" options={["weekly", "monthly", "yearly"]} />
        <Field name="nextDueDate" label="Next unpaid due date" type="date" required hint="Month-end schedules preserve the original day where possible." />
        <Field name="paymentMethod" label="Payment method" options={[...payments]} />
        <Field name="description" label="Description" area />
      </div>
    </div>
  </Form>;
}
export function ReminderForm({
  vehicles,
  categories,
  settings,
  reminder,
}: {
  vehicles: Vehicle[];
  categories: Category[];
  settings: Settings;
  reminder?: Reminder;
}) {
  return (
    <Form
      action={saveReminder}
      redirectTo="/maintenance"
      defaults={{
        vehicleId: reminder?.vehicleId ?? vehicles.find((v) => !v.archivedAt)?.id,
        categoryId:
          reminder?.categoryId ??
          categories.find((c) => c.group === "maintenance" && !c.archivedAt)?.id,
        title: reminder?.title ?? "",
        dueDate: reminder?.dueDate ?? "",
        dueOdometer: odometerValue(reminder?.dueOdometerM, settings.distanceUnit),
        intervalDays: reminder?.intervalDays ?? "",
        intervalDistance: odometerValue(reminder?.intervalDistanceM, settings.distanceUnit),
      }}
    >
      <Hidden name="id" value={reminder?.id ?? ""} />
      <div className="form-section">
        <h2>Maintenance reminder</h2>
        <p>
          Set a date, a mileage target, or both. Recurring reminders start from the completed
          service.
        </p>
        <div className="form-grid">
          <Field
            name="vehicleId"
            label="Vehicle"
            options={vehicles
              .filter((v) => !v.archivedAt)
              .map((v) => ({ value: v.id, label: v.name }))}
          />
          <Field
            name="categoryId"
            label="Category"
            options={categories
              .filter((c) => c.group === "maintenance" && !c.archivedAt)
              .map((c) => ({ value: c.id, label: c.name }))}
          />
          <Field name="title" label="Reminder title" required />
          <Field name="dueDate" label="Due date" type="date" />
          <Field
            name="dueOdometer"
            label={`Due at odometer (${settings.distanceUnit})`}
            inputMode="decimal"
          />
          <Field name="intervalDays" label="Repeat every (days)" inputMode="numeric" />
          <Field
            name="intervalDistance"
            label={`Repeat every (${settings.distanceUnit})`}
            inputMode="decimal"
          />
        </div>
      </div>
    </Form>
  );
}
function AppearanceField() {
  const { setValue } = useFormContext();
  const { theme } = useTheme();
  // Toolbar changes should update this field without clearing other unsaved preferences.
  useEffect(() => { if (theme) setValue("theme", theme); }, [theme, setValue]);
  return <Field name="theme" label="Appearance" options={["light", "dark", "system"]} />;
}
export function SettingsForm({ settings: s }: { settings: Settings }) {
  const { setTheme } = useTheme();
  return (
    <Form
      action={saveSettings}
      defaults={{ ...s, dueSoonDistance: odometerValue(s.dueSoonDistanceM, s.distanceUnit) }}
      onSaved={(data) => setTheme(String(data.get("theme") ?? "system"))}
    >
      <div className="form-section">
        <h2>General preferences</h2>
        <p>
          Units change how values are displayed. Currency is locked once monetary records exist.
        </p>
        <div className="form-grid">
          <Field name="applicationName" label="Application name" required />
          <Field
            name="currency"
            label="Currency"
            options={["BDT", "USD", "EUR", "GBP", "INR", "JPY", "KWD"]}
          />
          <Field
            name="dateFormat"
            label="Date format"
            options={["dd MMM yyyy", "dd/MM/yyyy", "MM/dd/yyyy", "yyyy-MM-dd"]}
          />
          <Field name="distanceUnit" label="Distance unit" options={["km", "mi"]} />
          <Field
            name="volumeUnit"
            label="Volume display"
            options={[
              { value: "L", label: "Liters" },
              { value: "us_gal", label: "US gallons" },
              { value: "imp_gal", label: "Imperial gallons" },
            ]}
          />
          <AppearanceField />
          <Field name="paymentMethod" label="Default payment method" options={[...payments]} />
          <Field name="dueSoonDays" label="Due soon threshold (days)" inputMode="numeric" />
          <Field
            name="dueSoonDistance"
            label={`Due soon threshold (${s.distanceUnit})`}
            inputMode="decimal"
          />
        </div>
      </div>
    </Form>
  );
}
export function CategoryForm() {
  return (
    <Form action={saveCategory} submit="Add category" defaults={{ name: "", group: "other" }}>
      <div className="form-grid">
        <Field name="name" label="Category name" required />
        <Field name="group" label="Group" options={["fuel", "maintenance", "other"]} />
      </div>
    </Form>
  );
}
