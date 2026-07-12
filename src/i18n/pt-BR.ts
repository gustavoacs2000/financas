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
  validation: {
    required: 'Campo obrigatório',
    email: 'E-mail inválido',
    nameMin: 'Informe seu nome',
    passwordMin: 'A senha deve ter pelo menos 8 caracteres',
    workspaceNameMin: 'Informe um nome para o workspace',
    codeFormat: 'Informe o código de 6 dígitos',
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
