import {
  ArrowLeftRight,
  ChartColumn,
  LayoutDashboard,
  PiggyBank,
  Settings,
  Shapes,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

import { t } from '@/i18n/pt-BR';

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown in the mobile bottom bar (max 5 items). */
  mobile?: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { href: '/', label: t.nav.dashboard, icon: LayoutDashboard, mobile: true },
  {
    href: '/transacoes',
    label: t.nav.transactions,
    icon: ArrowLeftRight,
    mobile: true,
  },
  { href: '/contas', label: t.nav.accounts, icon: Wallet, mobile: true },
  { href: '/orcamentos', label: t.nav.budgets, icon: PiggyBank, mobile: true },
  { href: '/metas', label: t.nav.goals, icon: Target },
  { href: '/relatorios', label: t.nav.reports, icon: ChartColumn },
  { href: '/categorias', label: t.nav.categories, icon: Shapes },
  {
    href: '/configuracoes',
    label: t.nav.settings,
    icon: Settings,
    mobile: true,
  },
];

export function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname.startsWith(href);
}
