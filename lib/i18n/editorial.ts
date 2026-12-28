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
      "Remote Engineering Radar is a personal public site. It has no accounts and no application form. This page says what the site stores and which third parties run when a page loads.",
    sections: [
      {
        title: "What this site stores",
        paragraphs: [
          "The site does not ask for your name. Choosing a language stores that choice in a first-party cookie so the next visit stays in the same language.",
          "View original job adds one to a counter stored with that listing. The page shows the total. The request sends the job id only.",
          "Hide job writes that id into local storage in this browser. The server does not receive the list.",
          "If you subscribe to a lane, we store your email, chosen focus and country, language, and confirmation status. Resend sends the confirmation and daily digest. Every digest has an unsubscribe link served by this site; it marks your address as unsubscribed at Resend and clears your confirmation here, which stops future emails. The link carries a signed code, not your email; contact us at the address below to request deletion of your stored preferences.",
        ],
      },
      {
        title: "Measurement",
        paragraphs: [
          "Google Analytics counts page views when a measurement id is configured. That id is listed below when present, and Google Analytics sets its own cookies. This site does not sell a separate export of your identity.",
        ],
      },
      {
        title: "Advertising and cookies",
        paragraphs: [
          "This site may show ads served by Google AdSense. Third-party vendors, including Google, use cookies to serve ads based on your prior visits to this website or other websites.",
          "Google's advertising cookies let Google and its partners serve ads to you based on your visits to this site and to other sites on the internet. Those vendors process that data under their own privacy policies.",
          "You can opt out of personalized advertising in Google Ads Settings, and opt out of some third-party vendors' use of cookies for personalized advertising at AboutAds. You may still see ads that are not personalized.",
        ],
        links: [
          { label: "Google Ads Settings (adssettings.google.com)", href: AD_SETTINGS_URL },
          { label: "AboutAds choices (www.aboutads.info)", href: AD_CHOICES_URL },
          {
            label: "How Google uses data from sites that use its services",
            href: PARTNER_SITES_URL,
          },
        ],
      },
      {
        title: "Consent and your rights (LGPD and GDPR)",
        paragraphs: [
          "The daily newsletter is sent only after you confirm your address, and you can withdraw that consent with the unsubscribe link. Where the law requires consent for advertising or analytics cookies, you can refuse or withdraw it. You can also block or delete cookies in your browser settings.",
          "Under Brazil's LGPD and the EU and UK GDPR you can ask to confirm whether your data is processed, and to access, correct, delete, or receive a copy of it. You can also ask who it is shared with, object to processing, and withdraw consent.",
          "Send a request to the email below. You can also complain to your data protection authority, such as the ANPD in Brazil.",
          "The hosting provider processes technical request data, such as your IP address, to serve pages. Error reports may be sent to Sentry to diagnose failures.",
        ],
      },
      {
        title: "Job listings",
        paragraphs: [
          "The listing text on a role page is quoted from the public source named there. It is stored so the role can be read here and so the score can be checked against the same words. The radar does not contact employers for you.",
        ],
      },
      {
        title: "Contact",
        paragraphs: [
          "Questions about this page, or a correction to a listing, go to the email below. The personal site in the footer is the same maintainer.",
        ],
      },
    ],
    cookieLabel: "Language cookie",
    analyticsLabel: "Analytics measurement",
  },
  terms: {
    title: "Terms of Use",
    introduction:
      "Remote Engineering Radar is a free directory of remote job listings. By using it you agree to these terms.",
    sections: [
      {
        title: "What the service is",
        paragraphs: [
          "The radar collects, filters, and scores public job listings. It is not an employer or a recruiter, it does not accept applications, and it takes no part in any hiring decision.",
        ],
      },
      {
        title: "Third-party links",
        paragraphs: [
          "Listings link to job boards, applicant tracking systems, and company sites run by others. Their content, terms, and privacy practices are their own, and you use them at your own risk.",
        ],
      },
      {
        title: "No guarantee of availability or accuracy",
        paragraphs: [
          "A role may be filled, changed, or removed before the radar updates. Scores and hiring signals are automated estimates. Confirm every detail at the original source, and never pay anyone to apply for a job.",
          "The site is provided as is and as available, and it may change, be interrupted, or end at any time.",
        ],
      },
      {
        title: "Intellectual property",
        paragraphs: [
          "Listing text, company names, and trademarks belong to their owners. The radar's source code is published under the AGPL-3.0 license, and these terms do not limit the rights that license grants.",
          "If you own content shown here and want it corrected or removed, write to the email below.",
        ],
      },
      {
        title: "Acceptable use",
        paragraphs: [
          "Do not use the site to break the law, disrupt or overload the service, bypass its protections, send spam, or subscribe an address that is not yours.",
        ],
      },
      {
        title: "Limitation of liability",
        paragraphs: [
          "To the extent the law allows, the maintainer is not liable for losses that come from using the site, relying on a listing, or dealing with a third party found through it. Nothing here limits rights that the law does not allow to be limited.",
        ],
      },
      {
        title: "Changes to these terms",
        paragraphs: [
          "These terms may change. The current version is the one on this page, and continuing to use the site after a change means you accept it.",
        ],
      },
    ],
  },
  contact: {
    title: "Contact",
    introduction:
      "Remote Engineering Radar is maintained by one person. Email is the best channel.",
    sections: [
      {
        title: "What to write about",
        paragraphs: [
          "Broken, expired, or wrong job listings: include the link to the role.",
          "Company or source requests: tell us which public job board to add, correct, or remove.",
          "Privacy, LGPD, and GDPR requests: say what you want done and use the email address the request is about.",
          "General feedback and suggestions are welcome.",
        ],
      },
      {
        title: "What to expect",
        paragraphs: [
          "Replies usually take a few days and are not guaranteed for general messages. Privacy requests are answered within the deadlines set by the applicable law.",
          "GitHub issues are public, so do not put personal data in them.",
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
    introduction:
      "O Remote Engineering Radar é um site público pessoal. Não há contas nem formulário de candidatura. Esta página diz o que o site guarda e quais terceiros rodam quando uma página carrega.",
    sections: [
      {
        title: "O que este site guarda",
        paragraphs: [
          "O site não pede o seu nome. Escolher um idioma guarda essa escolha num cookie primário para a próxima visita continuar no mesmo idioma.",
          "Ver vaga original soma um num contador guardado com aquele anúncio. A página mostra o total. O pedido envia só o id da vaga.",
          "Ocultar vaga grava esse id no armazenamento local deste navegador. O servidor não recebe a lista.",
          "Se você assinar uma lane, guardamos seu e-mail, área e país escolhidos, idioma e confirmação. A Resend envia a confirmação e o resumo diário. Todo resumo tem um link de descadastro servido por este site; ele marca seu endereço como descadastrado na Resend e apaga sua confirmação aqui, o que interrompe os envios. O link leva um código assinado, não o seu e-mail; para pedir a exclusão das preferências guardadas, contate o e-mail abaixo.",
        ],
      },
      {
        title: "Medição",
        paragraphs: [
          "O Google Analytics conta visualizações de página quando um id de medição está configurado. Esse id aparece abaixo quando estiver presente, e o Google Analytics define os próprios cookies. Este site não vende uma exportação separada da sua identidade.",
        ],
      },
      {
        title: "Publicidade e cookies",
        paragraphs: [
          "Este site pode exibir anúncios veiculados pelo Google AdSense. Fornecedores terceiros, incluindo o Google, usam cookies para veicular anúncios com base nas suas visitas anteriores a este ou a outros sites.",
          "Os cookies de publicidade permitem que o Google e seus parceiros veiculem anúncios para você com base nas suas visitas a este site e a outros sites na internet. Esses fornecedores tratam os dados segundo as próprias políticas de privacidade.",
          "Você pode desativar a publicidade personalizada nas Configurações de anúncios do Google, e desativar o uso de cookies para publicidade personalizada por alguns fornecedores terceiros na AboutAds. Anúncios não personalizados ainda podem aparecer.",
        ],
        links: [
          {
            label: "Configurações de anúncios do Google (adssettings.google.com)",
            href: AD_SETTINGS_URL,
          },
          { label: "Opções da AboutAds (www.aboutads.info)", href: AD_CHOICES_URL },
          {
            label: "Como o Google usa dados de sites que utilizam seus serviços",
            href: PARTNER_SITES_URL,
          },
        ],
      },
      {
        title: "Consentimento e seus direitos (LGPD e GDPR)",
        paragraphs: [
          "A newsletter diária só é enviada depois que você confirma o endereço, e você pode retirar esse consentimento pelo link de descadastro. Quando a lei exigir consentimento para cookies de publicidade ou medição, você pode recusar ou retirar. Também é possível bloquear ou apagar cookies nas configurações do navegador.",
          "Pela LGPD no Brasil e pelo GDPR na União Europeia e no Reino Unido, você pode pedir a confirmação do tratamento dos seus dados, e acessar, corrigir, excluir ou receber uma cópia deles. Também pode perguntar com quem são compartilhados, se opor ao tratamento e revogar o consentimento.",
          "Envie o pedido para o e-mail abaixo. Você também pode reclamar à autoridade de proteção de dados, como a ANPD no Brasil.",
          "O provedor de hospedagem processa dados técnicos da requisição, como o endereço IP, para entregar as páginas. Relatórios de erro podem ser enviados à Sentry para diagnosticar falhas.",
        ],
      },
      {
        title: "Anúncios de vagas",
        paragraphs: [
          "O texto na página de uma vaga é citado da fonte pública nomeada ali. Ele fica guardado para a vaga ser lida aqui e para a pontuação ser conferida contra as mesmas palavras. O radar não contata empregadores por você.",
        ],
      },
      {
        title: "Contato",
        paragraphs: [
          "Dúvidas sobre esta página, ou uma correção de anúncio, vão para o e-mail abaixo. O site pessoal no rodapé é do mesmo mantenedor.",
        ],
      },
    ],
    cookieLabel: "Cookie de idioma",
    analyticsLabel: "Medição do Analytics",
  },
  terms: {
    title: "Termos de Uso",
    introduction:
      "O Remote Engineering Radar é um diretório gratuito de vagas remotas. Ao usar o site, você concorda com estes termos.",
    sections: [
      {
        title: "O que é o serviço",
        paragraphs: [
          "O radar coleta, filtra e pontua anúncios públicos de vagas. Ele não é empregador nem recrutador, não recebe candidaturas e não participa de nenhuma decisão de contratação.",
        ],
      },
      {
        title: "Links de terceiros",
        paragraphs: [
          "Os anúncios levam a sites de vagas, sistemas de recrutamento e sites de empresas operados por terceiros. O conteúdo, os termos e as práticas de privacidade são deles, e o uso é por sua conta e risco.",
        ],
      },
      {
        title: "Sem garantia de disponibilidade ou exatidão",
        paragraphs: [
          "Uma vaga pode ser preenchida, alterada ou removida antes de o radar atualizar. Pontuações e sinais de contratação são estimativas automáticas. Confirme cada detalhe na fonte original e nunca pague a ninguém para se candidatar a uma vaga.",
          "O site é oferecido no estado em que se encontra e conforme disponível, e pode mudar, ser interrompido ou encerrado a qualquer momento.",
        ],
      },
      {
        title: "Propriedade intelectual",
        paragraphs: [
          "Textos de anúncios, nomes de empresas e marcas pertencem aos seus donos. O código-fonte do radar é publicado sob a licença AGPL-3.0, e estes termos não limitam os direitos que essa licença concede.",
          "Se você é titular de um conteúdo exibido aqui e quer correção ou remoção, escreva para o e-mail abaixo.",
        ],
      },
      {
        title: "Uso aceitável",
        paragraphs: [
          "Não use o site para violar a lei, prejudicar ou sobrecarregar o serviço, contornar suas proteções, enviar spam ou inscrever um endereço que não é seu.",
        ],
      },
      {
        title: "Limitação de responsabilidade",
        paragraphs: [
          "Na medida permitida por lei, o mantenedor não responde por perdas decorrentes do uso do site, da confiança em um anúncio ou de tratativas com terceiros encontrados por meio dele. Nada aqui limita direitos que a lei não permite limitar.",
        ],
      },
      {
        title: "Mudanças nestes termos",
        paragraphs: [
          "Estes termos podem mudar. A versão vigente é a desta página, e continuar usando o site depois de uma mudança significa que você a aceita.",
        ],
      },
    ],
  },
  contact: {
    title: "Contato",
    introduction: "O Remote Engineering Radar é mantido por uma pessoa. O e-mail é o melhor canal.",
    sections: [
      {
        title: "Sobre o que escrever",
        paragraphs: [
          "Vagas quebradas, expiradas ou erradas: inclua o link da vaga.",
          "Pedidos sobre empresas ou fontes: diga qual site público de vagas adicionar, corrigir ou remover.",
          "Pedidos de privacidade, LGPD e GDPR: diga o que deseja e use o endereço de e-mail a que o pedido se refere.",
          "Comentários e sugestões em geral são bem-vindos.",
        ],
      },
      {
        title: "O que esperar",
        paragraphs: [
          "As respostas costumam levar alguns dias e não são garantidas para mensagens gerais. Pedidos de privacidade são respondidos nos prazos previstos na lei aplicável.",
          "As issues do GitHub são públicas, então não inclua dados pessoais nelas.",
        ],
        links: [{ label: "Abrir uma issue no GitHub", href: ISSUES_URL }],
      },
    ],
  },
}

export const editorialFor = (locale: Locale = DEFAULT_LOCALE): Editorial =>
  locale === "pt-BR" ? PT_EDITORIAL : EN_EDITORIAL
