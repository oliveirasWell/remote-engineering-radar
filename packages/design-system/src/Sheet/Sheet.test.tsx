// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { SheetBackdrop, SheetBody, SheetHeader, SheetPanel } from '.';

const TITLE = 'Filters';
const BODY = 'Remote only';

afterEach(cleanup);

describe('Sheet', () => {
  it('lays out a bottom sheet with a header and a scrollable body', () => {
    render(
      <SheetBackdrop>
        <SheetPanel aria-label={TITLE}>
          <SheetHeader>{TITLE}</SheetHeader>
          <SheetBody>{BODY}</SheetBody>
        </SheetPanel>
      </SheetBackdrop>,
    );

    expect(screen.getByRole('region', { name: TITLE })).toHaveClass(
      'max-h-sheet-height',
      'safe-area-pad',
    );
    expect(screen.getByText(BODY)).toHaveClass('overflow-y-auto');
  });
});
