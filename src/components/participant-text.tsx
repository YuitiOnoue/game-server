import { Fragment } from 'react';

import { InlinePlayerName } from '@/components/player-color-mark';
import type { ParticipantText } from '@/domain/participant-text';
import { usePlayerPalette, type PlayerColorMap } from '@/hooks/use-player-colors';

export function MarkedParticipantText({
  parts,
  colors,
}: {
  parts: ParticipantText;
  colors: PlayerColorMap;
}) {
  const teamColor = usePlayerPalette();
  return parts.map((part, i) => {
    if (typeof part === 'string') return <Fragment key={i}>{part}</Fragment>;
    const id = Number(part.key.slice(2));
    return (
      <InlinePlayerName
        key={i}
        name={part.name}
        color={part.key.startsWith('t:') ? teamColor(id) : colors[id]}
      />
    );
  });
}
