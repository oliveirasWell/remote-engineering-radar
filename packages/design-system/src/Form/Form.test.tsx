// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { FormField, Input, Label, Select, Textarea } from '.';

const LABEL = 'Email';
const FIELD_ID = 'email';

afterEach(cleanup);

describe('Form controls', () => {
  it.each([
    ['textbox', Input],
    ['combobox', Select],
    ['textbox', Textarea],
  ] as const)('names a %s through its label', (role, Control) => {
    render(
      <FormField>
        <Label htmlFor={FIELD_ID}>{LABEL}</Label>
        <Control id={FIELD_ID} className="w-full" />
      </FormField>,
    );

    expect(screen.getByRole(role, { name: LABEL })).toHaveClass(
      'min-h-touch',
      'text-control',
      'w-full',
    );
  });
});
