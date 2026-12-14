import React, { useState } from 'react';

interface HeroAvatarProps {
  slug: string;
  heroDisplay: string;
  team: 'radiant' | 'dire';
  size?: 'sm' | 'md' | 'lg';
}

export const HeroAvatar: React.FC<HeroAvatarProps> = ({
  slug,
  heroDisplay,
  team,
  size = 'md',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-10 h-6 rounded-md text-[10px]'
      : size === 'lg'
        ? 'w-24 h-14 rounded-xl text-base'
        : 'w-14 h-8 rounded-lg text-xs';

  const borderClass =
    team === 'radiant'
      ? 'ring-1 ring-emerald-400/50'
      : 'ring-1 ring-rose-400/50';

  const bgFallback =
    team === 'radiant'
      ? 'bg-gradient-to-br from-emerald-900/90 to-slate-900 text-emerald-200'
      : 'bg-gradient-to-br from-rose-900/90 to-slate-900 text-rose-200';

  const initials = heroDisplay
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 3)
    .toUpperCase();

  if (!slug || imgFailed) {
    return (
      <div
        className={`${dims} ${borderClass} ${bgFallback} flex items-center justify-center font-bold tracking-wider shrink-0 select-none`}
        title={heroDisplay}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={`https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes/${slug}.png`}
      alt={heroDisplay}
      onError={() => setImgFailed(true)}
      className={`${dims} ${borderClass} object-cover bg-slate-900 shrink-0`}
    />
  );
};
