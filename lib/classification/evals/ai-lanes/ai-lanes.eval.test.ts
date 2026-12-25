import { classifyJob, shouldPersistClassifiedJob } from '../../classify-job';
import { LANE_ROLE_FOCUS_VALUES } from '../../lanes/lane-strategies';
import { AI_LANE_CASES } from './cases';

const DATA_STACK_BODY =
  'Train models on Spark, orchestrate with Airflow and serve them in Java.';
const DATA_STACK_TITLES = [
  'Senior Machine Learning Engineer',
  'Forward Deployed Engineer',
] as const;

describe('AI and forward deployed lanes eval', () => {
  it.each(AI_LANE_CASES)(
    '$title ($description) is on lane $lane',
    ({ title, description, lane }) => {
      const { roleFocus } = classifyJob({ title, description });

      expect(
        LANE_ROLE_FOCUS_VALUES.filter((value) => roleFocus.includes(value)),
      ).toEqual(lane ? [lane] : []);
    },
  );

  it.each(DATA_STACK_TITLES)(
    'stores a %s whose body names Spark, Airflow and Java',
    (title) => {
      expect(
        shouldPersistClassifiedJob(
          classifyJob({ title, description: DATA_STACK_BODY }),
        ),
      ).toBe(true);
    },
  );
});
