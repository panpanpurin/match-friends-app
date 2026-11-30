import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { Avatar } from './Avatar';
import { Pagination } from './Pagination';
import { TagInput } from './TagInput';

describe('Pagination', () => {
  test('is hidden when everything fits on one page', () => {
    const { container } = render(<Pagination page={1} pageCount={1} onChange={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  test('moves one page at a time and stops at both ends', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<Pagination page={2} pageCount={3} onChange={onChange} />);
    const user = userEvent.setup();

    expect(screen.getByText('Page 2 of 3')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Previous' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(onChange.mock.calls).toEqual([[1], [3]]);

    rerender(<Pagination page={3} pageCount={3} onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled();
  });
});

describe('TagInput', () => {
  function Tags({ initial }: { initial: string[] }) {
    const [tags, setTags] = useState(initial);
    return <TagInput label="New preference" tags={tags} maxLength={50} onChange={setTags} />;
  }

  function shownTags() {
    return screen.getAllByRole('listitem').map((item) => item.textContent);
  }

  test('adds trimmed names and ignores duplicates in any letter case', async () => {
    render(<Tags initial={['Games']} />);
    const user = userEvent.setup();
    const input = screen.getByLabelText('New preference');

    await user.type(input, '  Anime  {Enter}');
    await user.type(input, 'games{Enter}');
    await user.type(input, '   {Enter}');

    expect(shownTags()).toEqual(['Games', 'Anime']);
    expect(input).toHaveValue('');
  });

  test('removes a name with its button', async () => {
    render(<Tags initial={['Games', 'Anime']} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Remove Games' }));
    expect(shownTags()).toEqual(['Anime']);
  });
});

describe('Avatar', () => {
  test.each([
    ['carol', 'C'],
    ['Game Night', 'GN'],
    ['otaku_corner_fans', 'OC'],
    ['', '?'],
  ])('shows the initials of "%s"', (name, initials) => {
    const { container } = render(<Avatar name={name} />);
    expect(container).toHaveTextContent(initials);
  });

  test('is hidden from screen readers, because the name is always written next to it', () => {
    const { container } = render(<Avatar name="carol" />);
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  });

  test('gives the same name the same color every time', () => {
    const first = render(<Avatar name="dave" />).container.innerHTML;
    const second = render(<Avatar name="DAVE" />).container.innerHTML;
    expect(first).toBe(second);
  });
});
