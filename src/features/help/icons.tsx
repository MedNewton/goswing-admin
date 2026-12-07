import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  Megaphone,
  Music,
  Rocket,
  ScanLine,
  Settings,
  ShieldCheck,
  Star,
  Store,
  Ticket,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/ui/cn";
import { TONES, type HelpIcon } from "./content";

const ICONS: Record<HelpIcon, LucideIcon> = {
  start: Rocket,
  events: CalendarDays,
  tickets: Ticket,
  orgpage: UserRound,
  venues: Store,
  bookings: ClipboardList,
  door: ScanLine,
  guests: Users,
  reviews: Star,
  music: Music,
  finance: Wallet,
  analytics: BarChart3,
  marketing: Megaphone,
  team: ShieldCheck,
  account: Settings,
};

/** Coloured square with the topic icon. */
export function TopicIcon({ id, index, size = "md" }: { id: HelpIcon; index: number; size?: "md" | "lg" }) {
  const Icon = ICONS[id];
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-tile", size === "lg" ? "size-14" : "size-11", TONES[index % TONES.length])}>
      <Icon size={size === "lg" ? 26 : 21} strokeWidth={2.2} />
    </span>
  );
}
