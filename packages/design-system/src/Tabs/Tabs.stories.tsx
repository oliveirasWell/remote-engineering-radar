import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Tab } from './Tab.js';
import { TabList } from './TabList.js';

const TABS = ['Jobs', 'Companies', 'Report'];

const Demo = () => {
  const [selected, setSelected] = useState(TABS[0]);
  return (
    <TabList aria-label="Sections">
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

const meta = { title: 'Tabs', component: Demo } satisfies Meta<typeof Demo>;

export default meta;

export const Default: StoryObj<typeof meta> = {};
