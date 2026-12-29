import { REPOSITORY_URL } from "@/components/site/constants"
import type { ScoreWeightGroupId } from "@/lib/scoring/weight-rows/weight-rows"
import { DEFAULT_LOCALE, type Locale } from "./messages"

type EditorialSection = {
  title: string
  paragraphs: readonly string[]
  links?: readonly { label: string; href: string }[]
}

export type EditorialDocument = {
  title: string
  introduction: string
  sections: readonly EditorialSection[]
}

export type Editorial = {
  guide: {
    title: string
    introduction: string
    window: (days: number) => string
    curationTitle: string
    curation: readonly string[]
    scoreTitle: string
    scoreIntro: string
    signalColumn: string
    pointsColumn: string
    groups: Record<ScoreWeightGroupId, string>
    weightLabels: Record<string, string>
    signalsTitle: string
    signals: (input: { multiple: number; recent: number; tech: number; days: number }) => string
    useTitle: string
    use: readonly string[]
    sourcesTitle: string
    sourcesNote: string
    limitsTitle: string
    limits: readonly string[]
  }
  privacy: EditorialDocument & {
    cookieLabel: string
    analyticsLabel: string
  }
  terms: EditorialDocument
  contact: EditorialDocument
}

const AD_SETTINGS_URL = "https://adssettings.google.com"
const AD_CHOICES_URL = "https://www.aboutads.info/choices/"
const PARTNER_SITES_URL = "https://policies.google.com/technologies/partner-sites"
const ISSUES_URL = `${REPOSITORY_URL}/issues`

const WEIGHT_LABELS_EN: Record<string, string> = {
  senior: "Senior",
  staff: "Staff",
  mid: "Mid-level",
  junior: "Junior",
  principal: "Principal",
  frontend: "Frontend",
  fullstack: "Fullstack",
  platform: "Cloud & Ops",
  ai: "AI & ML",
  forwardDeployed: "Forward Deployed",
  remote: "Remote",
  brazil: "Brazil",
  latam: "LATAM",
  americas: "Americas",
  onsiteOnly: "On-site only",
  relocationRequired: "Relocation required",
  unrelatedStack: "Unrelated stack",
  unrelatedRole: "Unrelated role",
}

const EN_EDITORIAL: Editorial = {
  guide: {
    title: "How the radar works",
    introduction:
      "Remote Engineering Radar is a daily index of remote roles in React engineering, AI & ML, forward deployed engineering, Cloud & Ops, product, and data annotation. It filters and scores public listings. It does not accept applications.",
    window: (days: number) =>
      `A role stays on the site only while it is remote and was posted, or first seen, within the last ${days} days. Ingestion runs once a day, so a listing can lag the source by up to a day. Roles that leave the source, or that fall outside that window, leave the public pages.`,
    curationTitle: "What gets in",
    curation: [
      "The ingest reads public company boards and job feeds. Each listing is normalized, then compared with listings already stored, so the same role is not shown twice when two sources carry it.",
      "On-site-only roles, junior titles, required relocation, and stacks outside the six focus areas lose a large share of their score. The public pages keep the remote slice of that set.",
      "A country filter is the set of roles a person in that place can take. The Brazil view keeps roles that name Brazil and roles open to Latin America or worldwide. The same rule is applied to the other country tabs.",
    ],
    scoreTitle: "How a job score is built",
    scoreIntro:
      "The score is a heuristic over the public title, location, seniority, and technologies. It is capped between 0 and 100. It is not a judgment of the employer, the compensation, or whether you should apply. The points below are the weights in the current code. Cloud & Ops uses its own table, so a React role that merely mentions Docker does not collect cloud points.",
    signalColumn: "Signal",
    pointsColumn: "Points",
    groups: {
      react: "React engineering",
      cloud: "Cloud & Ops",
      seniority: "Seniority",
      role: "Role focus",
      adjustment: "Remote policy, geography, and penalties",
    },
    weightLabels: WEIGHT_LABELS_EN,
    signalsTitle: "How a company gets a hiring signal",
    signals: ({ multiple, recent, tech, days }) =>
      `A company is ranked from its active engineering openings, not from a marketing page. The current rules mark a signal when at least ${multiple} engineering roles are open, when at least ${recent} of those were posted in the last ${days} days, when at least ${tech} roles match the focus technologies, when hiring spans more than one of frontend, backend, and mobile, or when a title is a leadership role such as staff, principal, or engineering manager. Open a company row to read those signals and the source links they came from.`,
    useTitle: "How to use the pages",
    use: [
      "The companies page is the daily overview. Sort it by newest roles, by how many roles are open, or by name. Expanding a row loads the evidence and the roles behind the score.",
      "The jobs page lists individual roles. Filters for technology, seniority, remote policy, country, and minimum score narrow that list. Opening a role shows the relevance score, a sentence for each signal that produced it, and the listing text quoted from the source.",
      "Hide job stores the choice in this browser only. The count next to the original listing is an aggregate of people who opened the source. There is no account.",
    ],
    sourcesTitle: "Where listings come from",
    sourcesNote:
      "Each source below is fetched as a public payload. Nothing is submitted on your behalf. The same list is on the About page.",
    limitsTitle: "Limits",
    limits: [
      "The quoted listing text belongs to the source that published it. This site adds the score, the hiring signals, the deduplication, and the filters. Confirm compensation, time zone, contract type, and how to apply on the original page.",
      "When a weight changes in the code, the table on this page renders the new number from that same table. Corrections and source suggestions go to the email in the footer.",
    ],
  },
  privacy: {
    title: "Privacy",
    introduction:
      "What this site stores and which third parties process data. There are no accounts.",
    sections: [
      {
        title: "What this site stores",
        paragraphs: [
          "Your language choice is kept in a first-party cookie, and hidden jobs stay in this browser's local storage. Opening an original listing adds one to its public counter.",
          "If you subscribe, we store your email, focus, country, language, and confirmation status. Resend delivers the emails, and every digest has an unsubscribe link. Email us to delete your data.",
        ],
      },
      {
        title: "Analytics, advertising, and cookies",
        paragraphs: [
          "Google Analytics, when configured, counts page views using its own cookies. Our hosting provider processes technical data such as your IP address, and errors may be reported to Sentry.",
          "This site may show Google AdSense ads. Third-party vendors, including Google, use cookies to serve ads based on your prior visits to this and other websites.",
          "You can opt out of personalized advertising with the links below, or block cookies in your browser.",
        ],
        links: [
          { label: "Google Ads Settings (adssettings.google.com)", href: AD_SETTINGS_URL },
          { label: "AboutAds choices (www.aboutads.info)", href: AD_CHOICES_URL },
          { label: "How Google uses data from partner sites", href: PARTNER_SITES_URL },
        ],
      },
      {
        title: "Your rights (LGPD and GDPR)",
        paragraphs: [
          "You can ask to access, correct, delete, or receive a copy of your data, object to processing, or withdraw consent. Email us, or complain to your data protection authority, such as the ANPD in Brazil.",
        ],
      },
    ],
    cookieLabel: "Language cookie",
    analyticsLabel: "Analytics measurement",
  },
  terms: {
    title: "Terms of Use",
    introduction: "By using this free directory of remote jobs, you agree to these terms.",
    sections: [
      {
        title: "The service",
        paragraphs: [
          "We collect and score public job listings. We are not an employer or recruiter and take no applications.",
          "The site is provided as is. Listings and scores may be wrong or outdated, so confirm details at the source and never pay to apply.",
        ],
      },
      {
        title: "Content and use",
        paragraphs: [
          "Listings and trademarks belong to their owners; email us to correct or remove yours. Linked sites have their own terms. The source code is licensed under AGPL-3.0.",
          "Do not break the law, overload the service, bypass its protections, send spam, or subscribe someone else's address.",
        ],
      },
      {
        title: "Liability and changes",
        paragraphs: [
          "To the extent the law allows, the maintainer is not liable for losses from using the site. These terms may change, and continued use means you accept them.",
        ],
      },
    ],
  },
  contact: {
    title: "Contact",
    introduction: "This site is maintained by one person. Email is the best channel.",
    sections: [
      {
        title: "What to write about",
        paragraphs: [
          "Wrong or expired listings, source suggestions, privacy requests, and feedback. GitHub issues are public, so leave personal data out of them.",
        ],
        links: [{ label: "Report an issue on GitHub", href: ISSUES_URL }],
      },
    ],
  },
}

const PT_EDITORIAL: Editorial = {
  guide: {
    title: "Como o radar funciona",
    introduction:
      "O Remote Engineering Radar é um índice diário de vagas remotas em engenharia React, IA e ML, engenharia forward deployed, Cloud & Ops, produto e anotação de dados. Ele filtra e pontua anúncios públicos. Não recebe candidaturas.",
    window: (days: number) =>
      `Uma vaga permanece no site só enquanto é remota e foi publicada, ou vista pela primeira vez, nos últimos ${days} dias. A coleta roda uma vez por dia, então um anúncio pode atrasar até um dia em relação à fonte. Vagas que saem da fonte, ou que ficam fora dessa janela, saem das páginas públicas.`,
    curationTitle: "O que entra",
    curation: [
      "A coleta lê boards públicos de empresas e feeds de vagas. Cada anúncio é normalizado e comparado com os que já estão guardados, para a mesma vaga não aparecer duas vezes quando duas fontes a publicam.",
      "Vagas só presenciais, títulos júnior, mudança obrigatória e stacks fora das seis áreas de foco perdem uma parte grande da pontuação. As páginas públicas ficam com o recorte remoto desse conjunto.",
      "O filtro de país é o conjunto de vagas que uma pessoa naquele lugar pode assumir. A visão do Brasil mantém vagas que citam o Brasil e vagas abertas à América Latina ou ao mundo. A mesma regra vale para as outras abas de país.",
    ],
    scoreTitle: "Como a pontuação de uma vaga é montada",
    scoreIntro:
      "A pontuação é uma heurística sobre o título, o local, a senioridade e as tecnologias públicas. Ela fica entre 0 e 100. Não é um julgamento do empregador, da remuneração, nem de se você deve se candidatar. Os pontos abaixo são os pesos do código atual. Cloud & Ops usa a própria tabela, então uma vaga de React que só menciona Docker não ganha pontos de cloud.",
    signalColumn: "Sinal",
    pointsColumn: "Pontos",
    groups: {
      react: "Engenharia React",
      cloud: "Cloud & Ops",
      seniority: "Senioridade",
      role: "Foco do cargo",
      adjustment: "Modelo de trabalho, geografia e penalidades",
    },
    weightLabels: {
      senior: "Sênior",
      staff: "Staff",
      mid: "Pleno",
      junior: "Júnior",
      principal: "Principal",
      frontend: "Frontend",
      fullstack: "Fullstack",
      platform: "Cloud & Ops",
      ai: "IA e ML",
      forwardDeployed: "Forward Deployed",
      remote: "Remoto",
      brazil: "Brasil",
      latam: "América Latina",
      americas: "Américas",
      onsiteOnly: "Somente presencial",
      relocationRequired: "Mudança obrigatória",
      unrelatedStack: "Stack sem relação",
      unrelatedRole: "Cargo sem relação",
    },
    signalsTitle: "Como uma empresa ganha um sinal de contratação",
    signals: ({ multiple, recent, tech, days }) =>
      `Uma empresa é ordenada pelas vagas de engenharia ativas, não por uma página de marketing. As regras atuais marcam um sinal quando há pelo menos ${multiple} vagas de engenharia abertas, quando pelo menos ${recent} delas foram publicadas nos últimos ${days} dias, quando pelo menos ${tech} vagas batem com as tecnologias de foco, quando a contratação atravessa mais de uma entre frontend, backend e mobile, ou quando o título é de liderança, como staff, principal ou engineering manager. Abra a linha da empresa para ler esses sinais e os links de origem.`,
    useTitle: "Como usar as páginas",
    use: [
      "A página de empresas é o panorama do dia. Ordene pelas vagas mais recentes, pela quantidade de vagas abertas ou pelo nome. Expandir uma linha carrega as evidências e as vagas por trás da nota.",
      "A página de vagas lista cada papel. Filtros de tecnologia, senioridade, modelo de trabalho, país e pontuação mínima enxugam a lista. Abrir uma vaga mostra a pontuação de relevância, uma frase para cada sinal que a produziu e o texto citado da fonte.",
      "Ocultar vaga guarda a escolha só neste navegador. O contador ao lado do anúncio original é a soma de pessoas que abriram a fonte. Não há conta.",
    ],
    sourcesTitle: "De onde vêm os anúncios",
    sourcesNote:
      "Cada fonte abaixo é lida como um payload público. Nada é enviado em seu nome. A mesma lista está na página Sobre.",
    limitsTitle: "Limites",
    limits: [
      "O texto citado pertence à fonte que o publicou. Este site acrescenta a pontuação, os sinais de contratação, a deduplicação e os filtros. Confirme remuneração, fuso horário, tipo de contrato e como se candidatar na página original.",
      "Quando um peso muda no código, a tabela desta página mostra o número novo a partir dessa mesma tabela. Correções e sugestões de fonte vão para o e-mail do rodapé.",
    ],
  },
  privacy: {
    title: "Privacidade",
    introduction: "O que este site guarda e quais terceiros tratam dados. Não há contas.",
    sections: [
      {
        title: "O que este site guarda",
        paragraphs: [
          "O idioma escolhido fica num cookie primário, e as vagas ocultadas ficam no armazenamento local deste navegador. Abrir o anúncio original soma um no contador público da vaga.",
          "Se você assinar, guardamos e-mail, área, país, idioma e confirmação. A Resend envia os e-mails, e todo resumo tem um link de descadastro. Escreva para nós para excluir seus dados.",
        ],
      },
      {
        title: "Medição, publicidade e cookies",
        paragraphs: [
          "O Google Analytics, quando configurado, conta visualizações de página com cookies próprios. A hospedagem trata dados técnicos como o endereço IP, e erros podem ser enviados à Sentry.",
          "Este site pode exibir anúncios do Google AdSense. Fornecedores terceiros, incluindo o Google, usam cookies para veicular anúncios com base nas suas visitas anteriores a este e a outros sites.",
          "Você pode desativar a publicidade personalizada pelos links abaixo ou bloquear cookies no navegador.",
        ],
        links: [
          {
            label: "Configurações de anúncios do Google (adssettings.google.com)",
            href: AD_SETTINGS_URL,
          },
          { label: "Opções da AboutAds (www.aboutads.info)", href: AD_CHOICES_URL },
          { label: "Como o Google usa dados de sites parceiros", href: PARTNER_SITES_URL },
        ],
      },
      {
        title: "Seus direitos (LGPD e GDPR)",
        paragraphs: [
          "Você pode pedir para acessar, corrigir, excluir ou receber uma cópia dos seus dados, se opor ao tratamento ou revogar o consentimento. Escreva para nós ou reclame à autoridade de proteção de dados, como a ANPD.",
        ],
      },
    ],
    cookieLabel: "Cookie de idioma",
    analyticsLabel: "Medição do Analytics",
  },
  terms: {
    title: "Termos de Uso",
    introduction:
      "Ao usar este diretório gratuito de vagas remotas, você concorda com estes termos.",
    sections: [
      {
        title: "O serviço",
        paragraphs: [
          "Coletamos e pontuamos anúncios públicos de vagas. Não somos empregador nem recrutador e não recebemos candidaturas.",
          "O site é oferecido no estado em que se encontra. Anúncios e pontuações podem estar errados ou desatualizados, então confirme na fonte e nunca pague para se candidatar.",
        ],
      },
      {
        title: "Conteúdo e uso",
        paragraphs: [
          "Anúncios e marcas pertencem aos seus donos; escreva para corrigir ou remover os seus. Sites vinculados têm termos próprios. O código-fonte usa a licença AGPL-3.0.",
          "Não viole a lei, sobrecarregue o serviço, contorne suas proteções, envie spam ou inscreva o endereço de outra pessoa.",
        ],
      },
      {
        title: "Responsabilidade e mudanças",
        paragraphs: [
          "Na medida permitida por lei, o mantenedor não responde por perdas decorrentes do uso do site. Estes termos podem mudar, e continuar usando significa aceitá-los.",
        ],
      },
    ],
  },
  contact: {
    title: "Contato",
    introduction: "Este site é mantido por uma pessoa. O e-mail é o melhor canal.",
    sections: [
      {
        title: "Sobre o que escrever",
        paragraphs: [
          "Vagas erradas ou expiradas, sugestões de fontes, pedidos de privacidade e comentários. As issues do GitHub são públicas, então não inclua dados pessoais nelas.",
        ],
        links: [{ label: "Abrir uma issue no GitHub", href: ISSUES_URL }],
      },
    ],
  },
}

export const editorialFor = (locale: Locale = DEFAULT_LOCALE): Editorial =>
  locale === "pt-BR" ? PT_EDITORIAL : EN_EDITORIAL
