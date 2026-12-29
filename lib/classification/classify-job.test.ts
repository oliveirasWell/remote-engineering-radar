import { classifyJob, isListedJob, shouldPersistClassifiedJob } from "./classify-job"
import { HACKER_NEWS_SOURCE_NAME } from "../sources/hackernews/constants"

const GEOGRAPHY_JOB_TITLE = "Senior React Engineer"
const ACCENTED_SENIORITY_TITLES = [
  { title: "Desenvolvedor Sênior React", seniority: "senior" },
  { title: "Desenvolvedora Júnior Front-end", seniority: "junior" },
] as const
const BRAZIL_LOCATIONS = ["Brazil", "Brasil", "Sao Paulo", "LATAM - Brazil"]
const BRAZIL_GEOGRAPHY = "brazil"
const LATAM_GEOGRAPHY = "latam"
const ADVERSARIAL_LATAM_TEXT = "LATAM ".repeat(40_000)
const CLASSIFICATION_BUDGET_MS = 500
const CLOUD_OPS_JOB_TITLE = "Senior DevOps Engineer"
const CLOUD_OPS_DESCRIPTION =
  "Own our AWS footprint, run Kubernetes in production, and manage infrastructure as code with Terraform. Docker experience required."
const PLATFORM_ROLE_FOCUS = "platform"
const DATA_ANNOTATION_ROLE_FOCUS = "annotation"
const PRODUCT_ROLE_FOCUS = "product"
const RECRUITING_ROLE_FOCUS = "recruiting"
const SOFTWARE_ROLE_FOCUS = "software"
const REACT_ROLE_FOCUS = "react"
const SOFTWARE_TITLES = [
  "Senior Software Engineer",
  "Staff Engineer, Payments",
  "Web Developer",
  "iOS Developer",
  "Tech Lead - Growth",
  "CTO",
  "Desenvolvedora Pleno",
  "Programador(a) Full Stack",
  "Engenheiro de Software Sênior",
  "Líder Técnico",
]
const NON_TECH_TITLES = [
  "Registered Nurse (RN) - Telehealth",
  "Senior Accountant",
  "Tax Manager",
  "Paralegal",
  "Spanish Interpreter",
  "Online Math Tutor",
  "CDL Truck Driver",
  "Warehouse Associate",
  "Enfermeira Assistencial",
  "Advogada Trabalhista",
  "Professor de Inglês",
  "Contador(a) Sênior",
]
const GUARDED_TECH_TITLES = [
  "Clinical Software Engineer",
  "Tax Software Developer",
  "Nurse Informatics Developer",
  "Device Driver Engineer",
  "Product Manager, Tax Platform",
  "AI Trainer - Registered Nurse",
  "SAP Business Warehouse and SAP Business Objects",
  "High School Computer Science Teacher",
]
const AI_EVALUATION_TITLES = [
  "Primary Care Physician - AI Evaluator",
  "AI Tutor - Malay",
  "QLD Senior English Teacher - AI Content Reviewer",
]
const NON_SOFTWARE_TITLES = ["Tax Manager", "Product Designer", "Travel Coordinator"]
const PRODUCT_MANAGER_TITLES = [
  "Senior Product Manager",
  "Technical Product Manager - Payments",
  "Product Owner",
  "Group Product Manager",
  "Head of Product",
  "Director of Product Management",
]
const NON_PRODUCT_MANAGEMENT_TITLES = [
  "Product Marketing Manager",
  "Senior Product Engineer",
  "Head of Product Engineering",
  "Director of Product Design",
  "VP of Product Operations",
  "Product Lead Engineer",
]
const SENIOR_ENGINEER_TITLE = "Senior Software Engineer"
const STONE_BENEFITS =
  "Benefícios: vale refeição, 🏠 auxílio home office (apenas para contratos híbridos ou remotos) e plano de saúde."
const STONE_FIELD_SALES_JOB = {
  title: "Agente Stone - Consultor(a) Comercial Externo",
  location: "Varginha, Minas Gerais, Brasil",
  description: `Rotina presencial e externa, visitando clientes. ${STONE_BENEFITS} #LI-Onsite (presencial)`,
}
const QUINTOANDAR_WFA_PERK =
  "Flexibilidade: auxílio home office e programa work from anywhere (WFA), que permite trabalhar remotamente de qualquer lugar do mundo por até 30 dias."
const SAP_PO_TITLE = "SAP Process Integration (PI) Process Orchestration (PO) Integration Engineer"
const PORTUGUESE_CASES = [
  {
    name: "reads a Remoto location as remote",
    input: { title: "Senior Software Engineer GO", location: "Remoto" },
    expected: { remotePolicy: "remote" },
  },
  {
    name: "reads a home office title as remote",
    input: { title: "Desenvolvedor React (Home Office)", location: "Brasil" },
    expected: { remotePolicy: "remote" },
  },
  {
    name: "reads a híbrido title as hybrid",
    input: {
      title: "[GenAI] Sênior Software Engineer - híbrido Florianópolis",
      location: "Florianopolis, Santa Catarina, Brasil",
    },
    expected: { remotePolicy: "hybrid" },
  },
  {
    name: "ignores the home office benefit and reads #LI-Onsite as onsite",
    input: STONE_FIELD_SALES_JOB,
    expected: { remotePolicy: "onsite" },
  },
  {
    name: "treats a work-from-anywhere perk on a hybrid job as hybrid",
    input: {
      title: SENIOR_ENGINEER_TITLE,
      location: "Brasil",
      description: `${QUINTOANDAR_WFA_PERK} Modelo de trabalho híbrido, com presença no escritório em São Paulo.`,
    },
    expected: { remotePolicy: "hybrid" },
  },
  {
    name: "reads an explicit remote work model in the body as remote",
    input: {
      title: SENIOR_ENGINEER_TITLE,
      location: "Brasil",
      description: "Modelo de trabalho: 100% remoto, de qualquer lugar do Brasil.",
    },
    expected: { remotePolicy: "remote" },
  },
  {
    name: "lets a body hybrid marker beat a remote mention",
    input: {
      title: SENIOR_ENGINEER_TITLE,
      description:
        "We are a remote-friendly company. This role is hybrid, three days in our office.",
    },
    expected: { remotePolicy: "hybrid" },
  },
  {
    name: "reads #LI-Remote over a hybrid-culture benefit",
    input: {
      title: "Banco de Talentos - Inclusão de Pessoas com Deficiência",
      location: "Rio de Janeiro; São Paulo",
      description: "Benefícios: horário flexível e cultura de trabalho híbrido. #LI-Remote",
    },
    expected: { remotePolicy: "remote" },
  },
  {
    name: "reads a stated onsite location over a remote-work stipend",
    input: {
      title: "Clinical Product Manager, AI",
      location: "San Francisco, CA",
      description:
        "Location: Onsite – San Francisco, CA (M/Tu/Thurs in office). Benefits: remote work support and home office stipend.",
    },
    expected: { remotePolicy: "onsite" },
  },
  {
    name: "reads Pleno in the title as mid",
    input: { title: "Desenvolvedor Pleno React" },
    expected: { seniority: "mid" },
  },
  {
    name: "reads Estágio in the title as junior",
    input: { title: "Estágio em Desenvolvimento Front-end" },
    expected: { seniority: "junior" },
  },
  {
    name: "ignores pleno and estágio as ordinary words in the body",
    input: {
      title: "Desenvolvedor Sênior React",
      description:
        "Buscamos pleno domínio de React para apoiar o estágio de maturidade do negócio.",
    },
    expected: { seniority: "senior" },
  },
  {
    name: "ignores principal as an ordinary word in the body",
    input: {
      title: "Analista Sênior de Dados",
      description: "Sua atividade principal é apoiar o time de produto.",
    },
    expected: { seniority: "senior" },
  },
  {
    name: "reads relocação as relocation",
    input: {
      title: SENIOR_ENGINEER_TITLE,
      description: "Oferecemos pacote de relocação para Lisboa.",
    },
    expected: { requiresRelocation: true },
  },
  {
    name: "reads América Latina as LATAM",
    input: {
      title: SENIOR_ENGINEER_TITLE,
      description: "Vaga aberta para toda a América Latina.",
    },
    expected: { geography: expect.arrayContaining(["latam"]) },
  },
]
const PORTUGUESE_CLOUD_DESCRIPTION =
  "Voce vai cuidar da nossa infraestrutura na AWS e operar Kubernetes em producao."
const PORTUGUESE_ROLE_FOCUS_CASES = [
  {
    title: "Engenheira de Plataforma Sênior",
    description: PORTUGUESE_CLOUD_DESCRIPTION,
    roleFocus: PLATFORM_ROLE_FOCUS,
  },
  {
    title: "Engenheiro de Confiabilidade",
    description: PORTUGUESE_CLOUD_DESCRIPTION,
    roleFocus: PLATFORM_ROLE_FOCUS,
  },
  {
    title: "Anotador de Dados (Português)",
    description: undefined,
    roleFocus: DATA_ANNOTATION_ROLE_FOCUS,
  },
  {
    title: "Treinadora de IA",
    description: undefined,
    roleFocus: DATA_ANNOTATION_ROLE_FOCUS,
  },
  {
    title: "Coordenadora de Produto",
    description: undefined,
    roleFocus: PRODUCT_ROLE_FOCUS,
  },
  {
    title: "Head de Produto",
    description: undefined,
    roleFocus: PRODUCT_ROLE_FOCUS,
  },
  {
    title: "PO - Especialista de Gestão de Produtos Digitais",
    description: undefined,
    roleFocus: PRODUCT_ROLE_FOCUS,
  },
  {
    title: "Dono do Produto",
    description: undefined,
    roleFocus: PRODUCT_ROLE_FOCUS,
  },
] as const
const PORTUGUESE_UNRELATED_ROLE_TITLES = [
  "Consultora Comercial",
  "Executivo de Vendas",
  "Analista de Sucesso do Cliente",
]
const RECRUITING_TITLES = ["Technical Recruiter", "Recrutadora Tech"]
const QUAVE_ANNOTATION_TITLE = "Senior Full-Stack Engineer"
const QUAVE_ANNOTATION_DESCRIPTION =
  "Work with a US client developing AI training and evaluation data for coding agents. React, TypeScript, and Node.js."

describe("classifyJob", () => {
  it.each(ACCENTED_SENIORITY_TITLES)(
    "reads $seniority from the accented title $title",
    ({ title, seniority }) => {
      expect(classifyJob({ title }).seniority).toBe(seniority)
    },
  )

  it.each(BRAZIL_LOCATIONS)("recognizes Brazil in %s", (location) => {
    expect(classifyJob({ title: GEOGRAPHY_JOB_TITLE, location }).geography).toContain(
      BRAZIL_GEOGRAPHY,
    )
  })

  it("classifies repeated LATAM mentions without quadratic work or inventing Brazil", () => {
    const start = performance.now()
    const result = classifyJob({
      title: GEOGRAPHY_JOB_TITLE,
      description: ADVERSARIAL_LATAM_TEXT,
    })
    const elapsedMs = performance.now() - start

    expect(result.geography).toEqual([LATAM_GEOGRAPHY])
    expect(elapsedMs).toBeLessThan(CLASSIFICATION_BUDGET_MS)
  })

  it("classifies Senior React + TypeScript", () => {
    const result = classifyJob({
      title: "Senior Software Engineer, Frontend",
      description: "React and TypeScript required",
    })

    expect(result.seniority).toBe("senior")
    expect(result.technologies).toEqual(expect.arrayContaining(["React", "TypeScript"]))
    expect(result.roleFocus).toContain("frontend")
  })

  it("classifies Senior React + Node + GraphQL", () => {
    const result = classifyJob({
      title: "Senior Software Engineer",
      description: "React, Node.js, and GraphQL",
    })

    expect(result.seniority).toBe("senior")
    expect(result.technologies).toEqual(expect.arrayContaining(["React", "Node.js", "GraphQL"]))
  })

  it("classifies Senior React Native", () => {
    const result = classifyJob({
      title: "Senior React Native Engineer",
      description: "Ship mobile apps",
    })

    expect(result.seniority).toBe("senior")
    expect(result.technologies).toContain("React Native")
    expect(result.roleFocus).toContain(REACT_ROLE_FOCUS)
  })

  it("classifies Mid-level React", () => {
    const result = classifyJob({
      title: "Mid-level React Engineer",
      description: "React experience",
    })

    expect(result.seniority).toBe("mid")
    expect(result.technologies).toContain("React")
  })

  it("classifies Junior React", () => {
    const result = classifyJob({
      title: "Junior React Developer",
      description: "Entry-level React role",
    })

    expect(result.seniority).toBe("junior")
    expect(result.technologies).toContain("React")
  })

  it("classifies Senior unrelated backend role", () => {
    const result = classifyJob({
      title: "Senior Data Engineer",
      description: "Spark, Airflow, and ETL pipelines",
    })

    expect(result.seniority).toBe("senior")
    expect(result.isUnrelatedStack).toBe(true)
  })

  it("flags Sales Representative as an unrelated role", () => {
    const result = classifyJob({
      title: "Sales Representative",
      description: "Close deals with React product customers",
    })

    expect(result.isUnrelatedRole).toBe(true)
  })

  it("flags Account Executive and Customer Success titles as unrelated roles", () => {
    expect(classifyJob({ title: "Account Executive" }).isUnrelatedRole).toBe(true)
    expect(classifyJob({ title: "Customer Success Manager" }).isUnrelatedRole).toBe(true)
  })

  it.each(RECRUITING_TITLES)("keeps %s and places it on the recruiting lane", (title) => {
    const result = classifyJob({ title })

    expect(shouldPersistClassifiedJob(result)).toBe(true)
    expect(result.roleFocus).toContain(RECRUITING_ROLE_FOCUS)
  })

  it("does not flag engineering titles as unrelated roles", () => {
    const result = classifyJob({
      title: "Senior Frontend Engineer",
      description: "React and TypeScript",
    })

    expect(result.isUnrelatedRole).toBe(false)
  })

  it("exposes shouldPersistClassifiedJob for ingest gating", () => {
    expect(shouldPersistClassifiedJob(classifyJob({ title: "Sales Representative" }))).toBe(false)
    expect(
      shouldPersistClassifiedJob(
        classifyJob({
          title: "Senior Data Engineer",
          description: "Spark and Airflow",
        }),
      ),
    ).toBe(true)
    expect(
      shouldPersistClassifiedJob(
        classifyJob({
          title: "Senior Frontend Engineer",
          description: "React and TypeScript",
        }),
      ),
    ).toBe(true)
  })

  it("classifies Remote React LATAM", () => {
    const result = classifyJob({
      title: "Senior React Engineer",
      location: "Remote - LATAM",
      remotePolicy: "remote",
      description: "React",
    })

    expect(result.remotePolicy).toBe("remote")
    expect(result.geography).toContain("latam")
    expect(result.technologies).toContain("React")
  })

  it("classifies On-site React", () => {
    const result = classifyJob({
      title: "Senior React Engineer",
      location: "ONSITE San Francisco",
      description: "React in office",
    })

    expect(result.remotePolicy).toBe("onsite")
    expect(result.technologies).toContain("React")
  })

  it("classifies React Native + Expo", () => {
    const result = classifyJob({
      title: "Senior Mobile Engineer",
      description: "React Native and Expo",
    })

    expect(result.technologies).toEqual(expect.arrayContaining(["React Native", "Expo"]))
  })

  it("classifies TypeScript + Node + GraphQL fullstack", () => {
    const result = classifyJob({
      title: "Senior Fullstack Engineer",
      description: "TypeScript, Node.js, GraphQL",
    })

    expect(result.seniority).toBe("senior")
    expect(result.roleFocus).toContain("fullstack")
    expect(result.technologies).toEqual(
      expect.arrayContaining(["TypeScript", "Node.js", "GraphQL"]),
    )
  })

  it("classifies a DevOps role as a platform focus instead of an unrelated stack", () => {
    const result = classifyJob({
      title: CLOUD_OPS_JOB_TITLE,
      description: CLOUD_OPS_DESCRIPTION,
    })

    expect(result.roleFocus).toContain(PLATFORM_ROLE_FOCUS)
    expect(result.isUnrelatedStack).toBe(false)
    expect(result.technologies).toEqual(
      expect.arrayContaining(["AWS", "Kubernetes", "Terraform", "Docker"]),
    )
  })

  it.each([
    "Site Reliability Engineer",
    "Platform Engineer",
    "Cloud Engineer",
    "Infrastructure Engineer",
    "Senior SRE",
  ])("classifies %s carrying cloud tooling as a platform focus", (title) => {
    expect(classifyJob({ title, description: CLOUD_OPS_DESCRIPTION }).roleFocus).toContain(
      PLATFORM_ROLE_FOCUS,
    )
  })

  it("keeps a platform role whose body mentions a competing language", () => {
    const result = classifyJob({
      title: CLOUD_OPS_JOB_TITLE,
      description: "Automate deploys for our Java and Kotlin services on GCP with Terraform.",
    })

    expect(result.isUnrelatedStack).toBe(false)
    expect(shouldPersistClassifiedJob(result)).toBe(true)
  })

  it("does not put a React role on the platform track for mentioning cloud tooling", () => {
    const result = classifyJob({
      title: "Senior Frontend Engineer",
      description: "Build our React and TypeScript app. We deploy with Docker on AWS.",
    })

    expect(result.roleFocus).not.toContain(PLATFORM_ROLE_FOCUS)
    expect(result.technologies).toEqual(
      expect.arrayContaining(["React", "TypeScript", "Docker", "AWS"]),
    )
  })

  it("keeps a competing-stack role off the platform lane but still persists it", () => {
    const result = classifyJob({
      title: "Senior Backend Engineer",
      description: "Java and Spring services deployed on Kubernetes.",
    })

    expect(result.roleFocus).not.toContain(PLATFORM_ROLE_FOCUS)
    expect(result.isUnrelatedStack).toBe(true)
    expect(shouldPersistClassifiedJob(result)).toBe(true)
  })

  it("puts an engineering role that produces AI training data on the annotation track", () => {
    const result = classifyJob({
      title: QUAVE_ANNOTATION_TITLE,
      description: QUAVE_ANNOTATION_DESCRIPTION,
    })

    expect(result.roleFocus).toContain(DATA_ANNOTATION_ROLE_FOCUS)
  })

  it.each([
    "AI Response Labeler / Annotator – Korean Specialty",
    "Bengali Transcription and Annotation Expert",
    "Freelance AI Trainer - Python",
    "Data Labeling Specialist",
    "RLHF Evaluator",
  ])("classifies %s as an annotation focus", (title) => {
    expect(classifyJob({ title }).roleFocus).toContain(DATA_ANNOTATION_ROLE_FOCUS)
  })

  it("does not put a role on the annotation track for a passing mention of annotations", () => {
    const result = classifyJob({
      title: "Technical Writer",
      description: "Annotate code samples and review API docs.",
    })

    expect(result.roleFocus).not.toContain(DATA_ANNOTATION_ROLE_FOCUS)
  })

  it("keeps an annotation role whose body mentions a competing language", () => {
    const result = classifyJob({
      title: "Freelance AI Trainer",
      description: "Review and rank Java and Kotlin code written by LLMs.",
    })

    expect(result.isUnrelatedStack).toBe(false)
    expect(shouldPersistClassifiedJob(result)).toBe(true)
  })

  it.each(PRODUCT_MANAGER_TITLES)("puts %s on the product track", (title) => {
    expect(classifyJob({ title }).roleFocus).toContain(PRODUCT_ROLE_FOCUS)
  })

  it.each(NON_PRODUCT_MANAGEMENT_TITLES)("keeps %s off the product track", (title) => {
    expect(classifyJob({ title }).roleFocus).not.toContain(PRODUCT_ROLE_FOCUS)
  })

  it("keeps a product role whose body mentions a competing language", () => {
    const result = classifyJob({
      title: "Senior Product Manager",
      description: "Partner with our Java and Kotlin platform teams.",
    })

    expect(result.isUnrelatedStack).toBe(false)
    expect(shouldPersistClassifiedJob(result)).toBe(true)
  })

  describe("Portuguese postings", () => {
    it.each(PORTUGUESE_CASES)("$name", ({ input, expected }) => {
      expect(classifyJob(input)).toMatchObject(expected)
    })

    it.each(PORTUGUESE_ROLE_FOCUS_CASES)(
      "puts $title on the $roleFocus track",
      ({ title, description, roleFocus }) => {
        expect(classifyJob({ title, description }).roleFocus).toContain(roleFocus)
      },
    )

    it.each(PORTUGUESE_UNRELATED_ROLE_TITLES)("flags %s as an unrelated role", (title) => {
      expect(classifyJob({ title }).isUnrelatedRole).toBe(true)
    })

    it("keeps SAP PI/PO integration titles off the product track", () => {
      expect(classifyJob({ title: SAP_PO_TITLE }).roleFocus).not.toContain(PRODUCT_ROLE_FOCUS)
    })

    it("does not persist a field-sales job whose benefits mention home office", () => {
      expect(shouldPersistClassifiedJob(classifyJob(STONE_FIELD_SALES_JOB))).toBe(false)
    })
  })

  describe("software signal", () => {
    it.each(SOFTWARE_TITLES)("marks %s as software", (title) => {
      expect(classifyJob({ title }).roleFocus).toContain(SOFTWARE_ROLE_FOCUS)
    })

    it.each(NON_SOFTWARE_TITLES)("does not mark %s as software", (title) => {
      expect(classifyJob({ title }).roleFocus).not.toContain(SOFTWARE_ROLE_FOCUS)
    })

    it("does not mark a role as software because its body names the React stack", () => {
      expect(
        classifyJob({
          title: "Senior Consultant",
          description: "Build internal tools with React and TypeScript.",
        }).roleFocus,
      ).not.toContain(SOFTWARE_ROLE_FOCUS)
    })
  })

  describe("obvious non-tech titles", () => {
    it.each(NON_TECH_TITLES)("does not persist %s", (title) => {
      const result = classifyJob({ title })
      expect(result.isUnrelatedRole).toBe(true)
      expect(shouldPersistClassifiedJob(result)).toBe(false)
    })

    it.each(GUARDED_TECH_TITLES)("keeps %s despite a non-tech word in the title", (title) => {
      expect(classifyJob({ title }).isUnrelatedRole).toBe(false)
    })
  })

  it.each(AI_EVALUATION_TITLES)("puts %s on the annotation track", (title) => {
    const result = classifyJob({ title })
    expect(result.roleFocus).toContain(DATA_ANNOTATION_ROLE_FOCUS)
    expect(result.isUnrelatedRole).toBe(false)
  })
})

const TECH_HEAVY_DESCRIPTION =
  "Join our software engineering team: backend, frontend and fullstack developers shipping Node.js and TypeScript services on AWS."
const LISTED_TITLES = [
  "Engenheiro Fullstack Java & Angular Pleno",
  "Analista de AppSec Sênior",
  "SecOps Specialist",
  "Application Security Lead",
  "Information Security Analyst",
  "Senior Data Engineer",
  "Data Scientist",
  "Cientista de Dados",
  "QA Analyst",
  "Analista de Testes",
  "Software Tester",
  "Solutions Architect",
  "Arquiteto de Soluções",
  "SRE",
  "Analista DevOps",
  "Senior SysAdmin",
  "Database Administrator (DBA)",
  "Java Back-end",
  "Full Stack Java",
  "Dev Python Pleno",
  "Analista de Sistemas",
  "Member of Technical Staff",
  "Pessoa Desenvolvedora .NET",
  "Desarrollador SAP ABAP Senior",
  "Ingeniero de Automatización",
  "Développeuse Java",
  "Softwareentwickler (m/w/d)",
  "Head of Machine Learning",
  "Head of IT",
  "Head of Engineering",
  "VP of Engineering",
  "Director of Engineering",
  "Software Verification Specialist",
  "Senior Embedded Software Designer",
  "BackendEngineer, Source Code: Repository Services (Ruby)",
  "Quality Assurance Engineer",
  "Software Quality Assurance Specialist",
  "QA Automation",
  "SDET",
  "Manager, Data Science - Marketplace Intelligence & Forecasting (Inference)",
  "Data Science Manager",
  "Director of Data Science",
  "Head of Data",
  "Head of AI",
  "VP of Data Science",
  "Engineering Manager, ML",
  "Machine Learning Researcher - Narratologist",
  "Gerente de Ciência de Dados",
  "Head de Dados",
]
const UNLISTED_TITLES = [
  "Junior Business Developer",
  "Business Development Manager",
  "Desenvolvedor de Negócios",
  "Web Tracking Specialist",
  "Software Sales Consultant",
  "Mobile Marketing Coordinator",
  "Finance Analyst",
  "Customer Support Specialist",
  "Content Writer",
  "Product Designer",
  "Curriculum Developer",
  "Civil Engineer",
  "Senior Mechanical Engineer",
  "Engenheiro Civil",
  "Engenheiro(a) de Vendas",
  "Ingeniero Civil",
  "Water Resources Engineering Director",
  "Teacher/Lehrer (m/w/d) AWS Solutions Architect",
  "Teacher (m/w/d) Data Engineer",
  "Tutor de QA LATAM",
  "Online Mechanical Engineering Technology Adjunct Faculty",
  "Engineering Technology Adjunct Faculty",
  "Instructor - Software Engineering",
  "Docente de Desarrollo Web",
  "Complaints Engineer II",
  "Senior Auditor, Quality Assurance",
  "Quality Assurance Officer (1 year maternity cover)",
  "Associate Quality Assurance Coordinator - Financial Services",
  "Business Architect III",
  "Web Designer",
  "UI Designer",
  "Teacher (m/w/d) Data Science",
  "Professor of Machine Learning",
  "Professor de Ciência de Dados",
  "Sales Manager",
  "Data Entry Clerk",
  "Marketing Manager",
  "Manager, Human Resources",
  "Legal Expert",
]

describe("isListedJob", () => {
  it("still reads the stack in the body of a Hacker News post", () => {
    const post = { title: "London", description: "We are hiring to build our React app." }
    expect(isListedJob(classifyJob({ ...post, source: HACKER_NEWS_SOURCE_NAME }))).toBe(true)
    expect(isListedJob(classifyJob(post))).toBe(false)
  })

  const listed = (title: string) =>
    isListedJob(classifyJob({ title, description: TECH_HEAVY_DESCRIPTION }))

  it.each(LISTED_TITLES)("lists the tech role %s", (title) => {
    expect(listed(title)).toBe(true)
  })

  it("lists a data science recruiter as recruiting, not as software", () => {
    expect(classifyJob({ title: "Recruiter, Data Science" }).roleFocus).toEqual([
      RECRUITING_ROLE_FOCUS,
    ])
  })

  it.each(UNLISTED_TITLES)("does not list %s on a tech description alone", (title) => {
    expect(listed(title)).toBe(false)
  })
})
