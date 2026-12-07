import { requireWorkspace } from "@/workspace/guards";
import { SETTINGS_TABS, SettingsScreen, type SettingsTab } from "@/features/settings/SettingsScreen";

export default async function WorkspacePage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const ws = await requireWorkspace();
  const raw = (await searchParams).tab;
  const tab: SettingsTab = (SETTINGS_TABS as readonly string[]).includes(String(raw)) ? (raw as SettingsTab) : "profile";
  return <SettingsScreen ws={ws} tab={tab} />;
}
