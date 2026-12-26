// @vitest-environment jsdom

import { render, screen, within } from '@testing-library/react';
import { localizedPath } from '@/lib/i18n/localized-path/localized-path';
import { I18N_TEST } from '../../i18n-fixtures';
import { I18nProvider } from '@/components/i18n/I18nProvider/I18nProvider';
import { TEST_REPORT_JOB } from '@/components/report/test-fixtures';
import { LOCALE_COOKIE, messagesFor } from '@/lib/i18n/messages';
import { getJobDetailData } from '@/lib/report/get-jobs-page-data';
import { TEST_COMPANY, TEST_JOB } from '@/lib/db/repositories/test-fixtures';
import {
  TEST_JOB_ID,
  TEST_REPORT_ERROR_MESSAGE,
} from '@/lib/report/test-fixtures';
import { resolvePageSection } from '@/test/render-helpers/resolve-page-section';
import JobDetailPage from './page';
import * as detailRoute from './page';
import JobNotFound from './not-found';

const detailJob = { ...TEST_REPORT_JOB, id: TEST_JOB_ID };

const GENERATED_REASONS = [
  { source: 'Senior', translated: 'Sênior' },
  { source: 'Staff', translated: 'Staff' },
  { source: 'Mid-level', translated: 'Pleno' },
  { source: 'Junior', translated: 'Júnior' },
  { source: 'Frontend', translated: 'Frontend' },
  { source: 'Fullstack', translated: 'Fullstack' },
  { source: 'Remote', translated: 'Remoto' },
  { source: 'On-site only', translated: 'Somente presencial' },
  { source: 'Brazil', translated: 'Brasil' },
  { source: 'LATAM', translated: 'América Latina' },
  { source: 'Americas', translated: 'Américas' },
  {
    source: 'Relocation required',
    translated: 'Mudança de cidade ou país obrigatória',
  },
  { source: 'Unrelated stack', translated: 'Tecnologias fora do foco' },
  { source: 'Unrelated role', translated: 'Cargo fora do foco' },
];

const PORTUGUESE_JOBS_PATH = localizedPath('pt-BR', '/jobs');
const AREA_URL = 'https://area.example';
const AREA_SAVE_PATH = '/save';
vi.mock('@/lib/report/get-jobs-page-data', () => ({
  getJobDetailData: vi.fn(),
}));

afterEach(() => {
  document.cookie = `${LOCALE_COOKIE}=; path=/; max-age=0`;
});

describe('JobDetailPage translation', () => {
  it('translates the real not-found boundary and preserves the jobs link', () => {
    const { jobs } = messagesFor('pt-BR');
    render(
      <I18nProvider locale="pt-BR">
        <JobNotFound />
      </I18nProvider>,
    );
    expect(screen.getByText(jobs.notFound)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: jobs.backToJobs })).toHaveAttribute(
      'href',
      PORTUGUESE_JOBS_PATH,
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('translates known generated reasons while preserving technology names and unknown text', async () => {
    const unchangedReasons = [...detailJob.technologies, ...detailJob.reasons];
    const reasons = [
      ...GENERATED_REASONS.map(({ source }) => source),
      ...unchangedReasons,
    ];
    vi.mocked(getJobDetailData).mockResolvedValue({
      job: { ...detailJob, reasons },
    });
    const page = JobDetailPage({
      params: Promise.resolve({ id: detailJob.id, lang: I18N_TEST.portuguese }),
    });
    render(
      <I18nProvider locale="pt-BR">
        {await resolvePageSection(page)}
      </I18nProvider>,
    );
    const list = within(screen.getByRole('list'));
    expect(
      list
        .getAllByRole('listitem')
        .map((item) => item.querySelector('span')?.textContent),
    ).toEqual([
      ...GENERATED_REASONS.map(({ translated }) => translated),
      ...unchangedReasons,
    ]);
  });

  it.each([{ data: { job: detailJob } }])(
    'translates the detail state without altering original content',
    async ({ data }) => {
      const { jobDetail, jobs } = messagesFor('pt-BR');
      vi.mocked(getJobDetailData).mockResolvedValue(data);
      const page = JobDetailPage({
        params: Promise.resolve({
          id: detailJob.id,
          lang: I18N_TEST.portuguese,
        }),
      });
      render(
        <I18nProvider locale="pt-BR">
          {await resolvePageSection(page)}
        </I18nProvider>,
      );
      expect(
        screen.getByRole('link', { name: jobs.backToJobs }),
      ).toHaveAttribute('href', PORTUGUESE_JOBS_PATH);
      expect(
        screen.getByRole('heading', { level: 1, name: data.job.title }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('heading', { name: jobDetail.reasonsTitle }),
      ).toBeInTheDocument();
      expect(screen.getByText(detailJob.description ?? '')).toBeInTheDocument();
      for (const reason of data.job.reasons) {
        expect(screen.getByText(reason)).toBeInTheDocument();
      }
      expect(getJobDetailData).toHaveBeenLastCalledWith(detailJob.id);
    },
  );
});

const MALFORMED_IDS = [
  '',
  'not-a-uuid',
  `${TEST_JOB_ID}extra`,
  ` ${TEST_JOB_ID} `,
  TEST_JOB_ID.replace('-4789-', '-0789-'),
  TEST_JOB_ID.replace('-4789-', '-6789-'),
  TEST_JOB_ID.replace('-4789-', '-7789-'),
  TEST_JOB_ID.replace('-abcd-', '-cbcd-'),
];

describe('JobDetailPage cache boundary', () => {
  beforeEach(() => {
    vi.mocked(getJobDetailData).mockReset().mockResolvedValue({ job: null });
  });

  it.each(MALFORMED_IDS)(
    'throws notFound without calling the reader for malformed id %j',
    async (id) => {
      await expect(
        resolvePageSection(
          JobDetailPage({
            params: Promise.resolve({ id, lang: I18N_TEST.english }),
          }),
        ),
      ).rejects.toMatchObject({ digest: 'NEXT_HTTP_ERROR_FALLBACK;404' });
      expect(getJobDetailData).not.toHaveBeenCalled();
    },
  );

  it.each([1, 2, 3, 4, 5])(
    'lowercases valid version %i UUIDs before looking up even unknown jobs',
    async (version) => {
      const id = TEST_JOB_ID.replace('-4789-', `-${version}789-`);
      await expect(
        resolvePageSection(
          JobDetailPage({
            params: Promise.resolve({
              id: id.toUpperCase(),
              lang: I18N_TEST.english,
            }),
          }),
        ),
      ).rejects.toMatchObject({ digest: 'NEXT_HTTP_ERROR_FALLBACK;404' });

      expect(getJobDetailData).toHaveBeenCalledExactlyOnceWith(id);
    },
  );

  it('propagates the original failure rather than notFound and recovers on the next request', async () => {
    const props = {
      params: Promise.resolve({ id: TEST_JOB_ID, lang: I18N_TEST.english }),
    };
    vi.mocked(getJobDetailData)
      .mockRejectedValueOnce(new Error(TEST_REPORT_ERROR_MESSAGE))
      .mockResolvedValueOnce({
        job: {
          ...TEST_JOB,
          id: TEST_JOB_ID,
          companyId: TEST_COMPANY.slug,
          companyName: TEST_COMPANY.name,
          company: null,
          technologies: [...TEST_JOB.technologies],
          postedAt: null,
          clickCount: 0,
          reasons: [],
          countries: [],
        },
      });

    await expect(resolvePageSection(JobDetailPage(props))).rejects.toThrow(
      TEST_REPORT_ERROR_MESSAGE,
    );
    render(await resolvePageSection(JobDetailPage(props)));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: TEST_JOB.title }),
    ).toBeInTheDocument();
    expect(vi.mocked(getJobDetailData).mock.calls).toStrictEqual([
      [TEST_JOB_ID],
      [TEST_JOB_ID],
    ]);
  });

  it.each(MALFORMED_IDS)(
    'rejects malformed metadata id %j before any database read',
    async (id) => {
      expect(detailRoute).toHaveProperty(
        'generateMetadata',
        expect.any(Function),
      );
      await expect(
        detailRoute.generateMetadata({
          params: Promise.resolve({ id, lang: 'en' }),
        }),
      ).rejects.toMatchObject({ digest: 'NEXT_HTTP_ERROR_FALLBACK;404' });
      expect(getJobDetailData).not.toHaveBeenCalled();
    },
  );

  it('rejects unavailable job metadata but preserves database failures', async () => {
    expect(detailRoute).toHaveProperty(
      'generateMetadata',
      expect.any(Function),
    );
    const props = {
      params: Promise.resolve({ id: TEST_JOB_ID, lang: I18N_TEST.english }),
    };
    await expect(detailRoute.generateMetadata(props)).rejects.toMatchObject({
      digest: 'NEXT_HTTP_ERROR_FALLBACK;404',
    });
    const error = new Error(TEST_REPORT_ERROR_MESSAGE);
    vi.mocked(getJobDetailData).mockRejectedValueOnce(error);
    await expect(detailRoute.generateMetadata(props)).rejects.toBe(error);
  });

  it('uses the full detail read for factual job metadata and a normalized self canonical', async () => {
    expect(detailRoute).toHaveProperty(
      'generateMetadata',
      expect.any(Function),
    );
    vi.mocked(getJobDetailData).mockResolvedValueOnce({ job: detailJob });
    const metadata = await detailRoute.generateMetadata({
      params: Promise.resolve({ id: TEST_JOB_ID.toUpperCase(), lang: 'en' }),
    });
    expect(metadata).toMatchObject({
      title: `${detailJob.title} at ${detailJob.companyName}`,
      alternates: { canonical: `/jobs/${TEST_JOB_ID}` },
      robots: { index: true, follow: true },
    });
    expect(metadata.description).toBe(
      'Senior Frontend Engineer at Acme Robotics. Work model: remote. Technologies: React, TypeScript, GraphQL. Location: LATAM.',
    );
    expect(getJobDetailData).toHaveBeenCalledExactlyOnceWith(TEST_JOB_ID);
  });
});

describe('job metadata and structured data', () => {
  it('describes a Portuguese job from its own fields and leaves out missing ones', async () => {
    vi.mocked(getJobDetailData).mockResolvedValueOnce({
      job: { ...detailJob, technologies: [], location: 'Remote' },
    });
    const { description } = await detailRoute.generateMetadata({
      params: Promise.resolve({ id: TEST_JOB_ID, lang: I18N_TEST.portuguese }),
    });
    expect(description).toBe(
      'Senior Frontend Engineer na Acme Robotics. Modelo de trabalho: remoto.',
    );
  });

  it('renders the breadcrumb and job posting as JSON-LD', async () => {
    vi.mocked(getJobDetailData).mockResolvedValue({ job: detailJob });
    const { container } = render(
      <I18nProvider locale="pt-BR">
        {await resolvePageSection(
          JobDetailPage({
            params: Promise.resolve({
              id: detailJob.id,
              lang: I18N_TEST.portuguese,
            }),
          }),
        )}
      </I18nProvider>,
    );
    const types = [
      ...container.querySelectorAll('script[type="application/ld+json"]'),
    ].map((script) => JSON.parse(script.textContent ?? '')['@type']);
    expect(types).toStrictEqual(['BreadcrumbList', 'JobPosting']);
  });
});

describe('save to the members area', () => {
  const renderDetail = async () => {
    vi.mocked(getJobDetailData).mockResolvedValue({ job: detailJob });
    const page = JobDetailPage({
      params: Promise.resolve({ id: detailJob.id, lang: I18N_TEST.portuguese }),
    });
    render(
      <I18nProvider locale="pt-BR">
        {await resolvePageSection(page)}
      </I18nProvider>,
    );
  };

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('submits this job to the area save route without a crawlable link', async () => {
    vi.stubEnv('NEXT_PUBLIC_AREA_URL', AREA_URL);
    await renderDetail();

    const { save } = messagesFor('pt-BR').jobDetail;
    expect(screen.queryByRole('link', { name: save })).not.toBeInTheDocument();
    const { form } = screen.getByRole<HTMLButtonElement>('button', {
      name: save,
    });
    expect(form).toHaveAttribute('action', `${AREA_URL}${AREA_SAVE_PATH}`);
    expect(form).toHaveAttribute('method', 'get');
    expect(Object.fromEntries(new FormData(form ?? undefined))).toStrictEqual({
      job: detailJob.id,
    });
  });

  it('renders no save button when the area is not configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_AREA_URL', '');
    await renderDetail();

    expect(
      screen.queryByRole('button', {
        name: messagesFor('pt-BR').jobDetail.save,
      }),
    ).not.toBeInTheDocument();
  });
});
