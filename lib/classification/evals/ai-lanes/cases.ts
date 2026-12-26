import type { LaneRoleFocus } from '../../lanes/types';

const IT_ROLLOUT_BODY =
  'Image laptops, replace desktops and close Windows rollout tickets.';
const CLOUD_BODY = 'Run AWS and Kubernetes with Terraform.';
const REACT_AI_BODY =
  'React, TypeScript, Next.js and Jest. We ship AI features powered by LLMs.';

export type AiLaneCase = {
  title: string;
  description?: string;
  /** The only lane the job may be on; `undefined` means no lane. */
  lane: LaneRoleFocus | undefined;
};

/** Synthetic titles modeled on common postings, not collected from a feed. */
export const AI_LANE_CASES: readonly AiLaneCase[] = [
  // Forward deployed.
  { title: 'Forward Deployed Engineer', lane: 'forward_deployed' },
  {
    title: 'Senior Forward-Deployed Software Engineer (Remote, LATAM)',
    lane: 'forward_deployed',
  },
  { title: 'Forward Deployed ML Engineer', lane: 'forward_deployed' },
  { title: 'Forward Deployed AI Engineer, GenAI', lane: 'forward_deployed' },
  { title: 'Forward Deployed Data Engineer', lane: 'forward_deployed' },
  { title: 'Software Engineer, Forward Deployed', lane: 'forward_deployed' },
  { title: 'FDE - Enterprise', lane: 'forward_deployed' },
  { title: 'Deployed Engineer', lane: 'forward_deployed' },
  { title: 'Forward Deploy Engineer - EMEA', lane: 'forward_deployed' },
  { title: 'Deployed Architect (Remote)', lane: 'forward_deployed' },
  { title: 'Senior Applied AI Engineer', lane: 'forward_deployed' },
  { title: 'Engineer, Applied AI', lane: 'forward_deployed' },
  { title: 'AI Deployment Engineer', lane: 'forward_deployed' },
  { title: 'Engenheiro(a) de IA Aplicada', lane: 'forward_deployed' },
  {
    title: 'Deployment Engineer',
    description: 'Bring our LLM agents to production.',
    lane: 'forward_deployed',
  },
  {
    title: 'Deployment Engineer',
    description: 'Own customer-facing deployments end to end.',
    lane: 'forward_deployed',
  },

  // AI and ML.
  { title: 'Senior AI Engineer', lane: 'ai' },
  { title: 'Machine Learning Engineer II', lane: 'ai' },
  { title: 'Staff Software Engineer, AI/ML', lane: 'ai' },
  { title: 'LLM Engineer', lane: 'ai' },
  { title: 'Generative AI Developer', lane: 'ai' },
  { title: 'GenAI Solutions Architect', lane: 'ai' },
  { title: 'Agentic Systems Engineer', lane: 'ai' },
  { title: 'Deep Learning Scientist', lane: 'ai' },
  { title: 'NLP Engineer', lane: 'ai' },
  { title: 'Computer Vision Engineer', lane: 'ai' },
  { title: 'Senior MLOps Engineer', description: CLOUD_BODY, lane: 'ai' },
  { title: 'ML Platform Engineer', description: CLOUD_BODY, lane: 'ai' },
  { title: 'Applied Scientist, Machine Learning', lane: 'ai' },
  { title: 'Research Engineer, LLM Post-Training', lane: 'ai' },
  { title: 'Engenheira de Machine Learning Sênior', lane: 'ai' },
  { title: 'Engenheiro(a) de Inteligência Artificial', lane: 'ai' },
  { title: 'Desenvolvedor de IA Pleno', lane: 'ai' },
  { title: 'Cientista de Dados, Aprendizado de Máquina', lane: 'ai' },
  {
    title: 'ML Engineer',
    description: 'Build data annotation pipelines for our models.',
    lane: 'ai',
  },

  // The title names another job.
  { title: 'Forward Deployed Product Manager', lane: 'product' },
  { title: 'Senior Product Manager, AI', lane: 'product' },
  { title: 'Forward Deployed Recruiter', lane: 'recruiting' },
  { title: 'AI Recruiter', lane: 'recruiting' },
  { title: 'Recruiter, Machine Learning Engineers', lane: undefined },
  {
    title: 'Technical Recruiter - Forward Deployed Engineers',
    lane: undefined,
  },
  { title: 'AI Trainer - Software Engineer', lane: 'annotation' },
  { title: 'Data Annotation Engineer, ML', lane: 'annotation' },
  {
    title: 'Software Engineer, Quantum Computing (AI Task Creation)',
    lane: 'annotation',
  },
  { title: 'AI Data Labeler', lane: 'annotation' },
  { title: 'Account Executive, Forward Deployed Engineering', lane: undefined },
  { title: 'FDE Trainer - EMEA', lane: undefined },
  { title: 'AI Sales Engineer', lane: undefined },
  { title: 'AI Marketing Manager', lane: undefined },
  { title: 'Customer Success Manager, AI', lane: undefined },
  { title: 'AI Product Designer', lane: undefined },
  { title: 'QA Engineer, AI', lane: undefined },
  { title: 'Machine Operator', lane: undefined },

  // AI is the team, the state or the company, not the job.
  {
    title: 'DevOps Engineer, AI',
    description: CLOUD_BODY,
    lane: 'platform',
  },
  {
    title: 'Senior Platform Engineer, AI',
    description: CLOUD_BODY,
    lane: 'platform',
  },
  { title: 'React Engineer', description: REACT_AI_BODY, lane: 'react' },
  { title: 'Senior React Engineer, AI Platform', lane: 'react' },
  { title: 'Software Engineer - Des Moines, IA', lane: undefined },
  { title: 'Software Engineer at Example.ai', lane: undefined },
  {
    title: 'Software Engineer',
    description: 'We use AI and machine learning every day.',
    lane: undefined,
  },
  {
    title: 'Deployment Engineer',
    description: IT_ROLLOUT_BODY,
    lane: undefined,
  },
];
