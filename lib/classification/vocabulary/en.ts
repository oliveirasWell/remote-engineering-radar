import type { ClassificationVocabulary } from "./types"

/** "Civil Engineer" builds bridges and "Sales Engineer" sells. */
const NON_SOFTWARE_ENGINEERING = [
  "civil",
  "mechanical",
  "structural",
  "electrical",
  "chemical",
  "geotechnical",
  "hvac",
  "mining",
  "petroleum",
  "construction",
  "roofing",
  "plumbing",
  "sales",
  "substation",
  "complaints",
  String.raw`water\s+resources`,
  String.raw`supply\s+chain`,
].join("|")

/** "Business Developer" is sales and "Curriculum Developer" writes courses. */
const NON_SOFTWARE_DEVELOPER = [
  "business",
  "sales",
  "market",
  "property",
  "land",
  "curriculum",
  "course",
  "content",
  "instructional",
  "learning",
  "talent",
  "organi[sz]ational",
].join("|")

/** A bare "data" is left out: "Data Entry Manager" runs clerks. */
const DATA_AI = String.raw`(?:data\s+science|machine\s+learning|ai|ml)`

export const EN_VOCABULARY: ClassificationVocabulary = {
  remote: {
    title: {
      remote: [/\bremote\b/i],
      hybrid: [/\bhybrid\b/i],
      onsite: [/\bonsite\b|\bon-site\b|\bin[-\s]?office\b/i],
    },
    // "#LI-Remote", "#LI-Hybrid", and "#LI-Onsite" tags match these too.
    body: {
      remote: [/\bremote\b/i],
      hybrid: [/\bhybrid\b/i],
      onsite: [/\bonsite\b|\bon-site\b|\bin[-\s]?office\b/i],
    },
    benefitNoise: [
      /\bhome[\s-]?office\s+(?:allowance|stipend)\b/i,
      /\bwork\s+from\s+anywhere\b[^.]{0,80}\b(?:days|weeks)\b/i,
    ],
  },
  seniority: {
    junior: [/\b(intern|internship|entry[-\s]?level|junior)\b/i],
    mid: [/\bmid[-\s]?level\b|\bmid\b(?=[\s,-])/i],
    principal: [],
    staff: [/\bstaff\b/i],
    senior: [/\bsenior\b|\bsr\.?\b/i],
  },
  seniorityTitle: {
    junior: [],
    mid: [],
    // Bodies say "principal responsibilities"; only a title names the level.
    principal: [/\bprincipal\b/i],
    staff: [],
    senior: [],
  },
  roleFocus: {
    frontend: [/\bfront[-\s]?end\b|\bfrontend\b/i],
    fullstack: [/\bfull[-\s]?stack\b|\bfullstack\b/i],
    backend: [/\bback[-\s]?end\b|\bbackend\b/i],
    mobile: [/\bmobile\b|\breact native\b/i],
  },
  /**
   * A body that mentions "infrastructure" or "cloud" describes a backend
   * job's environment; a title that says so names the discipline the job is
   * actually for.
   */
  cloudOpsTitle: [
    /\bdevops\b/i,
    /\bsite reliability\b|\bsre\b/i,
    /\bplatform\s+(?:engineer|engineering)\b/i,
    /\bcloud\s+(?:engineer|architect|infrastructure)\b/i,
    /\binfrastructure\s+engineer\b/i,
    /\bsystems?\s+engineer\b/i,
  ],
  annotationTitle: [
    // "Software Engineer, Robotics (AI Task Creation)" writes training tasks.
    /\bai\s+task\s+creation\b/i,
    /\bannotat(?:or|ors|ion)\b/i,
    /\bai\s+train(?:er|ing)\b/i,
    /\bdata\s+label(?:l)?(?:er|ing)\b/i,
    /\blabeler\b/i,
    /\brlhf\b/i,
    /\bai\s+(?:tutor|evaluator|content\s+reviewer)\b/i,
  ],
  /**
   * Only full phrases: a bare "annotate" or "RLHF" in a body shows up in
   * technical-writer and ML-research jobs too.
   */
  annotationText: [
    /\bdata\s+annotation\b/i,
    /\bai\s+training\s+data\b/i,
    /\btraining\s+and\s+evaluation\s+data\b/i,
    /\bai\s+trainer\b/i,
  ],
  /**
   * Engineering bodies routinely mention working with product managers. A
   * neighbouring discipline ("Product Lead Engineer", "Head of Product
   * Design") names a different job, and "Product Engineer" and "Product
   * Marketing" titles never match.
   */
  productTitle: [
    /\bproduct\s+(?:manager|owner|lead|director)\b(?!\s+(?:engineer|designer|developer)\b)/i,
    /\b(?:head|director|vp|vice\s+president)\s+of\s+product\b(?!\s+(?:engineering|design|designer|marketing|operations)\b)/i,
  ],
  recruitingTitle: [
    /\brecruit(?:er|ers|ing|ment)\b/i,
    /\btalent\s+(?:acquisition|partner|sourc(?:er|ing))\b/i,
    /\bsourcer\b/i,
    /\bheadhunter\b/i,
    // LATAM Spanish and French titles arrive through GetOnBrd and Himalayas.
    /\breclut(?:ador|adora|amiento)\b/i,
    /\brecrutement\b/i,
  ],
  aiTitle: [
    // Not the domain in "Engineer at Example.ai".
    /(?<!\.)\bai\b/i,
    /\b(?:ml|llms?|genai|nlp)\b/i,
    /\b(?:ml|llm)ops\b/i,
    /\b(?:machine|deep)\s+learning\b/i,
    /\bagentic\b/i,
    /\bcomputer\s+vision\b/i,
  ],
  forwardDeployedTitle: [
    /\bforward[-\s]+deploy(?:ed)?\b/i,
    /\bfde\b/i,
    /\bdeployed\s+(?:engineer|architect)s?\b/i,
    /\bapplied\s+ai\b/i,
    /\bai\s+deployment\b/i,
  ],
  // Only a title makes a job a software job, so each term names a tech role.
  softwareTitle: [
    new RegExp(String.raw`(?<!\b(?:${NON_SOFTWARE_ENGINEERING})\s)\bengineer(?:s|ing)?\b`, "i"),
    new RegExp(String.raw`(?<!\b(?:${NON_SOFTWARE_DEVELOPER})\s)\b(?:developers?|devs?)\b`, "i"),
    /\bprogrammer\b/i,
    // Glued words: "BackendEngineer".
    /(?:end|stack|software|web|mobile|data|cloud)(?:engineer|developer)/i,
    /\bhead\s+of\s+it\b/i,
    /\bhead\s+of\s+data\b(?!\s+(?:entry|protection|cent(?:er|re)))/i,
    // Leading or researching data science and AI: "Manager, Data Science".
    new RegExp(
      String.raw`\b(?:head|director|vp|vice\s+president|manager)(?:\s+of\s+|\s*[,-]\s*)${DATA_AI}\b`,
      "i",
    ),
    new RegExp(String.raw`\b${DATA_AI}\s+(?:manager|director|lead|researcher|scientist)\b`, "i"),
    /\bsoftware\s+(?:verification|quality|designer)\b|\bembedded\s+(?:software|firmware)\b/i,
    /\b(?:software|web|mobile|app)\s+development\b/i,
    /\btech(?:nical)?\s+lead\b/i,
    /\bfront[-\s]?end\b|\bback[-\s]?end\b|\bfull[-\s]?stack\b/i,
    /\bcto\b|\bchief\s+technology\s+officer\b/i,
    /\bsre\b|\bsite\s+reliability\b/i,
    /\b(?:devops|devsecops|secops|sysops|mlops|appsec|infosec)\b/i,
    /\bsys(?:tem)?[-\s]?admin\b|\b(?:systems?|network|database)\s+administrator\b|\bdba\b/i,
    /\b(?:application|app|cloud|information|network|product|it)\s+security\b|\bcyber[-\s]?security\b/i,
    /\bsecurity\s+(?:analyst|architect|researcher|operations)\b|\bpentest|\bpenetration\s+test/i,
    /\bdata\s+(?:scientist|analyst|architect)s?\b/i,
    /(?<!\b(?:landscape|interior|building|business)\s)\barchitects?\b/i,
    /\bsystems?\s+analyst\b/i,
    /\btesters?\b|\btest\s+automation\b/i,
    /\bmember\s+of\s+(?:the\s+)?technical\s+staff\b/i,
    // Spanish, French and German titles arrive through GetOnBrd and Himalayas.
    /\bdesarrollador(?:a|\(a\))?(?=\W|$)(?!\s+de\s+negocios)/i,
    /\bingenier[oa]\b(?!(?:\(a\))?\s+(?:civil|mecanic|electric|quimic|industrial|de\s+ventas))/i,
    /\barquitect[oa](?:\(a\))?\s+(?:de\s+)?(?:software|soluciones|sistemas|datos|apis)\b/i,
    /\bdeveloppeu(?:r|se)\b|\bingenieur\s+logiciel\b/i,
    /entwickler/i,
  ],
  unrelatedRoleTitle: [
    // A teaching job is not a tech job, whatever subject it teaches.
    /^\W*(?:online\s+)?(?:teacher|lehrer|professor|faculty|tutor|instructor|docente|profesora?)\b/i,
    /\badjunct\b/i,
    /\bsales\s+representative\b/i,
    /\baccount\s+executive\b/i,
    /\b(?:sdr|bdr)\b/i,
    /\b(?:sales\s+development|business\s+development)\s+representative\b/i,
    /\bsales\s+(?:manager|director|engineer|associate|executive)\b/i,
    /\bpeople\s+partner\b/i,
    // French franchise ads ("Consultant en recrutement indépendant H/F"):
    // on-site and commission-only. Titles are accent-folded before matching.
    /\brecrutement\s+independant\b/i,
    /\bcustomer\s+success\b/i,
    /\baccount\s+manager\b/i,
    /\b(?:marketing\s+manager|growth\s+marketing|product\s+marketing|content\s+marketing)\b/i,
  ],
  nonTechTitle: [
    /\bnurs(?:e|es|ing)\b/i,
    /\b(?:rn|lpn|cna)\b/i,
    /\bphysician\b|\bpharmacist\b|\bdental\b|\btherapist\b/i,
    /\baccountant\b|\baccounting\s+(?:clerk|specialist|manager)\b|\bbookkeep(?:er|ing)\b/i,
    /\btax\s+(?:manager|preparer|associate|accountant|senior)\b/i,
    /\bparalegal\b|\battorney\b|\blawyer\b|\blegal\s+counsel\b/i,
    /\bteacher\b|\btutor\b/i,
    /\btranslator\b|\binterpreter\b/i,
    /\bcustomer\s+service\s+representative\b|\bcall\s+center\b/i,
    /\binsurance\s+agent\b|\bunderwriter\b|\breal\s+estate\s+agent\b/i,
    /\bdriver\b|\bwarehouse\b/i,
  ],
  techTermTitle: [
    /\b(?:ai|ml|llm|qa|sap|aws|azure|gcp|cloud|data|it|saas)\b/i,
    /\b(?:architect|security|analytics|automation|salesforce|informatics)\b/i,
    /\bcomputer\s+science\b|\bprogramming\b/i,
  ],
  relocation: [/\brelocati(on|e)\b/i],
  geography: {
    brazil: [/\bbrazil\b/i],
    latam: [/\blatam\b|\blatin america\b|\bsouth america\b/i],
    americas: [/\bamericas\b|\bnorth america\b|\bunited states\b|\busa\b|\bcanada\b/i],
    worldwide: [/\bworldwide\b|\banywhere\b|\bglobal remote\b/i],
  },
}
