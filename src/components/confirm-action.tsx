"use client";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { operate } from "@/app/actions";
import { Button } from "./ui/button";
export function ConfirmAction({
  action,
  id,
  label,
  description,
  redirectTo,
}: {
  action: string;
  id: string;
  label: string;
  description?: string;
  redirectTo?: string;
}) {
  const [pending, setPending] = useState(false);
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <AlertDialog.Root open={open} onOpenChange={setOpen}>
      <AlertDialog.Trigger asChild>
        <Button variant={action.startsWith("delete") ? "destructive" : "outline"} size="sm">
          {label}
        </Button>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="dialog-overlay" />
        <AlertDialog.Content className="dialog-content">
          <AlertDialog.Title>{label}?</AlertDialog.Title>
          <AlertDialog.Description>
            {description ??
              "Confirm this change. Historical records are preserved when you archive a vehicle."}
          </AlertDialog.Description>
          <div className="form-actions">
            <AlertDialog.Cancel asChild>
              <Button variant="outline" disabled={pending}>
                Cancel
              </Button>
            </AlertDialog.Cancel>
            <Button
              variant={action.startsWith("delete") ? "destructive" : "default"}
              disabled={pending}
              onClick={async () => {
                setPending(true);
                try {
                  const r = await operate(action, id);
                  if (r.ok) {
                    toast.success(r.message);
                    setOpen(false);
                    if (redirectTo) router.push(redirectTo);
                    router.refresh();
                  } else toast.error(r.message);
                } catch {
                  toast.error("Could not save the change. Please retry.");
                } finally {
                  setPending(false);
                }
              }}
            >
              {pending ? "Working…" : label}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
