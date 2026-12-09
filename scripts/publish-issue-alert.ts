const GITHUB_API_URL = 'https://api.github.com';
const GITHUB_ACCEPT = 'application/vnd.github+json';

export type IssueAlertClient = {
  listOpenIssues: () => Promise<{ number: number; title: string }[]>;
  createIssue: (title: string, body: string) => Promise<void>;
  commentOnIssue: (issueNumber: number, body: string) => Promise<void>;
};

export const publishIssueAlert = async (
  client: IssueAlertClient,
  title: string,
  body: string,
): Promise<'created' | 'commented'> => {
  const open = (await client.listOpenIssues()).find(
    (issue) => issue.title === title,
  );
  if (open) {
    await client.commentOnIssue(open.number, body);
    return 'commented';
  }

  await client.createIssue(title, body);
  return 'created';
};

export const requireEnv = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name}`);
  }
  return value;
};

const isIssue = (value: unknown): value is { number: number; title: string } =>
  typeof value === 'object' &&
  value !== null &&
  'number' in value &&
  typeof value.number === 'number' &&
  'title' in value &&
  typeof value.title === 'string';

const githubJson = async (
  token: string,
  path: string,
  init?: RequestInit,
): Promise<unknown> => {
  const response = await fetch(`${GITHUB_API_URL}${path}`, {
    ...init,
    headers: {
      accept: GITHUB_ACCEPT,
      authorization: `Bearer ${token}`,
      ...(init?.body ? { 'content-type': 'application/json' } : {}),
    },
  });
  if (!response.ok) {
    throw new Error(`GitHub request failed: ${response.status} ${path}`);
  }
  return response.json();
};

export const createGitHubIssueClient = (
  token: string,
  repository: string,
): IssueAlertClient => ({
  listOpenIssues: async () => {
    const payload = await githubJson(
      token,
      `/repos/${repository}/issues?state=open&per_page=100`,
    );
    if (!Array.isArray(payload) || !payload.every(isIssue)) {
      throw new Error('GitHub issues response has an unexpected shape');
    }
    return payload.map(({ number, title }) => ({ number, title }));
  },
  createIssue: async (title, body) => {
    await githubJson(token, `/repos/${repository}/issues`, {
      method: 'POST',
      body: JSON.stringify({ title, body }),
    });
  },
  commentOnIssue: async (issueNumber, body) => {
    await githubJson(
      token,
      `/repos/${repository}/issues/${issueNumber}/comments`,
      {
        method: 'POST',
        body: JSON.stringify({ body }),
      },
    );
  },
});
