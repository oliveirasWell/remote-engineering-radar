// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { Alert, Hint, Toast } from '.';

const MESSAGE = 'Saved';

afterEach(cleanup);

describe('Feedback', () => {
  it('mutes a hint', () => {
    render(<Hint>{MESSAGE}</Hint>);

    expect(screen.getByText(MESSAGE)).toHaveClass('text-muted-foreground');
  });

  it.each([Hint, Toast])('has no paragraph margin', (Component) => {
    render(<Component>{MESSAGE}</Component>);

    expect(screen.getByText(MESSAGE)).toHaveClass('m-0');
  });

  it('announces an alert', () => {
    render(<Alert>{MESSAGE}</Alert>);

    expect(screen.getByRole('alert')).toHaveTextContent(MESSAGE);
  });

  it('announces a toast politely by default', () => {
    render(<Toast>{MESSAGE}</Toast>);

    expect(screen.getByRole('status')).toHaveTextContent(MESSAGE);
  });

  it('announces a destructive toast assertively', () => {
    render(<Toast tone="destructive">{MESSAGE}</Toast>);

    expect(screen.getByRole('alert')).toHaveClass('text-destructive');
  });
});
