import type { CategoryKind, WorkspaceType } from '@/generated/prisma/enums';

/**
 * Default category trees seeded into every new workspace.
 * Pure data — creation (Prisma writes) happens in server actions/seed.
 * `icon` is a lucide-react icon name; `color` is a hex used for charts/labels.
 */
export interface DefaultCategory {
  name: string;
  icon: string;
  color: string;
  kind: CategoryKind;
  children?: readonly { name: string }[];
}

const PERSONAL_CATEGORIES: readonly DefaultCategory[] = [
  // Income
  { name: 'Salário', icon: 'briefcase', color: '#16a34a', kind: 'INCOME' },
  { name: 'Renda extra', icon: 'hand-coins', color: '#0d9488', kind: 'INCOME' },
  {
    name: 'Rendimentos',
    icon: 'trending-up',
    color: '#0284c7',
    kind: 'INCOME',
  },
  {
    name: 'Outras receitas',
    icon: 'circle-plus',
    color: '#64748b',
    kind: 'INCOME',
  },
  // Expenses
  {
    name: 'Moradia',
    icon: 'house',
    color: '#ea580c',
    kind: 'EXPENSE',
    children: [
      { name: 'Aluguel' },
      { name: 'Condomínio' },
      { name: 'Energia' },
      { name: 'Água' },
      { name: 'Internet' },
    ],
  },
  {
    name: 'Alimentação',
    icon: 'utensils',
    color: '#dc2626',
    kind: 'EXPENSE',
    children: [
      { name: 'Mercado' },
      { name: 'Restaurantes' },
      { name: 'Delivery' },
    ],
  },
  {
    name: 'Transporte',
    icon: 'car',
    color: '#d97706',
    kind: 'EXPENSE',
    children: [
      { name: 'Combustível' },
      { name: 'App de transporte' },
      { name: 'Transporte público' },
    ],
  },
  {
    name: 'Saúde',
    icon: 'heart-pulse',
    color: '#e11d48',
    kind: 'EXPENSE',
    children: [
      { name: 'Plano de saúde' },
      { name: 'Farmácia' },
      { name: 'Consultas' },
    ],
  },
  {
    name: 'Educação',
    icon: 'graduation-cap',
    color: '#7c3aed',
    kind: 'EXPENSE',
  },
  { name: 'Lazer', icon: 'gamepad-2', color: '#c026d3', kind: 'EXPENSE' },
  { name: 'Assinaturas', icon: 'repeat', color: '#4f46e5', kind: 'EXPENSE' },
  { name: 'Compras', icon: 'shopping-bag', color: '#db2777', kind: 'EXPENSE' },
  {
    name: 'Impostos e taxas',
    icon: 'landmark',
    color: '#525252',
    kind: 'EXPENSE',
  },
  {
    name: 'Outras despesas',
    icon: 'circle-minus',
    color: '#64748b',
    kind: 'EXPENSE',
  },
];

const BUSINESS_CATEGORIES: readonly DefaultCategory[] = [
  // Income
  {
    name: 'Receita de serviços',
    icon: 'briefcase',
    color: '#16a34a',
    kind: 'INCOME',
  },
  {
    name: 'Receita de produtos',
    icon: 'package',
    color: '#0d9488',
    kind: 'INCOME',
  },
  {
    name: 'Rendimentos financeiros',
    icon: 'trending-up',
    color: '#0284c7',
    kind: 'INCOME',
  },
  {
    name: 'Outras receitas',
    icon: 'circle-plus',
    color: '#64748b',
    kind: 'INCOME',
  },
  // Expenses
  {
    name: 'Impostos',
    icon: 'landmark',
    color: '#525252',
    kind: 'EXPENSE',
    children: [
      { name: 'DAS / Simples' },
      { name: 'ISS' },
      { name: 'Outros impostos' },
    ],
  },
  { name: 'Pró-labore', icon: 'wallet', color: '#ea580c', kind: 'EXPENSE' },
  {
    name: 'Distribuição de lucros',
    icon: 'coins',
    color: '#d97706',
    kind: 'EXPENSE',
  },
  { name: 'Fornecedores', icon: 'truck', color: '#dc2626', kind: 'EXPENSE' },
  {
    name: 'Software e assinaturas',
    icon: 'monitor',
    color: '#4f46e5',
    kind: 'EXPENSE',
  },
  { name: 'Marketing', icon: 'megaphone', color: '#c026d3', kind: 'EXPENSE' },
  {
    name: 'Contabilidade',
    icon: 'calculator',
    color: '#7c3aed',
    kind: 'EXPENSE',
  },
  {
    name: 'Taxas bancárias',
    icon: 'credit-card',
    color: '#0891b2',
    kind: 'EXPENSE',
  },
  { name: 'Equipamentos', icon: 'wrench', color: '#db2777', kind: 'EXPENSE' },
  {
    name: 'Viagens e deslocamento',
    icon: 'plane',
    color: '#e11d48',
    kind: 'EXPENSE',
  },
  {
    name: 'Outras despesas',
    icon: 'circle-minus',
    color: '#64748b',
    kind: 'EXPENSE',
  },
];

export function defaultCategoriesFor(
  type: WorkspaceType,
): readonly DefaultCategory[] {
  return type === 'BUSINESS' ? BUSINESS_CATEGORIES : PERSONAL_CATEGORIES;
}
