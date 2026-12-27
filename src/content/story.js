// A história contada ao rolar a página.
// Onde estiver `gap`, falta um fato que só você sabe. Escreva o texto em `body`
// e apague o `gap`. Enquanto houver `gap`, ele aparece marcado só no preview;
// no domínio oficial o trecho some para não publicar nada pela metade.

export const story = [
  {
    id: 'origem',
    numeral: 'I',
    kicker: 'Antes do código',
    title: 'Todo horizonte começa num ponto fixo.',
    body: [],
    gap: 'De onde você veio e qual foi o seu primeiro contato com computador. Ex.: cidade, como começou a mexer em PC, o que te prendeu.',
  },
  {
    id: 'virada',
    numeral: 'II',
    kicker: 'Março de 2026',
    title: 'O dia em que estudar virou publicar.',
    body: [
      'Entrei em Análise e Desenvolvimento de Sistemas com foco real em web: estudo virando prática, deploy e projeto visível.',
    ],
    gap: 'O que te fez escolher programação e, dentro dela, o front-end. Se trabalha ou trabalhou com suporte técnico ou sistemas, conte aqui.',
  },
  {
    id: 'retailflow',
    numeral: 'III',
    kicker: 'Primeiro produto',
    title: 'RetailFlow: quando a tela virou sistema.',
    body: [
      'Um dashboard para pequenos negócios com clientes, pedidos, financeiro e relatórios. CRUD, filtros, tabelas e métricas, pensado para funcionar como produto e não como exercício.',
      'Está no ar na Vercel: dá para navegar como usuário.',
    ],
    artifact: {
      type: 'screenshot',
      src: '/retailflow/retailflow-dashboard-01.png',
      alt: 'Tela de visão geral do RetailFlow com métricas e gráficos',
      tags: ['React', 'CRUD', 'Dashboard', 'Vercel'],
      demo: 'https://retailflow-dashboard.vercel.app',
      repo: 'https://github.com/Juniorsilva-tech/retailflow-dashboard',
    },
  },
  {
    id: 'barberflow',
    numeral: 'IV',
    kicker: 'Subindo o nível',
    title: 'BarberFlow: tipagem, validação e um painel inteiro.',
    body: [
      'Landing comercial e painel administrativo para barbearias: agenda do dia, clientes com busca e filtros, serviços e gráficos.',
      'Aqui entraram Next.js com App Router, TypeScript, React Hook Form e Zod.',
    ],
    artifact: {
      type: 'card',
      name: 'BarberFlow',
      line: 'landing · agenda · painel',
      tags: ['Next.js', 'TypeScript', 'Zod', 'Recharts'],
      repo: 'https://github.com/Juniorsilva-tech/BarberFlow',
    },
  },
  {
    id: 'princessmel',
    numeral: 'V',
    kicker: 'Estética com propósito',
    title: 'Princessmel: design que vende sem gritar.',
    body: [
      'Uma landing editorial para uma microempresa de moda cristã: categorias, coleção em destaque e contato direto por WhatsApp e Instagram. Ainda em construção.',
    ],
    artifact: {
      type: 'card',
      name: 'Princessmel',
      line: 'moda · vitrine · WhatsApp',
      tags: ['Next.js', 'TypeScript', 'UI editorial'],
      repo: 'https://github.com/Juniorsilva-tech/Princessmel-boutique',
    },
  },
  {
    id: 'jarvis',
    numeral: 'VI',
    kicker: 'O laboratório',
    title: 'Jarvis: ensinar máquinas a revisar interface.',
    body: [
      'Um estudo de agentes que colaboram no desenvolvimento: um gera a estrutura, outro valida a interface, outro sugere a correção. Python, Flask e Playwright para QA visual.',
      'Não é produto final. É onde eu testo como IA pode acelerar a entrega sem baixar a qualidade.',
    ],
    artifact: {
      type: 'card',
      name: 'Jarvis AI Assist',
      line: 'gerar · validar · corrigir',
      tags: ['Python', 'Playwright', 'Agentes'],
      repo: 'https://github.com/Juniorsilva-tech/Jarvis-Ia-assist',
    },
  },
  {
    id: 'hoje',
    numeral: 'VII',
    kicker: 'Hoje',
    title: 'O próximo capítulo é no seu time.',
    body: [
      'Quatro projetos publicados com código aberto. Agora procuro uma vaga de Front-end React Júnior ou estágio para continuar evoluindo dentro de um time.',
    ],
    gap: 'O que você faz hoje fora dos estudos (trabalho atual, freelas) e o que quer aprender no primeiro ano de empresa.',
    cta: true,
  },
]
