import {
  Award,
  BadgeCheck,
  Handshake,
  HeartHandshake,
  Leaf,
  MapPin,
  Phone,
  ShieldCheck,
  Sprout,
  Truck,
  Users,
  Wheat,
  type LucideIcon,
} from "lucide-react";

/** Whitelist of icons that admins may pick (design.md §6.6). */
const ICONS = {
  ShieldCheck,
  Truck,
  Sprout,
  Handshake,
  HeartHandshake,
  Leaf,
  Users,
  Award,
  BadgeCheck,
  Wheat,
  Phone,
  MapPin,
} satisfies Record<string, LucideIcon>;

type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as IconName[];

/** Icon component for a name stored in the CMS; unknown names fall back to the leaf icon. */
export function getIcon(name: string): LucideIcon {
  return (ICONS as Record<string, LucideIcon>)[name] ?? Leaf;
}
