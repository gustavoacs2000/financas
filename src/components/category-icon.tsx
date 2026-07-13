import {
  Baby,
  Book,
  Briefcase,
  Calculator,
  Car,
  CircleMinus,
  CirclePlus,
  Coins,
  CreditCard,
  Dumbbell,
  Film,
  Gamepad2,
  Gift,
  GraduationCap,
  HandCoins,
  HeartPulse,
  House,
  Landmark,
  Megaphone,
  Monitor,
  Music,
  Package,
  PawPrint,
  Phone,
  PiggyBank,
  Plane,
  Repeat,
  Scissors,
  ShoppingBag,
  Tag,
  TrendingUp,
  Truck,
  Utensils,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

/**
 * Curated icon set for categories. `Category.icon` stores one of these
 * kebab-case names; unknown names fall back to a generic tag.
 */
const ICONS: Record<string, LucideIcon> = {
  baby: Baby,
  book: Book,
  briefcase: Briefcase,
  calculator: Calculator,
  car: Car,
  'circle-minus': CircleMinus,
  'circle-plus': CirclePlus,
  coins: Coins,
  'credit-card': CreditCard,
  dumbbell: Dumbbell,
  film: Film,
  'gamepad-2': Gamepad2,
  gift: Gift,
  'graduation-cap': GraduationCap,
  'hand-coins': HandCoins,
  'heart-pulse': HeartPulse,
  house: House,
  landmark: Landmark,
  megaphone: Megaphone,
  monitor: Monitor,
  music: Music,
  package: Package,
  'paw-print': PawPrint,
  phone: Phone,
  'piggy-bank': PiggyBank,
  plane: Plane,
  repeat: Repeat,
  scissors: Scissors,
  'shopping-bag': ShoppingBag,
  tag: Tag,
  'trending-up': TrendingUp,
  truck: Truck,
  utensils: Utensils,
  wallet: Wallet,
  wrench: Wrench,
};

export const CATEGORY_ICON_NAMES = Object.keys(ICONS);

export const CATEGORY_COLORS = [
  '#dc2626',
  '#ea580c',
  '#d97706',
  '#16a34a',
  '#0d9488',
  '#0891b2',
  '#0284c7',
  '#4f46e5',
  '#7c3aed',
  '#c026d3',
  '#db2777',
  '#e11d48',
  '#525252',
  '#64748b',
] as const;

export function CategoryIcon({
  name,
  color,
  className,
}: {
  name?: string | null;
  color?: string | null;
  className?: string;
}) {
  const Icon = (name && ICONS[name]) || Tag;
  return (
    <Icon
      aria-hidden
      className={className ?? 'size-4 shrink-0'}
      style={color ? { color } : undefined}
    />
  );
}
