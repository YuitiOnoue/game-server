import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { CountdownTimer } from '@/components/countdown-timer';
import { useDatabase } from '@/components/database-provider';
import { GameHeader } from '@/components/game-header';
import { KeepAwake } from '@/components/keep-awake';
import { Notice } from '@/components/notice';
import { PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { QSE_RULES, QseSetupFields, QseStartButton, useQseSetup } from '@/components/qse-setup';
import {
  PERSONAGEM_OCULTO,
  QseOthersToggle,
  QseRevealButton,
  QseTurnCharacter,
} from '@/components/qse-reveal-button';
import { ScreenFooter } from '@/components/screen-footer';
import { SecretCard } from '@/components/secret-card';
import { SecretEntry } from '@/components/secret-entry';
import { SwipeToReveal } from '@/components/swipe-to-reveal';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { UndoDialog } from '@/components/undo-dialog';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  endQse,
  guessedQse,
  nextQseReveal,
  passQse,
  qseGameQuery,
  startQsePlay,
  undoQse,
  writeQseCharacter,
} from '@/db/qse-repository';
import { qseGames } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { ordinal } from '@/domain/placement';
import {
  currentQsePlayer,
  MAX_QSE_CHARACTER_LENGTH,
  nextQsePlayer,
  playersInPlay,
  qsePlacement,
  qseUndoLabel,
  revealing,
  writingPair,
  type QseState,
} from '@/domain/quem-sou-eu';
import { escondidosNoHost, todosNoProprioAparelho } from '@/domain/online/quem-sou-eu';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { useQseSala, type QseSala } from '@/hooks/use-qse-online';
import { useTheme } from '@/hooks/use-theme';

/** QSE-04.5: o timer da vez só vibra, como o da rodada do Impostor. */
const QSE_ALERT = { vibrate: true, sound: false };

/** Funciona também depois de recarregar a página, quando não há tela anterior. */
const voltarAoMenu = (sessionId: number) =>
  router.dismissTo({ pathname: '/sessao/[id]', params: { id: String(sessionId) } });

type Colors = Record<number, string | undefined>;

/** "Quem sou eu?" (docs/requisitos/jogos/quem-sou-eu.md): configurar, escrever, distribuir e jogar. */
export default function QuemSouEuScreen() {
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const colors = usePlayerColors(sessionId);
  const sala = useQseSala(sessionId);
  const game = useDbQuery(() => qseGameQuery(db, sessionId).get() ?? null, [qseGames], sessionId);

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: 'Quem sou eu?' }} />
      {/* A tela fica ligada durante o jogo (RNF-07). */}
      {game && <KeepAwake />}
      {!game ? (
        <Configurar sessionId={sessionId} />
      ) : game.state.phase === 'escrever' ? (
        <Escrever
          key={game.state.step}
          sessionId={sessionId}
          state={game.state}
          colors={colors}
          previous={game.previous}
          sala={sala}
        />
      ) : game.state.phase === 'distribuir' ? (
        <Distribuir
          key={game.state.step}
          sessionId={sessionId}
          state={game.state}
          colors={colors}
          previous={game.previous}
          sala={sala}
        />
      ) : game.state.phase === 'jogo' ? (
        <Jogo
          sessionId={sessionId}
          state={game.state}
          colors={colors}
          previous={game.previous}
          sala={sala}
        />
      ) : (
        <Fim sessionId={sessionId} state={game.state} colors={colors} previous={game.previous} />
      )}
    </ThemedView>
  );
}

/** QSE-05.2: "Jogar de novo" volta para as mesmas opções da Nova partida. */
function Configurar({ sessionId }: { sessionId: number }) {
  const setup = useQseSetup(sessionId);
  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText>{QSE_RULES}</ThemedText>
        <QseSetupFields setup={setup} />
      </ScrollView>
      <ScreenFooter>
        <QseStartButton setup={setup} />
      </ScreenFooter>
    </>
  );
}

type FaseProps = { sessionId: number; state: QseState; colors: Colors; previous: QseState | null };
/** `sala`: sala online do jogo (QSE-07), ou `null` no passa e repassa. */
type FaseComSala = FaseProps & { sala: QseSala | null };

/** Desfazer e Encerrar, no cabeçalho, com as confirmações (guia de interface, T4). */
function Topo({ sessionId, state, previous }: Pick<FaseProps, 'sessionId' | 'state' | 'previous'>) {
  const db = useDatabase();
  const [confirmar, setConfirmar] = useState<'desfazer' | 'encerrar' | null>(null);
  const desfazer = qseUndoLabel(previous, state);
  return (
    <>
      <GameHeader
        undo={{ label: desfazer, disabled: !previous, onPress: () => setConfirmar('desfazer') }}
        onEnd={() => setConfirmar('encerrar')}
      />
      <UndoDialog
        visible={confirmar === 'desfazer'}
        label={desfazer}
        onConfirm={() => {
          setConfirmar(null);
          undoQse(db, sessionId);
        }}
        onCancel={() => setConfirmar(null)}
      />
      <ConfirmDialog
        visible={confirmar === 'encerrar'}
        title="Encerrar o Quem sou eu?"
        tone="danger"
        message="O jogo sai da sessão, sem colocação."
        confirmLabel="Encerrar"
        onConfirm={() => {
          setConfirmar(null);
          endQse(db, sessionId);
          voltarAoMenu(sessionId);
        }}
        onCancel={() => setConfirmar(null)}
      />
    </>
  );
}

/** QSE-02: passa e repassa; cada um escreve, em segredo, o personagem do seguinte. */
function Escrever({ sessionId, state, colors, previous, sala }: FaseComSala) {
  const db = useDatabase();
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState('');
  const pair = writingPair(state);
  if (!pair) return null;
  const doHost = pair.writer.id === sala?.hostId;

  const salvar = () => {
    if (texto.trim()) writeQseCharacter(db, sessionId, texto);
  };
  return (
    <SecretEntry
      open={aberto}
      onOpenChange={setAberto}
      header={<Topo sessionId={sessionId} state={state} previous={previous} />}
      notice={
        sala?.conectados.includes(pair.writer.id) && (
          <Notice
            text={`${pair.writer.name} pode escrever no próprio celular. Se preferir, passe este.`}
          />
        )
      }
      pass={{
        own: doHost,
        name: pair.writer.name,
        color: colors[pair.writer.id],
        note: `Escreva o personagem de ${pair.target.name}. ${pair.target.name}, não olhe!`,
      }}
      footer={
        <PrimaryButton
          label="Salvar personagem"
          icon={ACTION_ICONS.confirmar}
          disabled={!texto.trim()}
          onPress={salvar}
        />
      }>
      <ThemedText type="small" themeColor="textSecondary">
        {pair.writer.name}, escreva em segredo
      </ThemedText>
      <View style={styles.nameRow}>
        <PlayerColorMark color={colors[pair.target.id]} />
        <ThemedText type="subtitle" style={styles.shrink}>
          Personagem de {pair.target.name}
        </ThemedText>
      </View>
      <TextField
        accessibilityLabel={`Personagem de ${pair.target.name}`}
        placeholder="Ex.: Batman"
        value={texto}
        onChangeText={setTexto}
        autoCapitalize="words"
        autoCorrect={false}
        maxLength={MAX_QSE_CHARACTER_LENGTH}
        onSubmitEditing={salvar}
      />
      <ThemedText type="small" themeColor="textSecondary">
        Escolha alguém que o grupo todo conhece.
      </ThemedText>
    </SecretEntry>
  );
}

/** QSE-03: o celular mostra para a mesa o personagem de cada um, que não pode olhar. */
function Distribuir({ sessionId, state, colors, previous, sala }: FaseComSala) {
  const db = useDatabase();
  const [mostrando, setMostrando] = useState(false);
  /** Só passa para o seguinte depois de a mesa ver o personagem. */
  const [mostrou, setMostrou] = useState(false);
  const atual = revealing(state);
  if (!atual) return null;
  const ultimo = state.step === state.players.length - 1;

  if (sala && todosNoProprioAparelho(state, sala.hostId, sala.conectados)) {
    return (
      <>
        <Topo sessionId={sessionId} state={state} previous={previous} />
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="subtitle" accessibilityRole="header">
            Personagens prontos
          </ThemedText>
          <ThemedText>
            Cada um abre &quot;Exibir outros jogadores&quot; no próprio celular e segura o botão
            para ver os personagens. O seu fica escondido aqui.
          </ThemedText>
        </ScrollView>
        <ScreenFooter>
          <PrimaryButton
            label="Começar o jogo"
            icon={ACTION_ICONS.comecar}
            onPress={() => startQsePlay(db, sessionId)}
          />
        </ScreenFooter>
      </>
    );
  }

  return (
    <>
      <Topo sessionId={sessionId} state={state} previous={previous} />
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="small" themeColor="textSecondary">
          Mostre para a mesa ({state.step + 1} de {state.players.length})
        </ThemedText>
        <View style={styles.nameRow}>
          <PlayerColorMark color={colors[atual.player.id]} />
          <ThemedText type="title" style={styles.shrink} accessibilityRole="header">
            {atual.player.name}, não olhe!
          </ThemedText>
        </View>
        <SecretCard
          visible={mostrando}
          onChange={(visivel) => {
            setMostrando(visivel);
            if (visivel) setMostrou(true);
          }}
          prompt="Segure para mostrar à mesa"
          note="O personagem some quando você solta."
          visibleLabel={`Personagem de ${atual.player.name}: ${atual.character}`}>
          <ThemedText type="small" themeColor="textSecondary">
            Personagem de {atual.player.name}
          </ThemedText>
          <ThemedText type="title" style={styles.textCenter}>
            {atual.character}
          </ThemedText>
        </SecretCard>
      </ScrollView>
      <ScreenFooter>
        <SwipeToReveal
          label={ultimo ? 'Deslize para começar o jogo' : 'Deslize para o próximo'}
          actionLabel={ultimo ? 'Começar o jogo' : 'Próximo'}
          hint="Arraste até o fim depois de mostrar o personagem à mesa"
          disabled={!mostrou}
          onReveal={() => nextQseReveal(db, sessionId)}
        />
      </ScreenFooter>
    </>
  );
}

/**
 * QSE-04: a vez, a lista de personagens com o de quem está na vez escondido e os palpites. Com a
 * sala, o de quem está na vez fica numa caixa e os outros jogadores ficam recolhidos (QSE-07).
 */
function Jogo({ sessionId, state, colors, previous, sala }: FaseComSala) {
  const db = useDatabase();
  const theme = useTheme();
  const [mostrando, setMostrando] = useState(false);
  const [abertos, setAbertos] = useState(false);
  const vez = currentQsePlayer(state);
  const proximo = nextQsePlayer(state);
  if (!vez || !proximo) return null;
  const naRoda = playersInPlay(state).filter((player) => !sala || player.id !== vez.id);
  const escondidos = sala ? escondidosNoHost(state, sala.hostId, sala.conectados) : [vez.id];
  const acertaram = qsePlacement(state);
  // QSE-07.6: com a sala, o personagem dos outros só aparece enquanto o host segura o botão.
  const linhas = naRoda.map((player) => {
    if (escondidos.includes(player.id)) {
      return { player, texto: '???', leitura: 'escondido', apagado: true };
    }
    if (sala && !mostrando) {
      return { player, texto: PERSONAGEM_OCULTO, leitura: 'personagem oculto', apagado: true };
    }
    const personagem = state.characters[player.id];
    return { player, texto: personagem, leitura: personagem, apagado: false };
  });

  return (
    <>
      <Topo sessionId={sessionId} state={state} previous={previous} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="small" themeColor="textSecondary">
            Vez de
          </ThemedText>
          <View style={styles.nameRow}>
            <PlayerColorMark color={colors[vez.id]} />
            <ThemedText
              type="title"
              style={styles.shrink}
              accessibilityLiveRegion="polite"
              accessibilityLabel={`Vez de ${vez.name}`}>
              {vez.name}
            </ThemedText>
          </View>
          {proximo.id === sala?.hostId ? (
            <ThemedText themeColor="textSecondary">Você é o próximo</ThemedText>
          ) : (
            <View style={styles.nameRow}>
              <ThemedText themeColor="textSecondary">Próximo:</ThemedText>
              <PlayerColorMark color={colors[proximo.id]} />
              <ThemedText themeColor="textSecondary" style={styles.shrink}>
                {proximo.name}
              </ThemedText>
            </View>
          )}
          {sala && !escondidos.includes(vez.id) && (
            <QseTurnCharacter
              key={vez.id}
              name={vez.name}
              character={state.characters[vez.id] ?? ''}
            />
          )}
          <ThemedText type="small" themeColor="textSecondary">
            Faça uma pergunta de sim ou não. Resposta &quot;não&quot; passa a vez.
          </ThemedText>
        </View>

        {state.turnSeconds !== null && (
          <CountdownTimer key={state.moves} seconds={state.turnSeconds} alert={QSE_ALERT} />
        )}

        {sala ? (
          <QseOthersToggle open={abertos} onChange={setAbertos} />
        ) : (
          <ThemedText type="smallBold">Personagens na roda</ThemedText>
        )}
        {(!sala || abertos) &&
          linhas.map(({ player, texto, leitura, apagado }) => (
            <View
              key={player.id}
              style={[styles.linha, { borderBottomColor: theme.border }]}
              accessibilityLabel={`${player.name}: ${leitura}`}>
              <PlayerColorMark color={colors[player.id]} />
              <ThemedText style={styles.shrink}>{player.name}</ThemedText>
              <ThemedText
                type="smallBold"
                themeColor={apagado ? 'textSecondary' : undefined}
                style={styles.personagem}>
                {texto}
              </ThemedText>
            </View>
          ))}
        {sala && abertos && <QseRevealButton visible={mostrando} onChange={setMostrando} />}

        {acertaram.length > 0 && (
          <>
            <ThemedText type="smallBold">Já acertaram</ThemedText>
            {acertaram.map((r) => (
              <View key={r.player.id} style={[styles.linha, { borderBottomColor: theme.border }]}>
                <ThemedText type="smallBold">{ordinal(r.position)}</ThemedText>
                <PlayerColorMark color={colors[r.player.id]} />
                <ThemedText style={styles.shrink}>{r.player.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={styles.personagem}>
                  {r.character}
                </ThemedText>
              </View>
            ))}
          </>
        )}

        <ThemedText type="smallBold">Palpite de {vez.name}</ThemedText>
        <View style={styles.footerRow}>
          <PrimaryButton
            label="Acertou"
            icon={ACTION_ICONS.confirmar}
            size="medium"
            style={styles.flex}
            onPress={() => guessedQse(db, sessionId)}
          />
          <PrimaryButton
            label="Errou"
            icon={ACTION_ICONS.cancelar}
            variant="secondary"
            size="medium"
            style={styles.flex}
            onPress={() => passQse(db, sessionId)}
          />
        </View>
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          label="Não, passar a vez"
          icon="arrow-right-circle-outline"
          onPress={() => passQse(db, sessionId)}
        />
      </ScreenFooter>
    </>
  );
}

/** QSE-05: colocação final pela ordem de acerto; o último perde. */
function Fim({ sessionId, state, colors, previous }: FaseProps) {
  const db = useDatabase();
  const theme = useTheme();
  const colocacao = qsePlacement(state);
  const perdeu = colocacao.find((r) => r.lost);

  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        {perdeu && (
          <Notice tone="success" text={`${perdeu.player.name} perdeu! Era ${perdeu.character}.`} />
        )}
        <ThemedText type="smallBold">Colocação final</ThemedText>
        {colocacao.map((r) => (
          <View
            key={r.player.id}
            style={[styles.linha, { borderBottomColor: theme.border }]}
            accessibilityLabel={`${ordinal(r.position)} ${r.player.name}, ${r.character}`}>
            <ThemedText type="smallBold">{ordinal(r.position)}</ThemedText>
            <PlayerColorMark color={colors[r.player.id]} />
            <ThemedText style={styles.shrink}>{r.player.name}</ThemedText>
            <ThemedText
              type="small"
              themeColor={r.lost ? 'danger' : 'textSecondary'}
              style={styles.personagem}>
              {r.character}
            </ThemedText>
          </View>
        ))}
      </ScrollView>
      <ScreenFooter>
        <View style={styles.footerRow}>
          <PrimaryButton
            label="Desfazer"
            variant="secondary"
            size="medium"
            icon={ACTION_ICONS.desfazer}
            style={styles.flex}
            disabled={!previous}
            onPress={() => undoQse(db, sessionId)}
          />
          <PrimaryButton
            label="Voltar ao menu"
            variant="secondary"
            size="medium"
            icon={ACTION_ICONS.voltarAoMenu}
            style={styles.flex}
            onPress={() => {
              endQse(db, sessionId);
              voltarAoMenu(sessionId);
            }}
          />
        </View>
        <PrimaryButton
          label="Jogar de novo"
          icon={ACTION_ICONS.repetir}
          onPress={() => endQse(db, sessionId)}
        />
      </ScreenFooter>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  center: {
    alignItems: 'center',
  },
  textCenter: {
    textAlign: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  shrink: {
    flexShrink: 1,
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  personagem: {
    flex: 1,
    textAlign: 'right',
  },
  flex: {
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
