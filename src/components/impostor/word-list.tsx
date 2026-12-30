import { useState } from 'react';

import { Card } from '@/components/card';
import { PlayerChips } from '@/components/player-chips';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { categoryLabel } from '@/domain/dictionary';
import type { ImpostorGame } from '@/domain/impostor';

/**
 * IMP-01.12: "Ver palavras possíveis" na rodada. Mostra a todos as palavras da
 * categoria, sem destacar a sorteada.
 */
export function PossibleWords({ list }: { list: ImpostorGame['wordList'] }) {
  const [open, setOpen] = useState(false);
  if (!list) return null;
  return (
    <>
      <PrimaryButton
        label={open ? 'Esconder palavras possíveis' : 'Ver palavras possíveis'}
        variant="secondary"
        icon="format-list-bulleted"
        onPress={() => setOpen((v) => !v)}
      />
      {open && (
        <Card>
          <ThemedText type="smallBold">
            Palavras possíveis ({categoryLabel(list.category)}, {list.words.length})
          </ThemedText>
          <PlayerChips names={list.words} />
        </Card>
      )}
    </>
  );
}
