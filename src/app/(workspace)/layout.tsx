import { Providers, Shell } from "@/components/shell";
import { workspace } from "@/lib/services";
import { localRequest } from "@/lib/security";
import { startAutomaticBackups } from "@/lib/automatic-backups";
import { pageWork, requireAccount } from "@/lib/auth";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return pageWork(async () => {
  await localRequest();
  const account = await requireAccount();
  const { settings } = workspace();
  startAutomaticBackups();
  return (
    <Providers theme={settings.theme} accountId={account.id}>
      <Shell name={settings.applicationName} accountName={account.displayName}>{children}</Shell>
    </Providers>
  );
  });
}
