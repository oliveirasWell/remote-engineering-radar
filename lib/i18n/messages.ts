export const LOCALE_COOKIE = "remote-engineering-radar-locale"
export const LOCALES = ["en", "pt-BR"] as const
export type Locale = (typeof LOCALES)[number]
export const DEFAULT_LOCALE: Locale = "en"

export const EN_MESSAGES = {
  app: {
    name: "Remote Engineering Radar",
    shareImageAlt:
      "Remote Engineering Radar on a monitor in a dark office, city skyline at dusk through the window",
    focusStack:
      "React, TypeScript, Node.js, GraphQL, React Native, AI & ML, Forward Deployed, and Cloud & Ops",
    description:
      "Remote senior tech jobs and the companies hiring for them: React Engineering (React, TypeScript, Node.js, GraphQL, React Native), AI & ML, Forward Deployed, Cloud & Ops, Product, and Data Annotation, with Brazil and LATAM filters.",
  },
  navigation: {
    label: "Main navigation",
    companies: "Companies",
    jobs: "Jobs",
    companyDirectory: "Company directory",
    guide: "How it works",
    reports: "Weekly reports",
    about: "About",
    area: "Area",
    privacy: "Privacy",
    terms: "Terms",
    contact: "Contact",
    footer: "Site information",
    language: "Language",
    languages: { en: "English", "pt-BR": "Português (Brasil)" },
    github: "GitHub",
  },
  newsletter: {
    title: "Subscribe to this lane",
    description:
      "Get a morning email with new jobs for this focus and country. Confirm your address first; unsubscribe in any email.",
    email: "Email address",
    submit: "Subscribe",
    sending: "Sending…",
    sent: "Check your inbox for the confirmation link.",
    error: "Could not subscribe right now. Please try again later.",
    emailInArea: "Get these jobs by email",
    laneScope: (lane: string) => `Following: ${lane}.`,
    contexts: {
      company: {
        title: "More remote engineering roles by email",
        description:
          "Pick a focus and get new jobs from all companies each morning. Confirm your address first; unsubscribe in any email.",
      },
      hub: {
        title: "Get new remote jobs by email",
        description:
          "A morning email with new jobs for one focus area. Confirm your address first; unsubscribe in any email.",
      },
      report: {
        title: "Don't wait for the next report",
        description:
          "Pick a focus and get new remote jobs each morning. Confirm your address first; unsubscribe in any email.",
      },
    },
    digest: {
      subject: "Today's remote jobs",
      preview: "New remote jobs for your saved lane.",
      intro: "Jobs for your saved lane",
      seeAll: "See all jobs in this lane",
      home: "Home",
      unsubscribe: "Unsubscribe",
    },
    unsubscribePage: {
      title: "Unsubscribe from the daily job email?",
      submit: "Unsubscribe",
      done: "You are unsubscribed. No more daily job emails will be sent.",
      invalid: "This unsubscribe link is not valid. Use the link in your most recent email.",
      unavailable: "Could not unsubscribe right now. Please try again later.",
    },
  },
  home: {
    subtitle:
      "Companies hiring remote senior talent in React, TypeScript, Node.js, GraphQL and React Native, AI & ML, Forward Deployed, Cloud & Ops, Product, and Data Annotation.",
    overview:
      "Companies on this page are rebuilt from public posts each day. A row is here because its remote roles match a focus area and show a hiring signal. Open a row for the evidence, or open a job to read the quoted listing and the score behind it.",
    filteredScope: (scope: string) =>
      `This view is limited to ${scope}. Hiring signals and the daily update are the same as the full radar.`,
    companiesToWatch: "Companies to watch",
    relevantJobs: "Relevant jobs",
    newestJobs: "Newest remote jobs",
    openTo: (place: string) => `Jobs open to ${place}`,
    seeAllJobs: (count: number) => `See all ${count} jobs`,
    openRoles: (count: number) => `${count} ${count === 1 ? "open role" : "open roles"}`,
    evidence: "Evidence / sources",
    countryFilterLabel: "Country",
    countryAll: "All countries",
    sortLabel: "Sort",
    sortOptions: {
      default: "Newest jobs",
      jobs: "Open roles",
      name: "Name (A–Z)",
    },
    newJobs: (count: number) =>
      count === 1 ? "1 new job in the last update" : `${count} new jobs in the last update`,
    loading: "Loading companies…",
  },
  jobs: {
    title: "Jobs",
    subtitle:
      "Search remote senior openings in React, TypeScript, Node.js, GraphQL and React Native, AI & ML, Forward Deployed, Cloud & Ops, Product, and Data Annotation.",
    curation:
      "Each row is a remote role from the current listing window. Open it for the text quoted from the source and the reasons it scored.",
    metaTitle: "Remote React, AI, Forward Deployed & Cloud Jobs",
    filtersHeading: "Filters",
    resultsHeading: "Results",
    focusLabel: "Focus area",
    focusAll: "All roles",
    technology: "Technology",
    seniority: "Seniority",
    remote: "Remote policy",
    country: "Country",
    anyOption: "Any",
    minimumScore: "Minimum score",
    apply: "Apply filters",
    search: "Search by job title or company",
    resultCount: (total: number, page: number, pages: number) =>
      `${total.toLocaleString("en")} ${total === 1 ? "job" : "jobs"}${pages > 1 ? `, page ${page} of ${pages}` : ""}`,
    paginationLabel: "Pagination",
    previousPage: "Previous page",
    nextPage: "Next page",
    empty: "No active jobs match these filters. Try fewer words or remove a filter.",
    clearFilters: "Clear filters",
    emptyPage: "There are no jobs on this page.",
    firstPage: "Go to page 1",
    notFound: "This job is inactive or was not found.",
    backToJobs: "Back to jobs",
    loading: "Loading jobs…",
    sortLabel: "Sort jobs",
    sortOptions: {
      newest: "Newest first",
      relevance: "Most relevant",
    },
  },
  companies: {
    title: "Companies hiring remotely",
    introduction: "Every company with an open remote role in the current listing window.",
    profile: "Company page",
    technologies: "Technologies",
    locations: "Countries and regions",
    openJobs: "Open jobs",
    notFound: "This company has no open jobs or was not found.",
    back: "Back to companies",
    metaTitle: (name: string) => `Remote jobs at ${name}`,
    metaDescription: (name: string, count: number) =>
      `${count} open remote ${count === 1 ? "job" : "jobs"} at ${name}, from public listings.`,
  },
  hub: {
    curation:
      "The radar reads public job listings daily and keeps remote roles posted within the last 30 days.",
    totalJobs: (count: number) =>
      `${count.toLocaleString("en")} active ${count === 1 ? "job" : "jobs"} in this view`,
    topCompanies: "Top hiring companies",
    countryScope: (places: string) => `Remote roles whose listings are tagged ${places}.`,
    seniorityScope: (level: string) => `Remote tech roles whose listing reads as ${level} level.`,
    focus: {
      engineering:
        "Software roles centered on React, TypeScript, Node.js, GraphQL and React Native.",
      ai: "Engineers, developers, architects and scientists whose title names AI or machine learning work.",
      "forward-deployed":
        "Engineers who deploy and adapt software with customers, including applied AI roles.",
      "cloud-ops": "Platform, DevOps and infrastructure roles built on cloud tooling.",
      mobile: "Mobile app roles, including iOS, Android and cross-platform work.",
      "data-annotation": "AI training, data labeling and RLHF work.",
      product: "Product manager and product owner roles.",
      recruiting: "Recruiter, sourcer and talent acquisition roles.",
    },
  },
  reports: {
    title: "Weekly market reports",
    introduction: "Remote tech jobs week by week, counted from the listings the radar has stored.",
    empty: "No weekly report is available yet.",
    back: "All weekly reports",
    weekTitle: (week: string) => `Remote job market report ${week}`,
    jobCount: (count: number) =>
      `${count.toLocaleString("en")} remote ${count === 1 ? "job" : "jobs"}`,
    overview: (range: string, jobs: number, companies: number) =>
      `The radar holds ${jobs.toLocaleString("en")} remote ${jobs === 1 ? "job" : "jobs"} from ${companies.toLocaleString("en")} ${companies === 1 ? "company" : "companies"} dated ${range}.`,
    inProgress: "This week is still in progress, so these numbers can change.",
    method:
      "Jobs count in the UTC week of their posting date, or of their first sighting when the source gives none. Links to jobs show what is listed today, not only this week.",
  },
  jobDetailMeta: {
    title: (title: string, company: string | null) => (company ? `${title} at ${company}` : title),
    workModel: (model: string) => `Work model: ${model}`,
    technologies: (names: string) => `Technologies: ${names}`,
    location: (place: string) => `Location: ${place}`,
  },
  seo: {
    homeTitle: "Remote React, AI & Forward Deployed Jobs",
    countryCompaniesTitle: (place: string) => `Remote tech companies hiring – ${place}`,
    countryCompaniesDescription: (place: string) =>
      `Companies with open remote senior roles in React Engineering, AI & ML, Forward Deployed, Cloud & Ops, Product, and Data Annotation – ${place}. Updated daily.`,
    focusCompaniesTitle: (track: string) => `Companies hiring remote ${track} roles`,
    focusCompaniesDescription: (track: string) =>
      `Companies with open remote senior ${track} roles, ranked by hiring signal. Updated daily.`,
    countryJobsTitle: (place: string) => `Remote tech jobs – ${place}`,
    countryJobsDescription: (place: string) =>
      `Remote senior React Engineering, AI & ML, Forward Deployed, Cloud & Ops, Product, and Data Annotation jobs – ${place}. Updated daily.`,
    focusJobsTitle: (track: string) => `Remote ${track} jobs`,
    focusJobsDescription: (track: string) =>
      `Remote senior ${track} jobs from public job boards. Updated daily.`,
    seniorityJobsTitle: (level: string) => `Remote ${level} tech jobs`,
    seniorityJobsDescription: (level: string) =>
      `Remote ${level}-level tech jobs from public job boards. Updated daily.`,
  },
  focus: {
    engineering: "React Engineering",
    ai: "AI & ML",
    "forward-deployed": "Forward Deployed",
    "cloud-ops": "Cloud & Ops",
    mobile: "Mobile",
    "data-annotation": "Data Annotation",
    product: "Product",
    recruiting: "Recruiting",
  },
  countries: {
    brazil: "Brazil",
    chile: "Chile",
    argentina: "Argentina",
    mexico: "Mexico",
    colombia: "Colombia",
    "united-states": "United States",
    ukraine: "Ukraine",
    india: "India",
    egypt: "Egypt",
    pakistan: "Pakistan",
    latam: "LATAM",
    worldwide: "Worldwide",
  },
  seniority: {
    junior: "junior",
    mid: "mid",
    senior: "senior",
    staff: "staff",
    principal: "principal",
  },
  remote: { remote: "remote", hybrid: "hybrid", onsite: "onsite" },
  jobReasons: {
    Senior: "Senior",
    Staff: "Staff",
    "Mid-level": "Mid-level",
    Junior: "Junior",
    Frontend: "Frontend",
    Fullstack: "Fullstack",
    Platform: "Cloud & Ops",
    AI: "AI & ML",
    "Forward Deployed": "Forward Deployed",
    Remote: "Remote",
    "On-site only": "On-site only",
    Brazil: "Brazil",
    LATAM: "LATAM",
    Americas: "Americas",
    "Relocation required": "Relocation required",
    "Unrelated stack": "Unrelated stack",
    "Unrelated role": "Unrelated role",
  },
  jobCard: {
    hideAction: "Hide job",
    hideConfirmation: "Hide this job? You will not see it again in this browser.",
    viewOriginal: "View original job",
    postedLabel: "Posted",
    unknownCompany: "Unknown company",
    clickedCount: (count: number) =>
      count === 1 ? "1 person already clicked" : `${count} people already clicked`,
  },
  companyCard: {
    hiringSignalLabel: "Hiring signal",
    signalsLabel: "Signals:",
    viewCompany: "View company",
    openRolesSuffix: "engineering positions currently open",
    summaries: {
      "Strong hiring signal": "Strong hiring signal",
      "Company is actively expanding engineering hiring.":
        "Company is actively expanding engineering hiring.",
    },
    kindLabels: {
      product: "Product",
      consultancy: "Consultancy",
      staffing: "Staffing",
    },
  },
  report: {
    emptyCompanies: "No companies to watch yet.",
    browseJobs: "Browse all jobs",
    error: "The report could not be loaded from the database.",
    detailsLoading: "Loading company details…",
    detailsError: "Company details could not be loaded.",
    unknownTime: "Unknown",
    updated: (value: string) => `Updated: ${value}`,
  },
  globalError: {
    title: "Something went wrong",
    description: "The page could not be rendered. Trying again may be enough.",
    retry: "Try again",
  },
  jobDetail: {
    score: (score: number) => `Relevance score: ${score} out of 100`,
    save: "Save to my area",
    reasonsTitle: "Why this score",
    technology: (name: string) =>
      `${name} is named in the public listing and adds its weight on the focus table.`,
    listingTitle: "Listing text",
    listingAttribution: (source: string) =>
      `Quoted from the public ${source} listing. This site did not write it.`,
    listingMissing:
      "This source did not include a public description we could store. The score uses the title, location, seniority, and technologies only. Read the original listing before you decide.",
    verify:
      "The radar does not accept applications. Confirm compensation, time zone, and the application path on the original listing.",
    reasonText: {
      Senior:
        "The title reads as senior. Senior titles gain points because this radar is built for senior roles.",
      Staff:
        "The title reads as staff. Staff titles gain points, a step under senior, because they sit next to the senior work this radar tracks.",
      "Mid-level":
        "The title reads as mid-level. Mid-level roles lose points because the radar is aimed at senior work.",
      Junior: "The title reads as junior. Junior roles are heavily down-ranked.",
      Frontend: "The role is classified as frontend, one of the focus areas, which adds points.",
      Fullstack: "The role is classified as fullstack, one of the focus areas, which adds points.",
      Platform:
        "The role is classified as Cloud & Ops. Cloud technologies are scored on their own table, not the React table.",
      AI: "The title names an AI or machine learning engineering role, one of the focus areas, which adds points.",
      "Forward Deployed":
        "The title names a forward deployed engineering role, one of the focus areas, which adds points.",
      Remote: "The listing is remote. Only remote roles stay on the public pages.",
      "On-site only":
        "The listing reads as on-site only, which removes a large share of the score.",
      Brazil: "The public text names Brazil or a Brazilian place, which adds geography points.",
      LATAM: "The public text is open to Latin America, which adds geography points.",
      Americas: "The public text is open to the Americas, which adds geography points.",
      "Relocation required": "The listing requires relocation, which is down-ranked.",
      "Unrelated stack": "The technologies sit outside the focus stacks, which is down-ranked.",
      "Unrelated role": "The role sits outside the focus areas, which is down-ranked.",
    },
  },
  about: {
    title: "About the radar",
    introduction:
      "A daily overview of remote engineering opportunities, with links to the original sources.",
    sourcesTitle: "Sources",
    sourcesIntro:
      "We ingest public listings only. Each source is fetched as JSON or an embedded public payload — no applications are submitted on your behalf.",
    sources: [
      {
        name: "Greenhouse",
        description: "Public boards of companies on the radar, via the Greenhouse API.",
      },
      {
        name: "Ashby",
        description: "Public boards of companies on the radar, via the Ashby API.",
      },
      {
        name: "Lever",
        description: "Public boards of companies on the radar, via the Lever API.",
      },
      {
        name: "GetOnBrd",
        description: "Public programming-category API (LATAM-focused boards).",
      },
      {
        name: "Hacker News",
        description: "Algolia search over the latest “Who is hiring?” thread comments.",
      },
      {
        name: "Himalayas",
        description: "Public remote jobs API (bounded recent pages).",
      },
      {
        name: "Jobicy",
        description: "Public remote engineering feed (count-limited).",
      },
      {
        name: "We Work Remotely",
        description:
          "Public RSS category feeds (recent postings); each job links to its We Work Remotely page.",
      },
      {
        name: "Real Work From Anywhere",
        description:
          "Public RSS category feeds (recent postings); each job links to its Real Work From Anywhere page.",
      },
      {
        name: "SmartRecruiters",
        description:
          "Public Posting API of a curated list of company career sites (remote postings).",
      },
      {
        name: "frontendbr",
        description: "Open issues from the frontendbr/vagas GitHub repository.",
      },
      {
        name: "backend-br",
        description: "Open issues from the backend-br/vagas GitHub repository.",
      },
      {
        name: "react-brasil",
        description: "Open issues from the react-brasil/vagas GitHub repository.",
      },
      {
        name: "quave",
        description: "Open issues from the quavedev/join GitHub repository.",
      },
      {
        name: "Y Combinator",
        description:
          "Public Work at a Startup listing pages for remote software-engineering roles.",
      },
      {
        name: "Jooble",
        description:
          "Jooble partner API for recruiting roles in Brazil; each role links to its Jooble page.",
      },
    ],
    freshnessTitle: "Freshness and scope",
    freshness:
      "Ingestion runs once daily through GitHub Actions. Listings can be up to 24 hours out of date.",
    scope: "Only remote roles posted within the last 30 days are shown, across all focus areas.",
    scoringTitle: "Signals, not endorsements",
    scoring: "Scores are heuristics over public text — not endorsements of a company or role.",
    scoringJob:
      "The radar tracks six focus areas. React Engineering and Cloud & Ops are scored on equal footing: React Engineering favors React, TypeScript, Node.js, GraphQL, and React Native; Cloud & Ops favors AWS, Kubernetes, Terraform, Docker, Azure, and GCP. AI & ML groups AI, machine learning, and LLM engineers and scientists. Forward Deployed groups engineers who deploy with customers, including applied AI roles. Data Annotation groups AI training, data labeling, and RLHF roles. Product groups product manager and product owner roles. All six favor senior/staff titles, remote work, and Brazil/LATAM/Americas geography. Junior, onsite-only, relocation-required, and unrelated stacks are heavily down-ranked.",
    scoringCompany:
      "Company hiring score aggregates active engineering openings, recent posting bursts, relevant tech matches, and leadership roles — again from public listings only.",
    applications:
      "The radar does not accept applications. Follow the original job links to check the details and apply directly at the source.",
    contactTitle: "Contact",
    contact:
      "Questions, corrections, or source suggestions — email works best. The personal site has more context on other work.",
    contactEmailLabel: "Email",
    contactSiteLabel: "Personal site",
    repositoryTitle: "Open source",
    repository: "Explore the code and how the radar works on GitHub.",
  },
}
export const PT_BR_MESSAGES: typeof EN_MESSAGES = {
  app: {
    name: "Remote Engineering Radar",
    shareImageAlt:
      "Remote Engineering Radar em um monitor em um escritório escuro, com a cidade ao anoitecer pela janela",
    focusStack:
      "React, TypeScript, Node.js, GraphQL, React Native, IA e ML, Forward Deployed e Cloud & Ops",
    description:
      "Vagas remotas sênior de tecnologia e as empresas que estão contratando: Engenharia React (React, TypeScript, Node.js, GraphQL, React Native), IA e ML, Forward Deployed, Cloud & Ops, Produto e Anotação de Dados, com filtros para Brasil e LATAM.",
  },
  navigation: {
    label: "Navegação principal",
    companies: "Empresas",
    jobs: "Vagas",
    companyDirectory: "Diretório de empresas",
    guide: "Como funciona",
    reports: "Relatórios semanais",
    about: "Sobre",
    area: "Área",
    privacy: "Privacidade",
    terms: "Termos",
    contact: "Contato",
    footer: "Informações do site",
    language: "Idioma",
    languages: { en: "English", "pt-BR": "Português (Brasil)" },
    github: "GitHub",
  },
  newsletter: {
    title: "Assine esta lane",
    description:
      "Receba pela manhã as vagas novas desta área e país. Confirme seu e-mail antes; descadastre-se por qualquer mensagem.",
    email: "Seu e-mail",
    submit: "Assinar",
    sending: "Enviando…",
    sent: "Confira o link de confirmação no seu e-mail.",
    error: "Não foi possível assinar agora. Tente novamente mais tarde.",
    emailInArea: "Receber essas vagas por email",
    laneScope: (lane: string) => `Acompanhando: ${lane}.`,
    contexts: {
      company: {
        title: "Mais vagas remotas de engenharia por e-mail",
        description:
          "Escolha uma área e receba pela manhã as vagas novas de todas as empresas. Confirme seu e-mail antes; descadastre-se por qualquer mensagem.",
      },
      hub: {
        title: "Receba vagas remotas novas por e-mail",
        description:
          "Um e-mail pela manhã com as vagas novas de uma área. Confirme seu e-mail antes; descadastre-se por qualquer mensagem.",
      },
      report: {
        title: "Não espere o próximo relatório",
        description:
          "Escolha uma área e receba pela manhã as vagas remotas novas. Confirme seu e-mail antes; descadastre-se por qualquer mensagem.",
      },
    },
    digest: {
      subject: "Vagas remotas de hoje",
      preview: "Vagas remotas novas da sua lane.",
      intro: "Vagas da sua lane",
      seeAll: "Ver todas as vagas desta lane",
      home: "Início",
      unsubscribe: "Descadastrar",
    },
    unsubscribePage: {
      title: "Cancelar o e-mail diário de vagas?",
      submit: "Descadastrar",
      done: "Descadastro feito. Você não receberá mais o e-mail diário de vagas.",
      invalid: "Este link de descadastro não é válido. Use o link do e-mail mais recente.",
      unavailable: "Não foi possível descadastrar agora. Tente novamente mais tarde.",
    },
  },
  home: {
    subtitle:
      "Empresas contratando profissionais sênior para trabalho remoto em React, TypeScript, Node.js, GraphQL e React Native, IA e ML, Forward Deployed, Cloud & Ops, Produto e Anotação de Dados.",
    overview:
      "As empresas desta página são reconstruídas todo dia a partir de anúncios públicos. Uma linha aparece porque as vagas remotas batem com uma área de foco e mostram um sinal de contratação. Abra a linha para ver as evidências, ou abra uma vaga para ler o texto citado e a pontuação.",
    filteredScope: (scope: string) =>
      `Esta visão está limitada a ${scope}. Os sinais de contratação e a atualização diária são os mesmos do radar completo.`,
    companiesToWatch: "Empresas para acompanhar",
    relevantJobs: "Vagas relevantes",
    newestJobs: "Vagas remotas mais recentes",
    openTo: (place: string) => `Vagas abertas: ${place}`,
    seeAllJobs: (count: number) => `Ver todas as ${count} vagas`,
    openRoles: (count: number) => `${count} ${count === 1 ? "vaga aberta" : "vagas abertas"}`,
    evidence: "Evidências / fontes",
    countryFilterLabel: "País",
    countryAll: "Todos os países",
    sortLabel: "Ordenar",
    sortOptions: {
      default: "Vagas mais recentes",
      jobs: "Vagas abertas",
      name: "Nome (A–Z)",
    },
    newJobs: (count: number) =>
      count === 1
        ? "1 vaga nova na última atualização"
        : `${count} vagas novas na última atualização`,
    loading: "Carregando empresas…",
  },
  jobs: {
    title: "Vagas",
    subtitle:
      "Busque vagas remotas sênior em React, TypeScript, Node.js, GraphQL e React Native, IA e ML, Forward Deployed, Cloud & Ops, Produto e Anotação de Dados.",
    curation:
      "Cada linha é uma vaga remota da janela atual de listagem. Abra para ver o texto citado da fonte e os motivos da pontuação.",
    metaTitle: "Vagas remotas em React, IA, Forward Deployed e Cloud",
    filtersHeading: "Filtros",
    resultsHeading: "Resultados",
    focusLabel: "Área de foco",
    focusAll: "Todas as áreas",
    technology: "Tecnologia",
    seniority: "Senioridade",
    remote: "Modelo de trabalho",
    country: "País",
    anyOption: "Qualquer",
    minimumScore: "Pontuação mínima",
    apply: "Aplicar filtros",
    search: "Buscar por cargo ou empresa",
    resultCount: (total: number, page: number, pages: number) =>
      `${total.toLocaleString("pt-BR")} ${total === 1 ? "vaga" : "vagas"}${pages > 1 ? `, página ${page} de ${pages}` : ""}`,
    paginationLabel: "Paginação",
    previousPage: "Página anterior",
    nextPage: "Próxima página",
    empty:
      "Nenhuma vaga ativa corresponde a estes filtros. Tente menos palavras ou remova um filtro.",
    clearFilters: "Limpar filtros",
    emptyPage: "Não há vagas nesta página.",
    firstPage: "Ir para a página 1",
    notFound: "Esta vaga está inativa ou não foi encontrada.",
    backToJobs: "Voltar para vagas",
    loading: "Carregando vagas…",
    sortLabel: "Ordenar vagas",
    sortOptions: {
      newest: "Mais recentes",
      relevance: "Maior relevância",
    },
  },
  companies: {
    title: "Empresas com vagas remotas",
    introduction: "Todas as empresas com vaga remota aberta na janela atual de listagem.",
    profile: "Página da empresa",
    technologies: "Tecnologias",
    locations: "Países e regiões",
    openJobs: "Vagas abertas",
    notFound: "Esta empresa não tem vagas abertas ou não foi encontrada.",
    back: "Voltar para empresas",
    metaTitle: (name: string) => `Vagas remotas na ${name}`,
    metaDescription: (name: string, count: number) =>
      `${count} ${count === 1 ? "vaga remota aberta" : "vagas remotas abertas"} na ${name}, de anúncios públicos.`,
  },
  hub: {
    curation:
      "O radar lê anúncios públicos todo dia e mantém vagas remotas publicadas nos últimos 30 dias.",
    totalJobs: (count: number) =>
      `${count.toLocaleString("pt-BR")} ${count === 1 ? "vaga ativa" : "vagas ativas"} nesta visão`,
    topCompanies: "Empresas que mais contratam",
    countryScope: (places: string) => `Vagas remotas cujos anúncios indicam ${places}.`,
    seniorityScope: (level: string) =>
      `Vagas remotas de tecnologia cujo anúncio indica nível ${level}.`,
    focus: {
      engineering:
        "Vagas de software centradas em React, TypeScript, Node.js, GraphQL e React Native.",
      ai: "Engenharia, desenvolvimento, arquitetura e ciência com IA ou machine learning no título.",
      "forward-deployed":
        "Engenharia que implanta e adapta software junto aos clientes, incluindo IA aplicada.",
      "cloud-ops": "Vagas de plataforma, DevOps e infraestrutura baseadas em ferramentas de cloud.",
      mobile: "Vagas de aplicativos móveis, incluindo iOS, Android e multiplataforma.",
      "data-annotation": "Trabalho de treinamento de IA, rotulagem de dados e RLHF.",
      product: "Vagas de product manager e product owner.",
      recruiting: "Vagas de recrutamento, sourcing e atração de talentos.",
    },
  },
  reports: {
    title: "Relatórios semanais do mercado",
    introduction:
      "Vagas remotas de tecnologia semana a semana, contadas a partir dos anúncios que o radar guardou.",
    empty: "Ainda não há relatório semanal disponível.",
    back: "Todos os relatórios semanais",
    weekTitle: (week: string) => `Relatório do mercado de vagas remotas ${week}`,
    jobCount: (count: number) =>
      `${count.toLocaleString("pt-BR")} ${count === 1 ? "vaga remota" : "vagas remotas"}`,
    overview: (range: string, jobs: number, companies: number) =>
      `O radar guarda ${jobs.toLocaleString("pt-BR")} ${jobs === 1 ? "vaga remota" : "vagas remotas"} de ${companies.toLocaleString("pt-BR")} ${companies === 1 ? "empresa" : "empresas"} no período de ${range}.`,
    inProgress: "Esta semana ainda não terminou, então os números podem mudar.",
    method:
      "Cada vaga conta na semana (UTC) da data de publicação ou, quando a fonte não a informa, da primeira vez em que foi vista. Os links de vagas mostram o que está anunciado hoje, não só nesta semana.",
  },
  jobDetailMeta: {
    title: (title: string, company: string | null) => (company ? `${title} na ${company}` : title),
    workModel: (model: string) => `Modelo de trabalho: ${model}`,
    technologies: (names: string) => `Tecnologias: ${names}`,
    location: (place: string) => `Local: ${place}`,
  },
  seo: {
    homeTitle: "Vagas remotas em React, IA e Forward Deployed",
    countryCompaniesTitle: (place: string) =>
      `Empresas de tecnologia contratando remoto – ${place}`,
    countryCompaniesDescription: (place: string) =>
      `Empresas com vagas remotas sênior em Engenharia React, IA e ML, Forward Deployed, Cloud & Ops, Produto e Anotação de Dados – ${place}. Atualizado diariamente.`,
    focusCompaniesTitle: (track: string) => `Empresas contratando remoto em ${track}`,
    focusCompaniesDescription: (track: string) =>
      `Empresas com vagas remotas sênior em ${track}, ordenadas por sinal de contratação. Atualizado diariamente.`,
    countryJobsTitle: (place: string) => `Vagas remotas de tecnologia – ${place}`,
    countryJobsDescription: (place: string) =>
      `Vagas remotas sênior em Engenharia React, IA e ML, Forward Deployed, Cloud & Ops, Produto e Anotação de Dados – ${place}. Atualizado diariamente.`,
    focusJobsTitle: (track: string) => `Vagas remotas de ${track}`,
    focusJobsDescription: (track: string) =>
      `Vagas remotas sênior de ${track} em fontes públicas. Atualizado diariamente.`,
    seniorityJobsTitle: (level: string) => `Vagas remotas de nível ${level}`,
    seniorityJobsDescription: (level: string) =>
      `Vagas remotas de tecnologia de nível ${level} em fontes públicas. Atualizado diariamente.`,
  },
  focus: {
    engineering: "Engenharia React",
    ai: "IA e ML",
    "forward-deployed": "Forward Deployed",
    "cloud-ops": "Cloud & Ops",
    mobile: "Mobile",
    "data-annotation": "Anotação de Dados",
    product: "Produto",
    recruiting: "Recrutamento",
  },
  countries: {
    brazil: "Brasil",
    chile: "Chile",
    argentina: "Argentina",
    mexico: "México",
    colombia: "Colômbia",
    "united-states": "Estados Unidos",
    ukraine: "Ucrânia",
    india: "Índia",
    egypt: "Egito",
    pakistan: "Paquistão",
    latam: "América Latina",
    worldwide: "Mundo todo",
  },
  seniority: {
    junior: "júnior",
    mid: "pleno",
    senior: "sênior",
    staff: "staff",
    principal: "principal",
  },
  remote: { remote: "remoto", hybrid: "híbrido", onsite: "presencial" },
  jobReasons: {
    Senior: "Sênior",
    Staff: "Staff",
    "Mid-level": "Pleno",
    Junior: "Júnior",
    Frontend: "Frontend",
    Fullstack: "Fullstack",
    Platform: "Cloud & Ops",
    AI: "IA e ML",
    "Forward Deployed": "Forward Deployed",
    Remote: "Remoto",
    "On-site only": "Somente presencial",
    Brazil: "Brasil",
    LATAM: "América Latina",
    Americas: "Américas",
    "Relocation required": "Mudança de cidade ou país obrigatória",
    "Unrelated stack": "Tecnologias fora do foco",
    "Unrelated role": "Cargo fora do foco",
  },
  jobCard: {
    hideAction: "Ocultar vaga",
    hideConfirmation: "Ocultar esta vaga? Você não a verá novamente neste navegador.",
    viewOriginal: "Ver vaga original",
    postedLabel: "Publicada",
    unknownCompany: "Empresa desconhecida",
    clickedCount: (count: number) =>
      count === 1 ? "1 pessoa já clicou" : `${count} pessoas já clicaram`,
  },
  companyCard: {
    hiringSignalLabel: "Sinal de contratação",
    signalsLabel: "Sinais:",
    viewCompany: "Ver empresa",
    openRolesSuffix: "vagas de engenharia abertas no momento",
    summaries: {
      "Strong hiring signal": "Forte sinal de contratação",
      "Company is actively expanding engineering hiring.":
        "A empresa está ampliando as contratações de engenharia.",
    },
    kindLabels: {
      product: "Produto",
      consultancy: "Consultoria",
      staffing: "Recrutamento",
    },
  },
  report: {
    emptyCompanies: "Ainda não há empresas para acompanhar.",
    browseJobs: "Ver todas as vagas",
    error: "Não foi possível carregar o relatório do banco de dados.",
    detailsLoading: "Carregando detalhes da empresa…",
    detailsError: "Não foi possível carregar os detalhes da empresa.",
    unknownTime: "Desconhecida",
    updated: (value: string) => `Atualizado: ${value}`,
  },
  globalError: {
    title: "Algo deu errado",
    description: "Não foi possível exibir a página. Tentar novamente pode resolver.",
    retry: "Tentar novamente",
  },
  jobDetail: {
    score: (score: number) => `Pontuação de relevância: ${score} de 100`,
    save: "Salvar na minha área",
    reasonsTitle: "Por que esta pontuação",
    technology: (name: string) =>
      `${name} aparece no anúncio público e soma o peso da tabela de foco.`,
    listingTitle: "Texto do anúncio",
    listingAttribution: (source: string) =>
      `Citado do anúncio público de ${source}. Este site não escreveu esse texto.`,
    listingMissing:
      "Esta fonte não trouxe uma descrição pública que pudéssemos guardar. A pontuação usa só o título, o local, a senioridade e as tecnologias. Leia o anúncio original antes de decidir.",
    verify:
      "O radar não recebe candidaturas. Confirme remuneração, fuso horário e o caminho de candidatura no anúncio original.",
    reasonText: {
      Senior:
        "O título indica senioridade sênior. Títulos sênior ganham pontos porque o radar é feito para esse nível.",
      Staff:
        "O título indica staff. Títulos staff ganham pontos, um degrau abaixo de sênior, porque ficam ao lado do trabalho sênior que o radar acompanha.",
      "Mid-level":
        "O título indica nível pleno. Vagas pleno perdem pontos porque o radar mira trabalho sênior.",
      Junior: "O título indica nível júnior. Vagas júnior são fortemente rebaixadas.",
      Frontend: "A vaga é classificada como frontend, uma das áreas de foco, e isso soma pontos.",
      Fullstack: "A vaga é classificada como fullstack, uma das áreas de foco, e isso soma pontos.",
      Platform:
        "A vaga é classificada como Cloud & Ops. As tecnologias de cloud são pontuadas na tabela própria, não na tabela de React.",
      AI: "O título indica uma vaga de engenharia de IA ou machine learning, uma das áreas de foco, e isso soma pontos.",
      "Forward Deployed":
        "O título indica uma vaga de engenharia forward deployed, uma das áreas de foco, e isso soma pontos.",
      Remote: "A vaga é remota. Só vagas remotas permanecem nas páginas públicas.",
      "On-site only":
        "O texto indica trabalho somente presencial, o que tira uma parte grande da pontuação.",
      Brazil:
        "O texto público cita o Brasil ou uma cidade brasileira, o que soma pontos de geografia.",
      LATAM: "O texto público está aberto à América Latina, o que soma pontos de geografia.",
      Americas: "O texto público está aberto às Américas, o que soma pontos de geografia.",
      "Relocation required": "A vaga exige mudança de cidade ou país, e isso reduz a pontuação.",
      "Unrelated stack": "As tecnologias ficam fora das stacks de foco, e isso reduz a pontuação.",
      "Unrelated role": "O cargo fica fora das áreas de foco, e isso reduz a pontuação.",
    },
  },
  about: {
    title: "Sobre o radar",
    introduction:
      "Um panorama diário de oportunidades remotas de engenharia, com links para as fontes originais.",
    sourcesTitle: "Fontes",
    sourcesIntro:
      "Coletamos apenas listagens públicas. Cada fonte é lida como JSON ou payload público embutido — nenhuma candidatura é enviada em seu nome.",
    sources: [
      {
        name: "Greenhouse",
        description: "Boards públicos de empresas no radar, via API do Greenhouse.",
      },
      {
        name: "Ashby",
        description: "Boards públicos de empresas no radar, via API do Ashby.",
      },
      {
        name: "Lever",
        description: "Boards públicos de empresas no radar, via API do Lever.",
      },
      {
        name: "GetOnBrd",
        description: "API pública da categoria programming (foco LATAM).",
      },
      {
        name: "Hacker News",
        description: "Busca Algolia nos comentários do thread mais recente de “Who is hiring?”.",
      },
      {
        name: "Himalayas",
        description: "API pública de vagas remotas (páginas recentes limitadas).",
      },
      {
        name: "Jobicy",
        description: "Feed público de engenharia remota (com limite de quantidade).",
      },
      {
        name: "We Work Remotely",
        description:
          "Feeds RSS públicos por categoria (vagas recentes); cada vaga leva à página dela no We Work Remotely.",
      },
      {
        name: "Real Work From Anywhere",
        description:
          "Feeds RSS públicos por categoria (vagas recentes); cada vaga leva à página dela no Real Work From Anywhere.",
      },
      {
        name: "SmartRecruiters",
        description:
          "Posting API pública das páginas de carreira de uma lista curada de empresas (vagas remotas).",
      },
      {
        name: "frontendbr",
        description: "Issues abertas do repositório frontendbr/vagas no GitHub.",
      },
      {
        name: "backend-br",
        description: "Issues abertas do repositório backend-br/vagas no GitHub.",
      },
      {
        name: "react-brasil",
        description: "Issues abertas do repositório react-brasil/vagas no GitHub.",
      },
      {
        name: "quave",
        description: "Issues abertas do repositório quavedev/join no GitHub.",
      },
      {
        name: "Y Combinator",
        description:
          "Páginas públicas do Work at a Startup com vagas remotas de software engineering.",
      },
      {
        name: "Jooble",
        description:
          "API de parceiros do Jooble para vagas de recrutamento no Brasil; cada vaga leva à página dela no Jooble.",
      },
    ],
    freshnessTitle: "Atualização e escopo",
    freshness:
      "A coleta é executada uma vez por dia pelo GitHub Actions. As vagas podem estar até 24 horas desatualizadas.",
    scope:
      "São exibidas apenas vagas remotas publicadas nos últimos 30 dias, em todas as áreas de foco.",
    scoringTitle: "Sinais, não recomendações",
    scoring:
      "As pontuações são heurísticas sobre texto público — não uma recomendação de empresa ou vaga.",
    scoringJob:
      "O radar acompanha seis áreas de foco. Engenharia React e Cloud & Ops são pontuadas em pé de igualdade: Engenharia React favorece React, TypeScript, Node.js, GraphQL e React Native; Cloud & Ops favorece AWS, Kubernetes, Terraform, Docker, Azure e GCP. IA e ML reúne engenheiros e cientistas de IA, machine learning e LLM. Forward Deployed reúne engenheiros que implantam junto aos clientes, incluindo vagas de IA aplicada. Anotação de Dados reúne vagas de treinamento de IA, rotulagem de dados e RLHF. Produto reúne vagas de product manager e product owner. As seis favorecem títulos senior/staff, remoto e geografia Brasil/LATAM/Américas. Junior, apenas presencial, relocação obrigatória e stacks sem relação são fortemente penalizados.",
    scoringCompany:
      "A nota da empresa agrega vagas de engenharia ativas, rajadas recentes de publicações, matches de tech relevante e papéis de liderança — sempre a partir de listagens públicas.",
    applications:
      "O radar não recebe candidaturas. Acesse os links originais das vagas para conferir os detalhes e se candidatar diretamente na fonte.",
    contactTitle: "Contato",
    contact:
      "Dúvidas, correções ou sugestões de fontes — e-mail é o melhor canal. O site pessoal traz mais contexto sobre outros trabalhos.",
    contactEmailLabel: "E-mail",
    contactSiteLabel: "Site pessoal",
    repositoryTitle: "Código aberto",
    repository: "Explore o código e o funcionamento do radar no GitHub.",
  },
}

export const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale)

export type Messages = typeof EN_MESSAGES

export const messagesFor = (locale: Locale = DEFAULT_LOCALE) =>
  locale === "pt-BR" ? PT_BR_MESSAGES : EN_MESSAGES
