import { Shell } from "@/components/shell";
import { workspace } from "@/lib/services";
import { localRequest } from "@/lib/security";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  await localRequest();
  const { settings } = workspace();
  return (
    <Shell name={settings.applicationName} theme={settings.theme}>
      {children}
    </Shell>
  );
}
