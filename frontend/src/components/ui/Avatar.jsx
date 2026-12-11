import { useState } from 'react';

const PALETTE = ['#6258D3', '#1D6A4C', '#9A5A10', '#B42318', '#4E459D', '#475467'];
const PHOTO_USERS = new Set(['mahesh', 'akshay', 'ajay']);

function initials(name = '') {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function colorFor(name = '') {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return PALETTE[Math.abs(h) % PALETTE.length];
}

export function Avatar({ name, username, size = 26, title }) {
  const [imageFailed, setImageFailed] = useState(false);
  const photo = PHOTO_USERS.has(username) && !imageFailed
    ? `/avatars/${username}.png`
    : null;
  const label = title || name || username || 'User';
  const dimensions = {
    width: size,
    height: size,
    borderRadius: '50%',
  };

  if (photo) {
    return (
      <img
        src={photo}
        alt={label}
        title={label}
        loading="lazy"
        decoding="async"
        onError={() => setImageFailed(true)}
        className="block shrink-0 rounded-full object-cover"
        style={dimensions}
      />
    );
  }

  return (
    <span
      title={label}
      role="img"
      aria-label={label}
      className="inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full font-medium text-white"
      style={{
        ...dimensions,
        background: colorFor(name),
        fontSize: Math.max(10, Math.round(size * 0.42)),
      }}
    >
      {initials(name) || '?'}
    </span>
  );
}
