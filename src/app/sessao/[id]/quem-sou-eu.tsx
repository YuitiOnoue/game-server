import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { CountdownTimer } from '@/components/countdown-timer';
import { useDatabase } from '@/components/database-provider';
import { GameHeader } from '@/components/game-header';
import { RemoteWait } from '@/components/impostor/remote-wait';
import { KeepAwake } from '@/components/keep-awake';
import { Notice } from '@/components/notice';
import { PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { QSE_FIELD_HELP, qseFieldLabel, QseWrittenList } from '@/components/qse-writing';
import { QseSetupFields, QseStartButton, useQseSetup } from '@/components/qse-setup';
import {
  PERSONAGEM_OCULTO,
  QseHoldRow,
  QseOthersToggle,
  QseRevealButton,
  QseTurnCharacter,
} from '@/components/qse-reveal-button';
import { useRoomAction } from '@/components/room-action';
import { ScreenFooter } from '@/components/screen-footer';
import { SecretCard, SecretText } from '@/components/secret-card';
import { SecretEntry } from '@/components/secret-entry';
import { SecretScreen } from '@/components/secret-screen';
import { SetupFooter, SetupScreen } from '@/components/setup-screen';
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
  passQseOnline,
  qseGameQuery,
  saveQseTime,
  startQsePlay,
  undoQse,
  writeQseCharacter,
} from '@/db/qse-repository';
import { qseGames } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { gameSummary } from '@/domain/game-guides';
import { ordinal } from '@/domain/placement';
import {
  currentQsePlayer,
  isLastQseRound,
  MAX_QSE_CHARACTER_LENGTH,
  nextQsePlayer,
  pendingWriters,
  playersInPlay,
  qseGuessDetail,
  qsePlacement,
  qseRound,
  qseUndoLabel,
  revealing,
  writingPair,
  writtenCharacters,
  type QsePlacement,
  type QseState,
} from '@/domain/quem-sou-eu';
import {
  escondidosNaEspera,
  escondidosNoHost,
  todosNoProprioAparelho,
} from '@/domain/online/quem-sou-eu';
import { useLatest } from '@/hooks/use-app-lifecycle';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { useQseSala, type QseSala } from '@/hooks/use-qse-online';
import { useTheme } from '@/hooks/use-theme';
import { useTurnClock } from '@/hooks/use-turn-clock';
import { passarQse } from '@/utils/passar-qse';
import { timerQse } from '@/utils/timer-qse';

/** QSE-04.5: o timer da vez só vibra, como o da rodada do Impostor. */
const QSE_ALERT = { vibrate: true, sound: false };

/** Funciona também depois de recarregar a página, quando não há tela anterior. */
const voltarAoMenu = (sessionId: number) =>
  router.dismissTo({ pathname: '/sessao/[id]', params: { id: String(sessionId) } });

type LastOptions = Parameters<typeof useQseSetup>[1];
type Colors = Record<number, string | undefined>;

/** "Quem sou eu?" (docs/requisitos/jogos/quem-sou-eu.md): configurar, escrever, distribuir e jogar. */
export default function QuemSouEuScreen() {
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const colors = usePlayerColors(sessionId);
  /** Opções do jogo que acabou, para o "Jogar de novo" (QSE-05.2). */
  const [last, setLast] = useState<LastOptions>({
    oneDevice: true,
  });
  const game = useDbQuery(() => qseGameQuery(db, sessionId).get() ?? null, [qseGames], sessionId);

  const sala = useQseSala(sessionId, !!game?.state.oneDevice);

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: 'Quem sou eu?' }} />
      {/* A tela fica ligada durante o jogo (RNF-07). */}
      {game && <KeepAwake />}
      {!game ? (
        <Configurar sessionId={sessionId} last={last} />
      ) : game.state.phase === 'escrever' ? (
        <Escrever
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
        <Fim
          sessionId={sessionId}
          state={game.state}
          colors={colors}
          previous={game.previous}
          onRepeat={() => {
            setLast({
              lastSource: game.state.source,
              lastFinish: game.state.finish,
              lastTurnSeconds: game.state.turnSeconds,
              oneDevice: !!game.state.oneDevice,
            });
            endQse(db, sessionId);
          }}
        />
      )}
    </ThemedView>
  );
}

/** QSE-05.2: "Jogar de novo" volta para as mesmas opções, na mesma Partida offline ou online (RF-14.16). */
function Configurar({ sessionId, last }: { sessionId: number; last: LastOptions }) {
  const setup = useQseSetup(sessionId, last);
  return (
    <SetupScreen footer={useRoomAction(sessionId, !last.oneDevice)}>
      <ThemedText>{gameSummary('quem-sou-eu', !!last.oneDevice)}</ThemedText>
      <QseSetupFields setup={setup} />
      <SetupFooter>
        <QseStartButton setup={setup} />
      </SetupFooter>
    </SetupScreen>
  );
}

type FaseProps = { sessionId: number; state: QseState; colors: Colors; previous: QseState | null };
/** `sala`: sala online do jogo (QSE-07), ou `null` no passa e repassa. */
type FaseComSala = FaseProps & { sala: QseSala | null };

/**
 * Desfazer e Encerrar, no cabeçalho, com as confirmações (guia de interface, T4). Com o jogo
 * acabado, só o Desfazer (T5).
 */
function Topo({ sessionId, state, previous }: Pick<FaseProps, 'sessionId' | 'state' | 'previous'>) {
  const db = useDatabase();
  const [confirmar, setConfirmar] = useState<'desfazer' | 'encerrar' | null>(null);
  const desfazer = qseUndoLabel(previous, state);
  const acabou = state.phase === 'fim';
  return (
    <>
      <GameHeader
        undo={{ label: desfazer, disabled: !previous, onPress: () => setConfirmar('desfazer') }}
        onEnd={acabou ? undefined : () => setConfirmar('encerrar')}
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

/**
 * QSE-02: cada um escreve, em segredo, o personagem do seguinte. No passa e repassa, um por vez.
 * Com a sala, quem tem aparelho escreve nele, todos ao mesmo tempo, e este celular só passa por
 * quem não tem (QSE-07.3).
 */
function Escrever({ sessionId, state, colors, previous, sala }: FaseComSala) {
  const [abertoPara, setAbertoPara] = useState<number | null>(null);
  /** O último que salvou neste celular: ainda pode estar com ele na mão na tela de espera. */
  const [ultimoAqui, setUltimoAqui] = useState<number | null>(null);
  /** "Escrever neste celular": o host não espera mais os aparelhos. */
  const [aqui, setAqui] = useState(false);
  const vinculados = sala?.vinculados ?? [];
  const faltam = pendingWriters(state);
  const quem =
    // Quem já está digitando aqui continua, mesmo que entre na sala nesse meio-tempo.
    faltam.find((p) => p.id === abertoPara) ??
    faltam.find((p) => p.id === sala?.hostId) ??
    faltam.find((p) => aqui || !vinculados.includes(p.id));
  // Desfazer apagaria o personagem de quem escreveu por último em outro aparelho.
  const simultanea = state.players.some((p) => p.id !== sala?.hostId && vinculados.includes(p.id));
  const topo = <Topo sessionId={sessionId} state={state} previous={simultanea ? null : previous} />;

  if (!quem) {
    const total = state.players.length;
    return (
      <>
        {topo}
        <RemoteWait
          title="Cada um escreve no próprio celular"
          progress={`${total - faltam.length} de ${total} já escreveram`}
          waitingFor={faltam.map((p) => ({ name: p.name, color: colors[p.id] }))}
          onUseThisPhone={() => setAqui(true)}
          useThisPhoneLabel="Escrever neste celular">
          {sala && (
            <Escolhidos
              state={state}
              colors={colors}
              escondidos={escondidosNaEspera(state, sala.hostId, vinculados, ultimoAqui)}
            />
          )}
        </RemoteWait>
      </>
    );
  }
  return (
    <EscreverAqui
      key={quem.id}
      sessionId={sessionId}
      state={state}
      writerId={quem.id}
      colors={colors}
      topo={topo}
      doHost={quem.id === sala?.hostId}
      temAparelho={vinculados.includes(quem.id)}
      aberto={abertoPara === quem.id}
      onAberto={(aberto) => setAbertoPara(aberto ? quem.id : null)}
      onSalvar={() => setUltimoAqui(quem.id)}
    />
  );
}

/** QSE-02.3: os já escolhidos, sem os de `escondidos`. Nada com a opção desligada. */
function Escolhidos({
  state,
  colors,
  escondidos,
}: Pick<FaseProps, 'state' | 'colors'> & { escondidos: readonly number[] }) {
  const linhas = writtenCharacters(state, escondidos);
  return (
    linhas && (
      <QseWrittenList
        rows={linhas.map(({ player, character }) => ({
          ...player,
          color: colors[player.id],
          character,
        }))}
      />
    )
  );
}

function EscreverAqui({
  sessionId,
  state,
  writerId,
  colors,
  topo,
  doHost,
  temAparelho,
  aberto,
  onAberto,
  onSalvar,
}: Pick<FaseProps, 'sessionId' | 'state' | 'colors'> & {
  writerId: number;
  topo: ReactNode;
  doHost: boolean;
  temAparelho: boolean;
  aberto: boolean;
  onAberto: (aberto: boolean) => void;
  onSalvar: () => void;
}) {
  const db = useDatabase();
  const [texto, setTexto] = useState('');
  const pair = writingPair(state, writerId);
  if (!pair) return null;

  const salvar = () => {
    if (!texto.trim()) return;
    onSalvar();
    writeQseCharacter(db, sessionId, writerId, texto);
  };
  return (
    <SecretEntry
      open={aberto}
      onOpenChange={onAberto}
      header={topo}
      pass={{
        own: doHost,
        fallback: temAparelho,
        name: pair.writer.name,
        color: colors[pair.writer.id],
        note: `Escolha quem ${pair.target.name} vai ser. ${pair.target.name}, não olhe!`,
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
          {qseFieldLabel(pair.target.name)}
        </ThemedText>
      </View>
      <TextField
        accessibilityLabel={qseFieldLabel(pair.target.name)}
        placeholder="Ex.: Batman"
        value={texto}
        onChangeText={setTexto}
        autoCapitalize="words"
        autoCorrect={false}
        maxLength={MAX_QSE_CHARACTER_LENGTH}
        onSubmitEditing={salvar}
      />
      <ThemedText type="small" themeColor="textSecondary">
        {QSE_FIELD_HELP}
      </ThemedText>
      <Escolhidos state={state} colors={colors} escondidos={[pair.writer.id]} />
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
      <SecretScreen
        who={(compact) => (
          <>
            <ThemedText type="small" themeColor="textSecondary">
              Mostre para a mesa ({state.step + 1} de {state.players.length})
            </ThemedText>
            <View style={styles.nameRow}>
              <PlayerColorMark color={colors[atual.player.id]} />
              <ThemedText
                type={compact ? 'subtitle' : 'title'}
                style={[styles.shrink, styles.textCenter]}
                accessibilityRole="header">
                {atual.player.name}, não olhe!
              </ThemedText>
            </View>
          </>
        )}
        footer={
          <SwipeToReveal
            label={ultimo ? 'Deslize para começar o jogo' : 'Deslize para o próximo'}
            actionLabel={ultimo ? 'Começar o jogo' : 'Próximo'}
            hint="Arraste até o fim depois de mostrar o personagem à mesa"
            disabled={!mostrou}
            onReveal={() => nextQseReveal(db, sessionId)}
          />
        }>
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
          <SecretText>{atual.character}</SecretText>
        </SecretCard>
      </SecretScreen>
    </>
  );
}

/**
 * QSE-04: a vez, os outros jogadores recolhidos, com os personagens ocultos, e os palpites. Com a
 * sala, o personagem de quem está na vez fica numa caixa (QSE-07.7).
 */
function Jogo({ sessionId, state, colors, previous, sala }: FaseComSala) {
  const db = useDatabase();
  const theme = useTheme();
  const [mostrando, setMostrando] = useState(false);
  const [abertos, setAbertos] = useState(false);
  /** QSE-04.10: vez aberta por quem passou a anterior nesta tela; só nela o timer já vem correndo. */
  const [vezPassada, setVezPassada] = useState<number | null>(null);
  const tempoDaVez = useTurnClock(state.moves, (moves, ms) =>
    saveQseTime(db, sessionId, moves, ms),
  );
  const vez = currentQsePlayer(state);
  const proximo = nextQsePlayer(state);
  const terminarVez = (salvar: typeof passQse) => {
    setVezPassada(state.moves + 1);
    salvar(db, sessionId, tempoDaVez());
  };
  // QSE-07.11: o convidado da vez a passou no aparelho dele; vale como "Não, passar a vez" aqui.
  const pelaSala = useLatest((sessao: number, jogador: number, jogada: number) => {
    if (sessao !== sessionId || jogada !== state.moves) return;
    terminarVez((banco, id, ms) => passQseOnline(banco, id, jogador, jogada, ms));
  });
  useFocusEffect(
    useCallback(() => passarQse.registrar((...pedido) => pelaSala.current(...pedido)), [pelaSala]),
  );
  if (!vez) return null;
  const naRoda = playersInPlay(state).filter((player) => player.id !== vez.id);
  const escondidos = sala ? escondidosNoHost(state, sala.hostId, sala.conectados) : [];
  const acertaram = qsePlacement(state);
  // QSE-07.6: com a sala, o personagem dos outros só aparece enquanto o host segura o botão.
  const linhas = naRoda.map((player) => {
    if (escondidos.includes(player.id)) {
      return { player, texto: '???', leitura: 'escondido', apagado: true };
    }
    if (!mostrando) {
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
            Rodada {qseRound(state)}
            {isLastQseRound(state) && ' · Última rodada'}
          </ThemedText>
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
          {proximo &&
            (proximo.id === sala?.hostId ? (
              <ThemedText themeColor="textSecondary">Você é o próximo</ThemedText>
            ) : (
              <View style={styles.nameRow}>
                <ThemedText themeColor="textSecondary">Próximo:</ThemedText>
                <PlayerColorMark color={colors[proximo.id]} />
                <ThemedText themeColor="textSecondary" style={styles.shrink}>
                  {proximo.name}
                </ThemedText>
              </View>
            ))}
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
          <CountdownTimer
            key={state.moves}
            seconds={state.turnSeconds}
            alert={QSE_ALERT}
            autoStart={state.moves === vezPassada}
            onChange={(estado) => timerQse.publicar({ sessionId, moves: state.moves, estado })}
          />
        )}

        {naRoda.length > 0 && <QseOthersToggle open={abertos} onChange={setAbertos} />}
        {!sala && abertos && naRoda.length > 0 && (
          <>
            <ThemedText type="small" themeColor="textSecondary">
              Segure o nome de um jogador para ver só o personagem dele. Não segure o seu.
            </ThemedText>
            {naRoda.map((player) => (
              <QseHoldRow
                key={player.id}
                name={player.name}
                color={colors[player.id]}
                character={state.characters[player.id] ?? ''}
              />
            ))}
          </>
        )}
        {sala &&
          abertos &&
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
        {sala && abertos && naRoda.length > 0 && (
          <QseRevealButton visible={mostrando} onChange={setMostrando} />
        )}

        {acertaram.length > 0 && (
          <>
            <ThemedText type="smallBold">Já acertaram</ThemedText>
            {acertaram.map((r) => (
              <View
                key={r.player.id}
                style={[styles.linha, { borderBottomColor: theme.border }]}
                accessibilityLabel={leituraDe(r)}>
                {r.position !== null && (
                  <ThemedText type="smallBold">{ordinal(r.position)}</ThemedText>
                )}
                <PlayerColorMark color={colors[r.player.id]} />
                <NomeColocado row={r} detalhe={detalheDe(r)} />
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
            onPress={() => terminarVez(guessedQse)}
          />
          <PrimaryButton
            label="Errou"
            icon={ACTION_ICONS.cancelar}
            variant="secondary"
            size="medium"
            style={styles.flex}
            onPress={() => terminarVez(passQse)}
          />
        </View>
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          label="Não, passar a vez"
          icon="arrow-right-circle-outline"
          onPress={() => terminarVez(passQse)}
        />
      </ScreenFooter>
    </>
  );
}

/** Nome e, para quem já acertou, a rodada e o tempo (QSE-05.1). */
function NomeColocado({ row, detalhe }: { row: QsePlacement; detalhe: string | null }) {
  return (
    <View style={styles.shrink}>
      <ThemedText>{row.player.name}</ThemedText>
      {detalhe && (
        <ThemedText type="small" themeColor="textSecondary">
          {detalhe}
        </ThemedText>
      )}
    </View>
  );
}

const detalheDe = (row: QsePlacement) =>
  row.position === null ? 'Não acertou' : qseGuessDetail(row.round, row.seconds);

const leituraDe = (row: QsePlacement) =>
  [
    `${row.position === null ? '' : `${ordinal(row.position)} `}${row.player.name}`,
    row.character,
    detalheDe(row),
  ]
    .filter(Boolean)
    .join(', ');

/** QSE-05: colocação final; o último perde, a não ser no jogo que acaba com 3 acertos. */
function Fim({
  sessionId,
  state,
  colors,
  previous,
  onRepeat,
}: FaseProps & { onRepeat: () => void }) {
  const db = useDatabase();
  const theme = useTheme();
  const colocacao = qsePlacement(state);
  const perdeu = colocacao.find((r) => r.lost);

  return (
    <>
      <Topo sessionId={sessionId} state={state} previous={previous} />
      <ScrollView contentContainerStyle={styles.content}>
        {perdeu && (
          <Notice tone="success" text={`${perdeu.player.name} perdeu! Era ${perdeu.character}.`} />
        )}
        <ThemedText type="smallBold">Colocação final</ThemedText>
        {colocacao.map((r) => (
          <View
            key={r.player.id}
            style={[styles.linha, { borderBottomColor: theme.border }]}
            accessibilityLabel={leituraDe(r)}>
            {r.position !== null && <ThemedText type="smallBold">{ordinal(r.position)}</ThemedText>}
            <PlayerColorMark color={colors[r.player.id]} />
            <NomeColocado row={r} detalhe={detalheDe(r)} />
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
        <PrimaryButton
          label="Voltar ao menu"
          variant="secondary"
          size="medium"
          icon={ACTION_ICONS.voltarAoMenu}
          onPress={() => {
            endQse(db, sessionId);
            voltarAoMenu(sessionId);
          }}
        />
        <PrimaryButton label="Jogar de novo" icon={ACTION_ICONS.repetir} onPress={onRepeat} />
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
