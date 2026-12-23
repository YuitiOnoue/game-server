import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { CountdownTimer } from '@/components/countdown-timer';
import { useDatabase } from '@/components/database-provider';
import { GameHeader } from '@/components/game-header';
import { KeepAwake } from '@/components/keep-awake';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { Notice } from '@/components/notice';
import { PassPhone } from '@/components/pass-phone';
import { PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { UndoDialog } from '@/components/undo-dialog';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { dictionaryWordsQuery } from '@/db/dictionary-repository';
import {
  endQse,
  guessedQse,
  nextQseReveal,
  passQse,
  qseGameQuery,
  startQsePlay,
  startQse,
  undoQse,
  writeQseCharacter,
} from '@/db/qse-repository';
import { dictionaryWords, players as playersTable, qseGames } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { categoriesOf, categoryLabel, wordKey } from '@/domain/dictionary';
import { ordinal } from '@/domain/placement';
import {
  canOfferQse,
  currentQsePlayer,
  MAX_QSE_CHARACTER_LENGTH,
  MIN_QSE_PLAYERS,
  playersInPlay,
  QSE_DEFAULT_CATEGORY,
  QSE_TURN_OPTIONS,
  qsePlacement,
  qseUndoLabel,
  revealing,
  writingPair,
  type QseSource,
  type QseState,
  type QseTurnSeconds,
} from '@/domain/quem-sou-eu';
import { escondidosNoHost, todosNoProprioAparelho } from '@/domain/online/quem-sou-eu';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { useQseSala, type QseSala } from '@/hooks/use-qse-online';
import { useTheme } from '@/hooks/use-theme';

/** QSE-04.5: o timer da vez só vibra, como o da rodada do Impostor. */
const QSE_ALERT = { vibrate: true, sound: false };

const TURN_LABELS: Record<string, string> = {
  null: 'Sem timer',
  30: '30 s',
  60: '1 min',
  120: '2 min',
};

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

/** QSE-01: de onde vêm os personagens e o timer da vez. */
function Configurar({ sessionId }: { sessionId: number }) {
  const db = useDatabase();
  const theme = useTheme();
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const categories = useDbQuery(
    () => categoriesOf(dictionaryWordsQuery(db).all()),
    [dictionaryWords],
  );
  const [source, setSource] = useState<QseSource>('dicionario');
  const [chosen, setChosen] = useState<string>();
  const [turnSeconds, setTurnSeconds] = useState<QseTurnSeconds>(null);
  const [erro, setErro] = useState<string>();

  const category =
    chosen !== undefined && categories.some((c) => c.category === chosen)
      ? chosen
      : // QSE-01.3: a categoria pode ter outra grafia ("personagens"), que a migração preserva.
        (
          categories.find((c) => wordKey(c.category) === wordKey(QSE_DEFAULT_CATEGORY)) ??
          categories[0]
        )?.category;
  const enough = canOfferQse(players.length);

  const comecar = () => {
    const result = startQse(db, sessionId, {
      players: players.map((p) => ({ id: p.id, name: p.name })),
      source,
      category: category ?? '',
      turnSeconds,
    });
    setErro(
      result === 'poucosPersonagens'
        ? `A categoria precisa de pelo menos ${players.length} palavras diferentes, uma por jogador.`
        : undefined,
    );
  };

  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText>
          Cada jogador recebe um personagem que todos veem, menos ele. Na sua vez, ele faz perguntas
          de sim ou não para descobrir quem é. Quem acerta sai da roda; o último perde.
        </ThemedText>
        {!enough && (
          <Notice text={`O Quem sou eu? precisa de pelo menos ${MIN_QSE_PLAYERS} jogadores.`} />
        )}

        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <SegmentedControl<QseSource>
            label="Personagens"
            accessibilityLabel="Personagens"
            options={[
              {
                value: 'dicionario',
                label: 'Do dicionário',
                description:
                  'Cada jogador recebe um personagem diferente. Quando os inéditos acabam, a categoria recomeça.',
              },
              {
                value: 'jogadores',
                label: 'Os jogadores escrevem',
                description: 'Cada um escreve, em segredo, o personagem do seguinte na roda.',
              },
            ]}
            value={source}
            onChange={setSource}
          />
          {source === 'dicionario' &&
            (categories.length === 0 ? (
              <Notice text="O dicionário está vazio. Adicione palavras ou restaure a lista inicial no Dicionário." />
            ) : (
              <SegmentedControl<string>
                label="Categoria"
                accessibilityLabel="Categoria"
                wrap
                options={categories.map((c) => ({
                  value: c.category,
                  label: categoryLabel(c.category),
                }))}
                value={category}
                onChange={(value) => {
                  setChosen(value);
                  setErro(undefined);
                }}
              />
            ))}
        </View>

        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <SegmentedControl<string>
            label="Timer por vez"
            accessibilityLabel="Timer por vez"
            options={QSE_TURN_OPTIONS.map((s) => ({
              value: String(s),
              label: TURN_LABELS[String(s)],
            }))}
            value={String(turnSeconds)}
            onChange={(value) =>
              setTurnSeconds(value === 'null' ? null : (Number(value) as QseTurnSeconds))
            }
          />
        </View>

        {erro && (
          <ThemedText accessibilityRole="alert" themeColor="danger">
            {erro}
          </ThemedText>
        )}
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          label="Começar Quem sou eu?"
          icon={ACTION_ICONS.comecar}
          disabled={!enough || (source === 'dicionario' && category === undefined)}
          onPress={comecar}
        />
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
  const bottomInset = useBottomInsetPadding();
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState('');
  const pair = writingPair(state);
  if (!pair) return null;
  const doHost = pair.writer.id === sala?.hostId;

  if (!aberto) {
    return (
      <>
        <Topo sessionId={sessionId} state={state} previous={previous} />
        <ScrollView contentContainerStyle={[styles.content, bottomInset]}>
          {sala?.conectados.includes(pair.writer.id) && (
            <Notice
              text={`${pair.writer.name} pode escrever no próprio celular. Se preferir, passe este.`}
            />
          )}
          <PassPhone
            own={doHost}
            name={pair.writer.name}
            color={colors[pair.writer.id]}
            note={`Escreva o personagem de ${pair.target.name}. ${pair.target.name}, não olhe!`}
            onReveal={() => setAberto(true)}
          />
        </ScrollView>
      </>
    );
  }

  const salvar = () => {
    if (texto.trim()) writeQseCharacter(db, sessionId, texto);
  };
  return (
    <KeyboardAvoidingScreen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          label="Salvar personagem"
          icon={ACTION_ICONS.confirmar}
          disabled={!texto.trim()}
          onPress={salvar}
        />
      </ScreenFooter>
    </KeyboardAvoidingScreen>
  );
}

/** QSE-03: o celular mostra para a mesa o personagem de cada um, que não pode olhar. */
function Distribuir({ sessionId, state, colors, previous, sala }: FaseComSala) {
  const db = useDatabase();
  const theme = useTheme();
  const [mostrando, setMostrando] = useState(false);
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
            Cada um vê os personagens dos outros no próprio celular. O seu fica escondido aqui.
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
        {mostrando ? (
          <View style={[styles.card, styles.center, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="small" themeColor="textSecondary">
              Personagem de {atual.player.name}
            </ThemedText>
            <ThemedText type="title" style={styles.textCenter}>
              {atual.character}
            </ThemedText>
          </View>
        ) : (
          <PrimaryButton
            label="Mostrar personagem"
            icon="eye-outline"
            variant="secondary"
            onPress={() => setMostrando(true)}
          />
        )}
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          label={ultimo ? 'Começar o jogo' : 'Próximo'}
          icon={ultimo ? ACTION_ICONS.comecar : 'skip-next'}
          disabled={!mostrando}
          onPress={() => nextQseReveal(db, sessionId)}
        />
      </ScreenFooter>
    </>
  );
}

/** QSE-04: a vez, a lista de personagens com o de quem está na vez escondido e os palpites. */
function Jogo({ sessionId, state, colors, previous, sala }: FaseComSala) {
  const db = useDatabase();
  const theme = useTheme();
  const vez = currentQsePlayer(state);
  if (!vez) return null;
  const naRoda = playersInPlay(state);
  const escondidos = sala ? escondidosNoHost(state, sala.hostId, sala.conectados) : [vez.id];
  const acertaram = qsePlacement(state);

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
          <ThemedText type="small" themeColor="textSecondary">
            Faça uma pergunta de sim ou não. Resposta &quot;não&quot; passa a vez.
          </ThemedText>
        </View>

        {state.turnSeconds !== null && (
          <CountdownTimer key={state.moves} seconds={state.turnSeconds} alert={QSE_ALERT} />
        )}

        <ThemedText type="smallBold">Personagens na roda</ThemedText>
        {naRoda.map((p) => (
          <View
            key={p.id}
            style={[styles.linha, { borderBottomColor: theme.border }]}
            accessibilityLabel={
              escondidos.includes(p.id)
                ? `${p.name}: escondido`
                : `${p.name}: ${state.characters[p.id]}`
            }>
            <PlayerColorMark color={colors[p.id]} />
            <ThemedText style={styles.shrink}>{p.name}</ThemedText>
            <ThemedText
              type="smallBold"
              themeColor={escondidos.includes(p.id) ? 'textSecondary' : undefined}
              style={styles.personagem}>
              {escondidos.includes(p.id) ? '???' : state.characters[p.id]}
            </ThemedText>
          </View>
        ))}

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
