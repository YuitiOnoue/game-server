import type { ScoreKey } from './scoring';

export type Participant = { name: string; key: ScoreKey };
export type ParticipantText = readonly (string | Participant)[];

export function joinParticipantText(
  items: readonly ParticipantText[],
  separator: string,
  last = separator,
): ParticipantText {
  return items.flatMap((item, i) =>
    i === 0 ? item : [i === items.length - 1 ? last : separator, ...item],
  );
}

export function participantTextValue(parts: ParticipantText): string {
  return parts.map((part) => (typeof part === 'string' ? part : part.name)).join('');
}
