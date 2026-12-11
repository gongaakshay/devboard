import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Avatar } from './Avatar';

describe('Avatar', () => {
  it.each([
    ['mahesh', 'Mahesh'],
    ['akshay', 'Akshay'],
    ['ajay', 'Ajay'],
  ])('shows only the mapped photo for %s', (username, name) => {
    render(<Avatar name={name} username={username} />);
    const avatar = screen.getByRole('img', { name });

    expect(avatar.tagName).toBe('IMG');
    expect(avatar).toHaveAttribute('src', `/avatars/${username}.png`);
    expect(avatar.textContent).toBe('');
  });

  it('falls back to initials when the photo cannot be loaded', () => {
    render(<Avatar name="Akshay Kumar" username="akshay" />);
    fireEvent.error(screen.getByRole('img', { name: 'Akshay Kumar' }));
    const avatar = screen.getByRole('img', { name: 'Akshay Kumar' });

    expect(avatar).toHaveTextContent('AK');
    expect(avatar.tagName).toBe('SPAN');
    expect(avatar.querySelector('img')).not.toBeInTheDocument();
  });

  it('does not request photos for unsupported usernames', () => {
    render(<Avatar name="Guest User" username="guest" />);

    expect(screen.getByRole('img', { name: 'Guest User' }).querySelector('img'))
      .not.toBeInTheDocument();
  });
});
