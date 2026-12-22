"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { toggleTemplate } from "@/app/actions";
import { Button } from "./ui/button";
export function TemplateToggle({ id, revision, paused }: {
    id: string;
    revision: number;
    paused: boolean;
}) {
    const [pending, setPending] = useState(false);
    const router = useRouter();
    return <Button variant="outline" disabled={pending} onClick={async () => {
            setPending(true);
            try {
                const result = await toggleTemplate(id, revision);
                if (result.ok) {
                    toast.success(result.message);
                    router.refresh();
                }
                else
                    toast.error(result.message);
            }
            catch {
                toast.error("Could not update the template. Please retry.");
            }
            finally {
                setPending(false);
            }
        }}>{pending ? "Saving…" : paused ? "Resume" : "Pause"}</Button>;
}
