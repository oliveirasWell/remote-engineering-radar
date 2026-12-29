import type { ClassificationVocabulary } from "./types"

/**
 * "Modelo de trabalho: híbrido", "regime remoto". Not a bare "trabalho":
 * benefit blurbs say "cultura de trabalho híbrido" on remote jobs.
 */
const WORK_MODEL = String.raw`\b(?:modelo|regime)(?:\s+de\s+trabalho)?\s*:?\s*["“”']?`

/** "Engenheiro Civil" and "Engenheiro de Vendas" are not software jobs. */
const NON_SOFTWARE_ENGINEERING = [
  "civil",
  "mecanic",
  "eletric",
  "quimic",
  "agronom",
  String.raw`de\s+(?:vendas|producao|obras|seguranca\s+do\s+trabalho)`,
].join("|")

const LEADERSHIP = String.raw`(?:gerente|coordenador(?:a|\(a\))?|diretor(?:a|\(a\))?|head|lider)`
const DATA_AI = String.raw`(?:ciencia\s+de\s+dados|dados|ia|inteligencia\s+artificial|aprendizado\s+de\s+maquina)`

export const PT_VOCABULARY: ClassificationVocabulary = {
  remote: {
    title: {
      remote: [/\bremot[oa]\b/i, /\bhome[\s-]?office\b/i],
      hybrid: [/\bhibrid[oa]\b/i],
      onsite: [/\bpresencial\b/i],
    },
    body: {
      remote: [
        /\b100\s*%\s*remot[oa]\b/i,
        new RegExp(`${WORK_MODEL}remot[oa]\\b`, "i"),
        /\bvaga\s+remota\b/i,
      ],
      hybrid: [new RegExp(`${WORK_MODEL}hibrid[oa]\\b`, "i")],
      onsite: [new RegExp(`${WORK_MODEL}presencial\\b`, "i"), /\brotina\s+presencial\b/i],
    },
    benefitNoise: [
      /\bauxilio\s+home[\s-]?office\b(?:\s*\([^)]*\))?/i,
      /\btrabalhar\s+remotamente\s+de\s+qualquer\s+lugar\b[^.]{0,60}\bate\b/i,
    ],
  },
  seniority: {
    junior: [],
    mid: [],
    principal: [],
    staff: [],
    senior: [],
  },
  // "Pleno domínio" and "estágio do negócio" are ordinary phrases in a body.
  seniorityTitle: {
    junior: [/\bestagi(?:o|ari[oa])\b/i],
    mid: [/\bpleno\b/i],
    principal: [],
    staff: [],
    senior: [],
  },
  roleFocus: {
    frontend: [],
    fullstack: [],
    backend: [],
    mobile: [],
  },
  cloudOpsTitle: [/\bengenheir[oa]\s+de\s+(?:plataforma|infraestrutura|confiabilidade)\b/i],
  annotationTitle: [
    /\banotador(?:a|es|\(a\))?(?=\W|$)/i,
    /\btreinador(?:a|\(a\))?\s+de\s+ia\b/i,
    /\brotulador(?:a|\(a\))?(?=\W|$)/i,
  ],
  annotationText: [/\banotacao\s+de\s+dados\b/i, /\brotulagem\s+de\s+dados\b/i],
  // Never a bare "PO": SAP titles use it for Process Orchestration.
  productTitle: [
    /\b(?:gerente|coordenador(?:a|\(a\))?|diretor(?:a|\(a\))?|head|lider)\s+de\s+produtos?\b/i,
    /\bgestao\s+de\s+produtos?\b/i,
    /\bdono\s+do\s+produto\b/i,
  ],
  recruitingTitle: [
    /\brecrutador(?:a|\(a\))?(?=\W|$)/i,
    /\brecrutamento\b/i,
    /\b(?:aquisicao|atracao)\s+de\s+talentos\b/i,
  ],
  aiTitle: [
    // Only after a Portuguese job noun: "Des Moines, IA" is Iowa.
    /\bia\b(?<=\b(?:engenheir|desenvolvedor|arquitet|cientista).*)/i,
    /\binteligencia\s+artificial\b/i,
    /\baprendizado\s+(?:de\s+maquina|profundo)\b/i,
    /\bvisao\s+computacional\b/i,
    /\bprocessamento\s+de\s+linguagem\s+natural\b/i,
  ],
  forwardDeployedTitle: [/\b(?:ia|inteligencia\s+artificial)\s+aplicada\b/i],
  softwareTitle: [
    /\bdesenvolvedor(?:a|\(a\))?(?=\W|$)(?!\s+de\s+negocios)/i,
    /\bprogramador(?:a|\(a\))?(?=\W|$)/i,
    new RegExp(String.raw`\bengenheir[oa]\b(?!(?:\(a\))?\s+(?:${NON_SOFTWARE_ENGINEERING}))`, "i"),
    /\bengenharia\s+de\s+(?:software|dados|plataforma)\b/i,
    // A bare "arquiteto" designs buildings.
    /\barquitet[oa](?:\(a\))?\s+(?:de\s+)?(?:software|solucoes|sistemas|dados|cloud|nuvem|ti|seguranca|plataforma)\b/i,
    /\blider\s+tecnic[oa]\b/i,
    /\banalista\s+(?:de\s+)?(?:sistemas|testes?|dados|programador|desenvolvimento\s+de\s+(?:sistemas|software))\b/i,
    /\bcientista\s+de\s+dados\b/i,
    new RegExp(String.raw`\b${LEADERSHIP}\s+de\s+${DATA_AI}\b`, "i"),
    /\bseguranca\s+da\s+informacao\b/i,
  ],
  unrelatedRoleTitle: [
    /\brepresentante\s+comercial\b/i,
    /\bvendedor(?:a|\(a\))?(?=\W|$)/i,
    /\bconsultor(?:a|\(a\))?\s+comercial\b/i,
    /\bexecutiv[oa](?:\(a\))?\s+de\s+(?:vendas|contas)\b/i,
    /\bsucesso\s+do\s+cliente\b/i,
  ],
  nonTechTitle: [
    /\benfermeir[oa]\b/i,
    /\bcontador(?:a|\(a\))?(?=\W|$)/i,
    /\badvogad[oa]\b/i,
    /\bprofessor(?:a|\(a\))?(?=\W|$)/i,
    /\btradutor(?:a|\(a\))?(?=\W|$)|\binterprete\b/i,
    /\batendente\b/i,
  ],
  techTermTitle: [/\b(?:dados|seguranca|automacao|ti)\b/i],
  relocation: [/\b(?:realocacao|relocacao)\b/i],
  geography: {
    brazil: [/\bbrasil\b/i, /\bsao paulo\b/i],
    latam: [/\bamerica\s+latina\b/i, /\blatinoamerica\b/i, /\bamerica\s+do\s+sul\b/i],
    americas: [],
    worldwide: [],
  },
}
