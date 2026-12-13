// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Tab, TabList } from '.';

const TABS = ['Jobs', 'Companies', 'Report'];
const LIST = 'Sections';

const Harness = () => {
  const [selected, setSelected] = useState(TABS[0]);
  return (
    <TabList aria-label={LIST}>
      {TABS.map((tab) => (
        <Tab
          key={tab}
          aria-selected={tab === selected}
          onClick={() => setSelected(tab)}
        >
          {tab}
        </Tab>
      ))}
    </TabList>
  );
};

const tab = (index: number) => screen.getByRole('tab', { name: TABS[index] });

afterEach(cleanup);

describe('Tabs', () => {
  it('keeps only the selected tab in the tab order', () => {
    render(<Harness />);

    expect(tab(0)).toHaveAttribute('tabindex', '0');
    expect(tab(1)).toHaveAttribute('tabindex', '-1');
  });

  it.each([
    ['ArrowRight', 1],
    ['ArrowLeft', 2],
    ['End', 2],
    ['Home', 0],
  ])('selects and focuses with %s', (key, expected) => {
    render(<Harness />);

    fireEvent.keyDown(tab(0), { key });

    expect(tab(expected)).toHaveFocus();
    expect(tab(expected)).toHaveAttribute('aria-selected', 'true');
  });
});
