import {
  CalendarDays, ChartColumn, CircleHelp, Euro, House, MapPin, MapPinned, Megaphone, Music, PanelsTopLeft,
  QrCode, Settings, ShoppingBag, Star, UserCog, Users, type LucideIcon,
} from "lucide-react";
import type { NavKey } from "../nav";

export const NAV_ICONS: Record<NavKey, LucideIcon> = {
  home: House,
  events: CalendarDays,
  venues: MapPin,
  page: PanelsTopLeft,
  partners: MapPinned,
  bookings: ShoppingBag,
  door: QrCode,
  guests: Users,
  reviews: Star,
  music: Music,
  finance: Euro,
  analytics: ChartColumn,
  marketing: Megaphone,
  team: UserCog,
  help: CircleHelp,
  settings: Settings,
};
