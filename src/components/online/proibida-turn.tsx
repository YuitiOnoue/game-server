import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { GroupWordFields, useGroupWordDraft } from '@/components/group-word-entry';
import { Notice } from '@/components/notice';
import { NomeConvidado } from '@/components/online/nome-convidado';
import { PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { SecretCard } from '@/components/secret-card';
import { ThemedText } from '@/components/themed-text';
import { TimerReadout } from '@/components/timer-readout';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import type { GroupWord } from '@/domain/group-words';
import { resultText } from '@/domain/match';
import type {
  FaseProibida,
  JogadaProibida,
  TelaProibida,
  TelaProibidaEscrever,
} from '@/domain/online/palavra-proibida';
import type { WordOutcome } from '@/domain/palavra-proibida';
import { ordinal } from '@/domain/placement';
import { teamName } from '@/domain/teams';
import { formatRemaining, type TimerAlert } from '@/domain/timer';
import { useTicker } from '@/hooks/use-app-lifecycle';
import { usePlayerPalette } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';
import { useTimerAlert } from '@/hooks/use-timer-alert';

/** PRO-03.5: a mesa toda precisa perceber o fim do tempo. */
const TURN_ALERT: TimerAlert = { vibrate: true, sound: true };

/** Toca quando o tempo acaba com a tela aberta, nunca ao reabrir a conferência. */
export function useTurnAlert(describing: boolean, expired: boolean, alert = TURN_ALERT) {
  const fire = useTimerAlert(alert);
  const before = useRef(false);
  useEffect(() => {
    if (before.current && expired) fire();
    before.current = describing;
  }, [describing, expired, fire]);
}

export const OUTCOME_LABELS: Record<WordOutcome, string> = {
  hit: 'Acertou',
  skipped: 'Pulou',
  foul: 'Proibida',
};

/** "Acertou" ou, sem times, "Bia acertou" (PRO-07.4). */
const outcomeText = (outcome: WordOutcome, by?: string) =>
  by === undefined ? OUTCOME_LABELS[outcome] : `${by} acertou`;

export const pointsText = (points: number) =>
  `${points} ${Math.abs(points) === 1 ? 'ponto' : 'pontos'}`;

export const hitsText = (hits: number) => `${hits} ${hits === 1 ? 'acerto' : 'acertos'}`;

/** PRO-03.1: a palavra e as proibidas em letra grande. */
export function ForbiddenWordCard({ word }: { word: GroupWord }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, styles.palavra, { backgroundColor: theme.backgroundElement }]}>
      <WordAndForbidden word={word} />
    </View>
  );
}

function WordAndForbidden({ word }: { word: GroupWord }) {
  return (
    <>
      <ThemedText type="title" style={styles.center} accessibilityRole="header">
        {word.text}
      </ThemedText>
      {word.forbidden.length > 0 && (
        <ThemedText type="smallBold" themeColor="danger">
          Não pode falar:
        </ThemedText>
      )}
      {word.forbidden.map((forbidden) => (
        <ThemedText key={forbidden} style={[styles.center, styles.proibida]}>
          {forbidden}
        </ThemedText>
      ))}
    </>
  );
}

/**
 * PRO-06.2: os outros times só veem a palavra enquanto seguram, para quem adivinha não ler no
 * celular do lado. Na Mímica, também quem gesticula (MIM-02.1). Segurando, a próxima palavra aparece no lugar da anterior.
 */
export function HeldWordCard({ word }: { word: GroupWord }) {
  const [visible, setVisible] = useState(false);
  return (
    <SecretCard
      visible={visible}
      onChange={setVisible}
      prompt="Segure para ver a palavra"
      note="Quem está adivinhando não pode olhar."
      slot="palavra-da-vez"
      visibleLabel={[
        `Palavra: ${word.text}`,
        ...(word.forbidden.length > 0 ? [`Não pode falar: ${word.forbidden.join(', ')}`] : []),
      ].join('. ')}>
      <View style={styles.segurando}>
        <WordAndForbidden word={word} />
      </View>
    </SecretCard>
  );
}

/** "Rodada 2 de 3" ou, na Mímica por pontos, "Rodada 2 · até 10 pontos" (MIM-01.5). */
export const roundText = (round: number, rounds: number, target: number | null | undefined) =>
  target == null ? `Rodada ${round} de ${rounds}` : `Rodada ${round} · até ${pointsText(target)}`;

/** Por que a vez acabou (PRO-04.1, MIM-01.4). */
export const turnOverText = (byHit: boolean | undefined, noWords: boolean) =>
  byHit ? 'Acertou!' : noWords ? 'Acabaram as palavras!' : 'Tempo esgotado!';

/** Vencedor na tela: "Time N" ou, sem times, o nome do jogador. */
const winnerName = (winner: number | string) =>
  typeof winner === 'number' ? teamName(winner) : winner;

/** PRO-07.3: um toque no nome dá o ponto. O tempo continua correndo. */
export function WhoGuessed({
  people,
  onPick,
  onBack,
}: {
  people: readonly { id: number; name: string; color?: string }[];
  onPick: (id: number) => void;
  onBack: () => void;
}) {
  return (
    <>
      <ThemedText type="subtitle" style={styles.center} accessibilityRole="header">
        Quem acertou?
      </ThemedText>
      {people.map(({ id, name, color }) => (
        <PrimaryButton
          key={id}
          label={name}
          markerColor={color}
          variant="secondary"
          onPress={() => onPick(id)}
        />
      ))}
      <PrimaryButton
        label="Voltar à palavra"
        icon={ACTION_ICONS.cancelar}
        variant="secondary"
        size="medium"
        onPress={onBack}
      />
    </>
  );
}

/** Pontos dos times ou, sem times, dos jogadores; com `position`, é a colocação final (RF-05.9). */
export function ForbiddenScore({
  title,
  rows,
}: {
  title: string;
  rows: readonly { name: string; color?: string; points: number; position?: number }[];
}) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {rows.map(({ name: who, color, points, position }, i) => {
        const name = `${position === undefined ? '' : `${ordinal(position)} `}${who}`;
        return (
          <View
            key={i}
            accessible
            accessibilityLabel={`${name}: ${pointsText(points)}`}
            style={styles.linha}>
            <PlayerColorMark color={color} />
            <ThemedText style={styles.flex}>{name}</ThemedText>
            <ThemedText type="subtitle">{points}</ThemedText>
          </View>
        );
      })}
    </View>
  );
}

/**
 * PRO-06: a tela de um jogador na sala online, igual no aparelho dele e no do host. `acabaEm` só
 * vem no host: o fim do tempo no relógio dele, no lugar do que falta.
 */
export function ProibidaTurn({
  tela,
  jogar,
  acabaEm,
}: {
  tela: TelaProibida;
  jogar: (jogada: JogadaProibida) => void;
  acabaEm?: number | null;
}) {
  const { fase, placar } = tela;
  const colorAt = usePlayerPalette();
  // No aparelho de quem descreve, junto com o do host. No do host, é a tela da partida que toca.
  useTurnAlert(
    fase.tipo === 'vez' && tela.papel === 'descreve',
    fase.tipo === 'conferir' && !fase.semPalavras,
    tela.alerta,
  );
  return (
    <View style={styles.container}>
      {tela.time !== null && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          <NomeConvidado nome={tela.nome} slot={tela.cor} />, você é do {teamName(tela.time)}
        </ThemedText>
      )}
      <Fase tela={tela} jogar={jogar} acabaEm={acabaEm} />
      <ForbiddenScore
        title={
          fase.tipo !== 'fim'
            ? `Placar · ${roundText(tela.rodada, tela.rodadas, tela.mimica?.alvo)}`
            : fase.interrompida
              ? 'Placar ao encerrar'
              : 'Colocação final'
        }
        rows={placar.map((linha) => ({
          ...('time' in linha
            ? { name: teamName(linha.time), color: colorAt(linha.time) }
            : {
                name: linha.jogador,
                color: linha.cor === undefined ? undefined : colorAt(linha.cor),
              }),
          points: linha.pontos,
          position: linha.posicao,
        }))}
      />
    </View>
  );
}

function Fase({ tela, jogar, acabaEm }: Parameters<typeof ProibidaTurn>[0]) {
  const { fase } = tela;
  switch (fase.tipo) {
    case 'preparar':
      return <Preparar tela={tela} jogar={jogar} />;
    case 'faltam-palavras':
      return (
        <Notice
          text={`Acabaram as palavras${
            tela.semTimes
              ? ` para ${tela.quem}`
              : tela.timeDaVez === null
                ? ''
                : ` para o ${teamName(tela.timeDaVez)}`
          }. O host vai pedir palavras novas.`}
        />
      );
    case 'vez':
      return <Vez tela={tela} fase={fase} jogar={jogar} acabaEm={acabaEm} />;
    case 'conferir':
      return <Conferir tela={tela} fase={fase} />;
    case 'fim':
      return (
        <Notice tone="success" text={resultText(fase.vencedores.map(winnerName), fase.empate)} />
      );
  }
}

function Preparar({ tela, jogar }: { tela: TelaProibida; jogar: (j: JogadaProibida) => void }) {
  if (tela.papel !== 'descreve') {
    return (
      <>
        <ThemedText type="subtitle" style={styles.center} accessibilityRole="header">
          Vez de <NomeConvidado nome={tela.quem} slot={tela.corDeQuem} />
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          {tela.papel === 'fiscal' && tela.mimica
            ? 'Você vai poder ver a palavra. Não conte para quem adivinha.'
            : tela.papel === 'fiscal'
              ? !tela.outrosVeem
                ? 'Nesta partida, só quem descreve vê a palavra.'
                : 'Você vai ver a palavra. Se falarem uma proibida, avise tocando no botão.'
              : 'Prepare-se para adivinhar. O tempo ainda não começou.'}
        </ThemedText>
      </>
    );
  }
  return (
    <>
      <ThemedText type="title" style={styles.center} accessibilityRole="header">
        {tela.mimica ? 'Sua vez, ' : 'Sua vez de descrever, '}
        <NomeConvidado nome={tela.nome} slot={tela.cor} />!
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.center}>
        {tela.mimica
          ? 'Faça a mímica sem falar. A palavra só aparece enquanto você segura, e o tempo começa ao tocar em Começar.'
          : tela.semTimes
            ? 'Ninguém mais pode ver esta tela. O tempo começa quando a palavra aparecer.'
            : 'Seu time não pode ver esta tela. O tempo começa quando a palavra aparecer.'}
      </ThemedText>
      <PrimaryButton
        label="Começar"
        icon={ACTION_ICONS.comecar}
        onPress={() => jogar({ tipo: 'comecar' })}
      />
    </>
  );
}

/** PRO-06.1 a PRO-06.3: cada papel vê só o que é seu. */
function Vez({
  tela,
  fase,
  jogar,
  acabaEm,
}: {
  tela: TelaProibida;
  fase: Extract<FaseProibida, { tipo: 'vez' }>;
  jogar: (jogada: JogadaProibida) => void;
  acabaEm?: number | null;
}) {
  const { papel } = tela;
  const { correndo, palavra, indice, restanteMs } = fase;
  const colorAt = usePlayerPalette();
  const marcar = (resultado: WordOutcome, quem?: number) =>
    jogar({ tipo: 'palavra', indice, resultado, ...(quem !== undefined && { quem }) });
  const marcaProibida =
    correndo &&
    !tela.mimica &&
    !tela.semTimes &&
    papel === (tela.outrosVeem ? 'fiscal' : 'descreve');
  /** PRO-06.2: palavra que a pessoa está confirmando; se ela muda, a pergunta some. */
  const [confirmando, setConfirmando] = useState<number | null>(null);
  if (confirmando !== null && (!marcaProibida || confirmando !== indice)) setConfirmando(null);
  /** PRO-07.3: palavra acertada, à espera de quem acertou. Some se a palavra muda ou a vez para. */
  const [escolhendo, setEscolhendo] = useState<number | null>(null);
  if (escolhendo !== null && (!correndo || escolhendo !== indice)) setEscolhendo(null);
  return (
    <>
      <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
        {papel === 'descreve' ? 'Sua vez, ' : 'Vez de '}
        {papel === 'descreve' ? (
          <NomeConvidado nome={tela.nome} slot={tela.cor} />
        ) : (
          <NomeConvidado nome={tela.quem} slot={tela.corDeQuem} />
        )}{' '}
        · {hitsText(fase.acertos)}
      </ThemedText>
      {correndo ? (
        <Contagem
          key={acabaEm ?? restanteMs}
          restanteMs={restanteMs}
          acabaEm={acabaEm ?? undefined}
        />
      ) : (
        <TimerReadout text={formatRemaining(restanteMs)} label="Tempo restante" />
      )}
      {escolhendo !== null && tela.semTimes ? (
        <WhoGuessed
          people={tela.semTimes.adivinhas.map(({ id, nome, cor }) => ({
            id,
            name: nome,
            color: cor === undefined ? undefined : colorAt(cor),
          }))}
          onPick={(id) => {
            setEscolhendo(null);
            marcar('hit', id);
          }}
          onBack={() => setEscolhendo(null)}
        />
      ) : palavra && (papel === 'fiscal' || tela.mimica) ? (
        <HeldWordCard word={palavra} />
      ) : palavra ? (
        <ForbiddenWordCard word={palavra} />
      ) : correndo ? (
        <ThemedText type="subtitle" style={styles.center}>
          {(tela.time === null && !tela.semTimes) || papel === 'fiscal'
            ? 'O grupo está jogando'
            : tela.mimica
              ? 'Adivinhe a mímica!'
              : 'Adivinhe a palavra!'}
        </ThemedText>
      ) : (
        <Notice text="Pausa. A palavra volta quando a vez continuar." />
      )}
      {correndo && papel === 'adivinha' && tela.semTimes?.doGrupo && (
        <Notice text="Se a palavra é sua, não responda." />
      )}
      {marcaProibida && papel === 'fiscal' && (
        <PrimaryButton
          label="Disse uma proibida"
          icon="message-off-outline"
          variant="danger"
          onPress={() => setConfirmando(indice)}
        />
      )}
      <ConfirmDialog
        visible={confirmando !== null}
        title="Falou palavra proibida?"
        message="O tempo continua correndo, e o jogo passa para a próxima palavra."
        confirmLabel="Confirmar"
        tone="danger"
        onConfirm={() => {
          setConfirmando(null);
          marcar('foul');
        }}
        onCancel={() => setConfirmando(null)}
      />
      {papel === 'descreve' &&
        escolhendo === null &&
        (correndo ? (
          <>
            <PrimaryButton
              label="Acertou"
              icon={ACTION_ICONS.confirmar}
              onPress={() => (tela.semTimes ? setEscolhendo(indice) : marcar('hit'))}
            />
            <View style={styles.row}>
              <PrimaryButton
                label="Pular"
                icon="skip-next"
                variant="secondary"
                size="medium"
                style={styles.flex}
                onPress={() => marcar('skipped')}
              />
              <PrimaryButton
                label="Pausar"
                icon="pause"
                variant="secondary"
                size="medium"
                style={styles.flex}
                onPress={() => jogar({ tipo: 'pausar' })}
              />
            </View>
            {marcaProibida && (
              <PrimaryButton
                label="Disse uma proibida"
                icon="message-off-outline"
                variant="danger"
                size="medium"
                onPress={() => setConfirmando(indice)}
              />
            )}
          </>
        ) : (
          <PrimaryButton
            label="Continuar"
            icon={ACTION_ICONS.comecar}
            onPress={() => jogar({ tipo: 'continuar' })}
          />
        ))}
    </>
  );
}

function Contagem({ restanteMs, acabaEm }: { restanteMs: number; acabaEm?: number }) {
  const [fim] = useState(() => acabaEm ?? Date.now() + restanteMs);
  const [falta, setFalta] = useState(() => Math.max(0, fim - Date.now()));
  useTicker(true, () => setFalta(Math.max(0, fim - Date.now())));
  return (
    <TimerReadout text={formatRemaining(falta)} label="Tempo restante" expired={falta === 0} />
  );
}

/** PRO-06.4: a conferência é do host; os aparelhos acompanham. */
function Conferir({
  tela: { timeDaVez, semTimes, quem },
  fase,
}: {
  tela: TelaProibida;
  fase: Extract<FaseProibida, { tipo: 'conferir' }>;
}) {
  const theme = useTheme();
  return (
    <>
      <ThemedText type="subtitle" style={styles.center} accessibilityRole="header">
        {turnOverText(fase.acertou, fase.semPalavras)}
      </ThemedText>
      <Notice
        tone="success"
        text={`${semTimes ? `${quem}: ` : timeDaVez === null ? '' : `${teamName(timeDaVez)}: `}${pointsText(
          fase.pontos,
        )} nesta vez`}
      />
      <ThemedText type="small" themeColor="textSecondary">
        Confiram as palavras. O host corrige o que for preciso e passa a vez.
      </ThemedText>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        {fase.palavras.map(({ texto, resultado, quem: acertou }, i) => (
          <View
            key={i}
            accessible
            accessibilityLabel={`${texto}: ${outcomeText(resultado, acertou)}`}
            style={styles.linha}>
            <ThemedText style={styles.flex}>{texto}</ThemedText>
            <ThemedText
              type="smallBold"
              themeColor={
                resultado === 'hit' ? undefined : resultado === 'foul' ? 'danger' : 'textSecondary'
              }>
              {outcomeText(resultado, acertou)}
            </ThemedText>
          </View>
        ))}
      </View>
    </>
  );
}

/** PRO-06.7: as palavras do grupo escritas no próprio aparelho. */
export function ProibidaEscrever({
  tela,
  enviar,
}: {
  tela: TelaProibidaEscrever;
  enviar: (palavras: GroupWord[]) => void;
}) {
  const draft = useGroupWordDraft({ count: tela.quantas, withForbidden: !tela.mimica });
  const guardar = () => {
    const palavras = draft.check();
    if (palavras) enviar(palavras);
  };
  return (
    <>
      {tela.enviadas ? (
        <ThemedText type="subtitle" style={styles.center} accessibilityLiveRegion="polite">
          Palavras enviadas. Aguarde o grupo.
        </ThemedText>
      ) : (
        <>
          <ThemedText type="subtitle">Escreva em segredo</ThemedText>
          <GroupWordFields draft={draft} />
          {tela.erro && !draft.error && (
            <ThemedText themeColor="danger" accessibilityRole="alert">
              {tela.erro}
            </ThemedText>
          )}
          <PrimaryButton
            label={tela.quantas === 1 ? 'Enviar palavra' : 'Enviar palavras'}
            icon={ACTION_ICONS.confirmar}
            disabled={!draft.ready}
            onPress={guardar}
          />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'stretch',
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  palavra: {
    alignItems: 'center',
    paddingVertical: Spacing.four,
  },
  segurando: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  proibida: {
    fontSize: 22,
    lineHeight: 30,
  },
  center: {
    textAlign: 'center',
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
