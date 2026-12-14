import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { openImpostorGame } from '@/components/impostor/navigation';
import { RemoteWait } from '@/components/impostor/remote-wait';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { InlinePlayerName } from '@/components/player-color-mark';
import { PassPhone } from '@/components/pass-phone';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  addImpostorWord,
  ImpostorError,
  impostorErrorMessage,
  startImpostorGameFromBank,
} from '@/db/impostor-repository';
import { players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import {
  MAX_HINT_LENGTH,
  MAX_WORD_LENGTH,
  prepareBankWord,
  wordErrorMessage,
} from '@/domain/impostor';
import { lerPalavraOnline } from '@/domain/online/impostor';
import type { PlayerId } from '@/domain/teams';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useHideSecret } from '@/hooks/use-hide-secret';
import { usePalavrasOnline } from '@/hooks/use-palavras-online';

/**
 * Rodada de palavras (IMP-03.1, IMP-03.6): o celular passa por todos os jogadores da
 * sessão, e cada um escreve uma palavra e uma dica em segredo. Cada palavra vai para
 * o banco da sessão assim que é salva. Com `iniciar=1`, começa a partida no fim.
 * Com a sala online, quem está conectado escreve no próprio aparelho, ao mesmo tempo que os
 * outros, e o celular só passa por quem não tem aparelho (IMP-10.2).
 */
export default function ImpostorWordsRoundScreen() {
  const bottomInset = useBottomInsetPadding();
  const db = useDatabase();
  const { id, iniciar } = useLocalSearchParams<{ id: string; iniciar?: string }>();
  const sessionId = Number(id);
  const colors = usePlayerColors(sessionId);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  /** Quem já escreveu a palavra nesta rodada. */
  const [done, setDone] = useState<PlayerId[]>([]);
  const [openFor, setOpenFor] = useState<PlayerId | null>(null);
  const [word, setWord] = useState('');
  const [hint, setHint] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [aqui, setAqui] = useState(false);
  /** Recusas da palavra mandada por cada aparelho (IMP-10.2). */
  const [remoto, setRemoto] = useState<Record<PlayerId, { erro: string; tentativa: number }>>({});
  useHideSecret(() => setOpenFor(null));

  /** Guarda a palavra do jogador no banco; devolve a mensagem de erro, se houver. */
  const stored = useRef(new Set<PlayerId>());
  const store = (playerId: PlayerId, text: string, hintText: string): string | null => {
    if (stored.current.has(playerId)) return null;
    const prepared = prepareBankWord(text, hintText, playerId);
    if (!prepared.ok) return wordErrorMessage[prepared.error];
    addImpostorWord(db, sessionId, prepared.word);
    stored.current.add(playerId);
    setDone((d) => (d.includes(playerId) ? d : [...d, playerId]));
    return null;
  };

  const { vinculados, hostId } = usePalavrasOnline(
    sessionId,
    (jogador) => {
      const p = players.find((x) => x.id === jogador);
      if (!p || aqui) return null;
      if (done.includes(jogador)) return { tela: 'impostor-escreveu', nome: p.name };
      return {
        tela: 'impostor-escrever',
        nome: p.name,
        quem: 'jogador',
        dicaObrigatoria: true,
        erro: remoto[jogador]?.erro ?? null,
        tentativa: remoto[jogador]?.tentativa ?? 0,
      };
    },
    (jogador, dados) => {
      const palavra = lerPalavraOnline(dados);
      if (!palavra || aqui || done.includes(jogador) || openFor === jogador) return;
      if (!players.some((p) => p.id === jogador)) return;
      const erro = store(jogador, palavra.palavra, palavra.dica);
      if (erro) {
        setRemoto((r) => ({
          ...r,
          [jogador]: { erro, tentativa: (r[jogador]?.tentativa ?? 0) + 1 },
        }));
      }
    },
  );
  const remote = aqui ? [] : vinculados;
  const pending = players.filter((p) => !done.includes(p.id));
  const player =
    players.find((p) => p.id === openFor) ??
    pending.find((p) => p.id === hostId) ??
    pending.find((p) => !remote.includes(p.id));

  const finished = useRef(false);
  const finish = () => {
    if (iniciar !== '1') {
      router.back();
      return;
    }
    try {
      openImpostorGame(sessionId, startImpostorGameFromBank(db, sessionId));
    } catch (e) {
      if (e instanceof ImpostorError) {
        setError(impostorErrorMessage(e.code));
        return;
      }
      throw e;
    }
  };
  // Fim da rodada: todos escreveram, aqui ou no próprio aparelho.
  useEffect(() => {
    if (finished.current || players.length === 0 || done.length < players.length) return;
    finished.current = true;
    finish();
  });

  const save = () => {
    if (!player) return;
    const erro = store(player.id, word, hint);
    if (erro) {
      setError(erro);
      return;
    }
    setWord('');
    setHint('');
    setError(null);
    setOpenFor(null);
  };

  if (!player && pending.length > 0) {
    return (
      <ThemedView style={styles.container}>
        <RemoteWait
          title="Cada um escreve a palavra no próprio celular"
          progress={`${done.length} de ${players.length} já escreveram`}
          waitingFor={pending.map((p) => ({ name: p.name, color: colors[p.id] }))}
          onUseThisPhone={() => setAqui(true)}
          useThisPhoneLabel="Escrever neste celular"
        />
      </ThemedView>
    );
  }

  if (!player) {
    return (
      <ThemedView style={[styles.container, styles.center]}>
        {error && <ThemedText themeColor="danger">{error}</ThemedText>}
      </ThemedView>
    );
  }

  if (openFor !== player.id) {
    return (
      <ThemedView style={styles.container}>
        <PassPhone
          own={hostId === player.id}
          fallback={aqui && vinculados.includes(player.id)}
          name={player.name}
          color={colors[player.id]}
          note={`Palavra ${done.length + 1} de ${players.length}. Escreva sem que ninguém veja.`}
          onReveal={() => setOpenFor(player.id)}
        />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingScreen>
        <ScrollView
          contentContainerStyle={[styles.content, bottomInset]}
          keyboardShouldPersistTaps="handled">
          <ThemedText type="subtitle">
            <InlinePlayerName name={player.name} color={colors[player.id]} />, sua palavra
          </ThemedText>
          <TextField
            value={word}
            onChangeText={(text) => {
              setWord(text);
              setError(null);
            }}
            maxLength={MAX_WORD_LENGTH}
            autoFocus
            autoCorrect={false}
            accessibilityLabel="Palavra secreta"
            placeholder="Ex.: Praia"
          />
          <ThemedText type="smallBold">Dica para o impostor</ThemedText>
          <TextField
            value={hint}
            onChangeText={(text) => {
              setHint(text);
              setError(null);
            }}
            maxLength={MAX_HINT_LENGTH}
            autoCorrect={false}
            onSubmitEditing={save}
            accessibilityLabel="Dica"
            placeholder="Ex.: Verão"
          />
          <ThemedText type="small" themeColor="textSecondary">
            Se a sua palavra for sorteada, você nunca vai ser o impostor nessa partida.
          </ThemedText>
          {error && <ThemedText themeColor="danger">{error}</ThemedText>}
          <PrimaryButton icon={ACTION_ICONS.salvar} label="Salvar palavra" onPress={save} />
        </ScrollView>
      </KeyboardAvoidingScreen>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.three,
  },
});
