// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Dialog } from './Dialog';

const NAME = 'Filters';
const FIRST = 'Apply';
const LAST = 'Docs';
const OPENER = 'Open';

afterEach(cleanup);

const renderDialog = () => {
  const onClose = vi.fn();
  const view = render(
    <Dialog aria-label={NAME} onClose={onClose}>
      <button type="button">{FIRST}</button>
      <a href="#docs">{LAST}</a>
    </Dialog>,
  );
  return {
    ...view,
    onClose,
    dialog: screen.getByRole('dialog', { name: NAME }),
    first: screen.getByRole('button', { name: FIRST }),
    last: screen.getByRole('link', { name: LAST }),
  };
};

describe('Dialog', () => {
  it('is modal and takes focus', () => {
    const { dialog } = renderDialog();

    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveFocus();
  });

  it('draws no outline around the focused panel', () => {
    expect(renderDialog().dialog).toHaveClass('outline-none');
  });

  it('closes on Escape and on a backdrop click only', () => {
    const { dialog, onClose } = renderDialog();

    fireEvent.click(dialog);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.click(screen.getByRole('presentation'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('wraps Tab focus in both directions, links included', () => {
    const { first, last } = renderDialog();

    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(first).toHaveFocus();

    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
  });

  it('returns focus to the opener when it closes', () => {
    const opener = document.body.appendChild(document.createElement('button'));
    opener.textContent = OPENER;
    opener.focus();
    const { unmount } = renderDialog();

    unmount();

    expect(opener).toHaveFocus();
    opener.remove();
  });

  it('returns focus to the opener when a field focused itself', () => {
    const opener = document.body.appendChild(document.createElement('button'));
    opener.focus();
    const { unmount } = render(
      <Dialog aria-label={NAME} onClose={vi.fn()}>
        <input autoFocus />
      </Dialog>,
    );

    unmount();

    expect(opener).toHaveFocus();
    opener.remove();
  });

  it('lets a caller remove the height limit', () => {
    render(
      <Dialog aria-label={NAME} className="md:max-h-none" onClose={vi.fn()}>
        {FIRST}
      </Dialog>,
    );

    expect(screen.getByRole('dialog')).not.toHaveClass(
      'max-h-sheet-height',
      'md:max-h-sheet-height',
    );
  });
});
