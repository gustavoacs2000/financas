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
  auth: {
    login: {
      title: 'Entrar',
      subtitle: 'Acesse sua conta para continuar',
      email: 'E-mail',
      password: 'Senha',
      submit: 'Entrar',
      submitting: 'Entrando…',
      noAccount: 'Ainda não tem conta?',
      registerLink: 'Criar conta',
    },
    register: {
      title: 'Criar conta',
      subtitle: 'Comece a organizar suas finanças em minutos',
      name: 'Nome',
      email: 'E-mail',
      password: 'Senha',
      passwordHint: 'Mínimo de 8 caracteres',
      submit: 'Criar conta',
      submitting: 'Criando conta…',
      hasAccount: 'Já tem conta?',
      loginLink: 'Entrar',
    },
    signOut: 'Sair',
    forgotPassword: 'Esqueci minha senha',
    reset: {
      title: 'Recuperar senha',
      subtitle: 'Enviaremos um código de 6 dígitos para o seu e-mail',
      email: 'E-mail',
      sendCode: 'Enviar código',
      sending: 'Enviando…',
      codeSent:
        'Se o e-mail estiver cadastrado, você receberá um código em instantes.',
      code: 'Código',
      codePlaceholder: '000000',
      newPassword: 'Nova senha',
      newPasswordHint: 'Mínimo de 8 caracteres',
      submit: 'Redefinir senha',
      submitting: 'Redefinindo…',
      resend: 'Reenviar código',
      backToLogin: 'Voltar para o login',
      emailSubject: 'Grana — código de recuperação de senha',
      emailBody: (code: string) =>
        `Seu código de recuperação de senha é: ${code}\n\n` +
        'Ele expira em 15 minutos. Se você não pediu a redefinição, ignore este e-mail.',
      errors: {
        invalidCode:
          'Código inválido ou expirado. Verifique e tente novamente.',
        tooManyRequests:
          'Muitas solicitações. Aguarde alguns minutos e tente novamente.',
      },
    },
    errors: {
      invalidCredentials: 'E-mail ou senha incorretos.',
      emailTaken: 'Já existe uma conta com este e-mail.',
      tooManyAttempts:
        'Muitas tentativas de login. Aguarde alguns minutos e tente novamente.',
      generic: 'Algo deu errado. Tente novamente.',
    },
  },
  workspace: {
    defaultName: 'Pessoal',
    switcherLabel: 'Trocar workspace',
    accessDenied: 'Você não tem acesso a este workspace.',
    types: {
      PERSONAL: 'PF',
      BUSINESS: 'PJ',
    },
    create: {
      trigger: 'Novo workspace',
      title: 'Novo workspace',
      description:
        'Um workspace separa finanças pessoais (PF) das da empresa (PJ).',
      name: 'Nome',
      namePlaceholder: 'Ex: Minha Empresa LTDA',
      typeLabel: 'Tipo',
      personal: 'Pessoal (PF)',
      personalHint: 'Categorias de finanças pessoais',
      business: 'Empresa (PJ)',
      businessHint: 'Categorias empresariais (DAS, pró-labore…)',
      submit: 'Criar workspace',
      submitting: 'Criando…',
      cancel: 'Cancelar',
    },
  },
  accounts: {
    title: 'Contas',
    subtitle: 'Saldos calculados a partir das transações',
    empty:
      'Nenhuma conta ainda. Crie a primeira para começar a lançar transações.',
    new: 'Nova conta',
    edit: 'Editar conta',
    archived: 'Arquivada',
    showArchived: 'Mostrar arquivadas',
    totalBalance: 'Saldo total',
    form: {
      name: 'Nome',
      namePlaceholder: 'Ex: Nubank',
      type: 'Tipo',
      initialBalance: 'Saldo inicial',
      closingDay: 'Dia de fechamento',
      dueDay: 'Dia de vencimento',
      limit: 'Limite (opcional)',
      submitCreate: 'Criar conta',
      submitSave: 'Salvar',
      submitting: 'Salvando…',
      cancel: 'Cancelar',
    },
    types: {
      CHECKING: 'Conta corrente',
      SAVINGS: 'Poupança',
      WALLET: 'Carteira',
      INVESTMENT: 'Investimento',
      CREDIT_CARD: 'Cartão de crédito',
    },
    actions: {
      archive: 'Arquivar',
      unarchive: 'Desarquivar',
      delete: 'Excluir',
      deleteTitle: 'Excluir conta',
      deleteDescription:
        'A conta será excluída permanentemente. Só é possível excluir contas sem transações.',
      confirmDelete: 'Excluir',
      cancel: 'Cancelar',
    },
    invoicesLink: 'Faturas',
    errors: {
      hasTransactions:
        'Esta conta tem transações. Arquive-a em vez de excluir.',
      notFound: 'Conta não encontrada.',
      archivedAccount: 'Esta conta está arquivada.',
    },
  },
  categories: {
    title: 'Categorias',
    subtitle: 'Organize receitas e despesas em até dois níveis',
    income: 'Receitas',
    expense: 'Despesas',
    new: 'Nova categoria',
    edit: 'Editar categoria',
    archived: 'Arquivada',
    showArchived: 'Mostrar arquivadas',
    form: {
      name: 'Nome',
      kind: 'Tipo',
      parent: 'Categoria pai (opcional)',
      noParent: 'Nenhuma (categoria principal)',
      icon: 'Ícone',
      color: 'Cor',
      submitCreate: 'Criar categoria',
      submitSave: 'Salvar',
      submitting: 'Salvando…',
      cancel: 'Cancelar',
    },
    kinds: {
      INCOME: 'Receita',
      EXPENSE: 'Despesa',
    },
    actions: {
      merge: 'Mesclar',
      archive: 'Arquivar',
      unarchive: 'Desarquivar',
      delete: 'Excluir',
      deleteTitle: 'Excluir categoria',
      deleteDescription:
        'A categoria será excluída permanentemente. Só é possível excluir categorias sem transações e sem subcategorias.',
      confirmDelete: 'Excluir',
      cancel: 'Cancelar',
    },
    merge: {
      title: 'Mesclar categoria',
      description: (name: string) =>
        `As transações de "${name}" serão movidas para a categoria escolhida e "${name}" será excluída.`,
      target: 'Mover transações para',
      submit: 'Mesclar',
      submitting: 'Mesclando…',
    },
    errors: {
      notFound: 'Categoria não encontrada.',
      hasReferences:
        'Esta categoria tem transações ou subcategorias. Arquive ou mescle em vez de excluir.',
      sameCategory: 'Escolha uma categoria diferente.',
      differentKind: 'As categorias precisam ser do mesmo tipo.',
      targetIsChild:
        'Não é possível mesclar uma categoria com subcategorias em uma subcategoria.',
      parentDepth: 'Subcategorias não podem ter subcategorias.',
    },
  },
  transactions: {
    title: 'Transações',
    new: 'Nova transação',
    edit: 'Editar transação',
    empty: 'Nenhuma transação no período filtrado.',
    types: {
      INCOME: 'Receita',
      EXPENSE: 'Despesa',
      TRANSFER: 'Transferência',
    },
    status: {
      PENDING: 'Pendente',
      CLEARED: 'Efetivada',
    },
    totals: {
      income: 'Receitas',
      expense: 'Despesas',
      net: 'Resultado',
      count: (n: number) => (n === 1 ? '1 transação' : `${n} transações`),
    },
    filters: {
      from: 'De',
      to: 'Até',
      account: 'Conta',
      category: 'Categoria',
      type: 'Tipo',
      all: 'Todos',
      allFeminine: 'Todas',
      search: 'Buscar por descrição…',
      apply: 'Filtrar',
      clear: 'Limpar',
    },
    form: {
      description: 'Descrição',
      amount: 'Valor',
      amountPlaceholder: '0,00',
      date: 'Data',
      account: 'Conta',
      fromAccount: 'Da conta',
      toAccount: 'Para a conta',
      category: 'Categoria',
      noCategory: 'Sem categoria',
      cleared: 'Efetivada',
      notes: 'Notas (opcional)',
      tags: 'Tags (separadas por vírgula)',
      submitCreate: 'Salvar',
      submitSave: 'Salvar',
      submitting: 'Salvando…',
      cancel: 'Cancelar',
    },
    pagination: {
      previous: 'Anterior',
      next: 'Próxima',
      page: (page: number, totalPages: number) =>
        `Página ${page} de ${totalPages}`,
    },
    quickCreateHint: 'Pressione "n" para criar uma transação',
    fixasLink: 'Fixas',
    installments: {
      label: 'Parcelar em',
      none: 'À vista',
      times: (n: number) => `${n}x`,
      hint: 'O valor informado é o total da compra; o resto dos centavos fica na 1ª parcela.',
    },
    scope: {
      label: 'Aplicar em',
      one: 'Só esta parcela',
      future: 'Esta e as futuras',
      deleteTitle: 'Excluir parcela',
      deleteDescription:
        'Esta transação faz parte de um parcelamento. O que deseja excluir?',
    },
    actions: {
      edit: 'Editar',
      confirm: 'Confirmar',
      delete: 'Excluir',
      deleteTitle: 'Excluir transação',
      deleteDescription: 'A transação será excluída permanentemente.',
      deleteTransferDescription:
        'Esta é uma transferência: as duas pontas (saída e entrada) serão excluídas.',
      confirmDelete: 'Excluir',
      cancel: 'Cancelar',
    },
    form2: {
      toWorkspace: 'Workspace de destino',
      crossWorkspaceHint:
        'Contas de transferências entre workspaces não podem ser alteradas.',
    },
    errors: {
      notFound: 'Transação não encontrada.',
      invalidAccount: 'Conta inválida.',
      invalidCategory: 'Categoria inválida.',
      sameAccounts: 'Escolha contas diferentes para a transferência.',
      invalidAmount: 'Informe um valor válido maior que zero.',
      invalidInstallments: 'Informe de 1 a 72 parcelas.',
    },
  },
  recurrences: {
    title: 'Fixas',
    subtitle:
      'Receitas e despesas recorrentes. As próximas ocorrências entram como pendentes automaticamente.',
    new: 'Nova fixa',
    edit: 'Editar fixa',
    empty: 'Nenhuma fixa cadastrada.',
    nextRun: 'Próximo lançamento',
    endedBadge: 'Encerrada',
    frequency: {
      label: 'Frequência',
      WEEKLY: 'Semanal',
      MONTHLY: 'Mensal',
      YEARLY: 'Anual',
    },
    every: (interval: number, unit: string) =>
      interval === 1 ? unit : `A cada ${interval} ${unit.toLowerCase()}s`,
    form: {
      startDate: 'Primeiro lançamento',
      endDate: 'Termina em (opcional)',
      interval: 'Intervalo',
      submitCreate: 'Criar fixa',
      submitSave: 'Salvar',
      submitting: 'Salvando…',
      cancel: 'Cancelar',
    },
    actions: {
      delete: 'Excluir',
      deleteTitle: 'Excluir fixa',
      deleteDescription:
        'A fixa deixará de gerar novos lançamentos. As transações já criadas são mantidas.',
    },
    errors: {
      notFound: 'Fixa não encontrada.',
    },
  },
  invoices: {
    title: 'Faturas',
    back: 'Voltar para contas',
    empty:
      'Nenhuma fatura ainda. Lançamentos no cartão criam faturas automaticamente.',
    status: {
      OPEN: 'Aberta',
      CLOSED: 'Fechada',
      PAID: 'Paga',
    },
    closes: 'Fecha em',
    due: 'Vence em',
    total: 'Total da fatura',
    itemCount: (n: number) => (n === 1 ? '1 lançamento' : `${n} lançamentos`),
    limit: 'Limite',
    pay: {
      button: 'Pagar fatura',
      title: 'Pagar fatura',
      description:
        'O pagamento é uma transferência de uma conta para o cartão.',
      fromAccount: 'Pagar com a conta',
      amount: 'Valor',
      submit: 'Pagar',
      submitting: 'Pagando…',
      paymentDescription: (referenceMonth: string) =>
        `Pagamento da fatura ${referenceMonth}`,
    },
    errors: {
      notFound: 'Fatura não encontrada.',
      notCard: 'Esta conta não é um cartão de crédito.',
      noBankAccount: 'Crie uma conta (não cartão) para pagar a fatura.',
    },
  },
  budgets: {
    title: 'Orçamentos',
    subtitle: 'Limites mensais de gasto por categoria',
    empty:
      'Nenhum orçamento neste mês. Defina um limite por categoria ou copie o orçamento do mês anterior.',
    new: 'Novo orçamento',
    edit: 'Editar orçamento',
    copyPrevious: 'Copiar do mês anterior',
    copying: 'Copiando…',
    previousMonth: 'Mês anterior',
    nextMonth: 'Próximo mês',
    includesSubcategories:
      'O gasto considera a categoria e as suas subcategorias.',
    progressLabel: (category: string) => `Progresso do orçamento: ${category}`,
    spentOf: (spent: string, limit: string) => `${spent} de ${limit}`,
    remaining: (amount: string) => `Resta ${amount}`,
    overBy: (amount: string) => `Estourou ${amount}`,
    states: {
      ok: 'Ok',
      warning: 'Atenção',
      over: 'Estourado',
    },
    totals: {
      budgeted: 'Orçado',
      spent: 'Gasto',
      remaining: 'Disponível',
    },
    form: {
      category: 'Categoria',
      limit: 'Limite mensal',
      limitPlaceholder: '0,00',
      submitCreate: 'Definir orçamento',
      submitSave: 'Salvar',
      submitting: 'Salvando…',
      cancel: 'Cancelar',
    },
    actions: {
      edit: 'Editar',
      delete: 'Remover',
      deleteTitle: 'Remover orçamento',
      deleteDescription:
        'O limite deste mês para a categoria será removido. As transações não são afetadas.',
    },
    errors: {
      notFound: 'Orçamento não encontrado.',
      invalidCategory: 'Categoria inválida.',
      nothingToCopy: 'Não há orçamentos no mês anterior para copiar.',
      allCategoriesBudgeted:
        'Todas as categorias de despesa já têm orçamento neste mês.',
    },
  },
  validation: {
    required: 'Campo obrigatório',
    email: 'E-mail inválido',
    nameMin: 'Informe seu nome',
    passwordMin: 'A senha deve ter pelo menos 8 caracteres',
    workspaceNameMin: 'Informe um nome para o workspace',
    codeFormat: 'Informe o código de 6 dígitos',
    nameRequired: 'Informe um nome',
    amountFormat: 'Valor inválido (use o formato 1.234,56)',
    amountPositive: 'O valor deve ser maior que zero',
    dateRequired: 'Informe uma data válida',
    dayRange: 'Informe um dia entre 1 e 31',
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
