/**
 * ALL user-facing strings live here — never hardcoded in JSX.
 * Single locale for now (pt-BR); structure ready for future i18n.
 */
export const ptBR = {
  app: {
    name: 'Grana',
    tagline: 'Finanças pessoais e empresariais em um só lugar',
  },
  nav: {
    dashboard: 'Dashboard',
    transactions: 'Transações',
    accounts: 'Contas',
    budgets: 'Orçamentos',
    goals: 'Metas',
    reports: 'Relatórios',
    categories: 'Categorias',
    settings: 'Configurações',
    main: 'Navegação principal',
  },
  theme: {
    toggle: 'Alternar tema',
  },
  home: {
    title: 'Bem-vindo ao Grana',
    subtitle:
      'Organize contas, cartões, orçamentos e metas — com separação clara entre PF e PJ.',
    gettingStarted: 'Este é o começo. Os módulos serão ativados fase a fase.',
  },
  underConstruction: {
    title: 'Em construção',
    description: 'Este módulo será implementado nas próximas fases do roadmap.',
  },
} as const;

export const t = ptBR;
