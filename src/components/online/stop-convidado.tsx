import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Notice } from '@/components/notice';
import { NomeConvidado } from '@/components/online/nome-convidado';
import { PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { TimerReadout } from '@/components/timer-readout';
import { Spacing } from '@/constants/theme';
import { joinNames } from '@/domain/match';
import type { FaseStop, JogadaStop, RespostaStop, TelaStop } from '@/domain/online/stop';
import { ordinal } from '@/domain/placement';
import { MAX_STOP_ANSWER_LENGTH } from '@/domain/stop';
import { formatRemaining } from '@/domain/timer';
import { useTicker } from '@/hooks/use-app-lifecycle';
import { usePlayerPalette } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

import { useTurnAlert } from './proibida-turn';

const pontosTexto = (pontos: number) => `${pontos} ${pontos === 1 ? 'ponto' : 'pontos'}`;

export function resultadoStop(vencedores: readonly string[], empate: boolean): string {
  if (vencedores.length === 0) return 'Sem vencedor';
  return empate ? `Empate: ${joinNames(vencedores)}` : `${vencedores[0]} venceu!`;
}

/** STP-05.4: quem parou a rodada, ou o fim do tempo. */
export const quemParou = (nome: string | null) =>
  nome === null ? 'O tempo acabou!' : `${nome} tocou em "Stop!"`;

/** STP-05: a tela do convidado em cada fase. A chave deste componente é a rodada (`momento`). */
export function StopConvidado({
  tela,
  enviar,
}: {
  tela: TelaStop;
  enviar: (jogada: JogadaStop, respostas: string[]) => void;
}) {
  const { fase, letra } = tela;
  const [respostas, setRespostas] = useState(() =>
    'respostas' in fase ? fase.respostas : tela.categorias.map(() => ''),
  );
  useTurnAlert(fase.tipo === 'escrever', fase.tipo === 'entregar' || fase.tipo === 'conferir');

  // STP-05.4: a escrita acabou; este aparelho manda o que tem, sem a pessoa tocar em nada.
  const entregar = fase.tipo === 'entregar';
  useEffect(() => {
    if (entregar) enviar('entregar', respostas);
    // Uma vez por rodada: a sala guarda e repete a jogada até o host receber (RF-14.9).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entregar]);

  const rodada = `Rodada ${tela.rodada}${tela.rodadas === null ? '' : ` de ${tela.rodadas}`}`;
  return (
    <View style={styles.container}>
      <NomeConvidado nome={tela.nome} slot={tela.cor} />
      {fase.tipo === 'escrever' && letra !== null && (
        <>
          <StopCampos
            letra={letra}
            legenda={rodada}
            categorias={tela.categorias}
            respostas={respostas}
            mudar={setRespostas}
            guardar={() => enviar('rascunho', respostas)}
            restanteMs={fase.restanteMs}
          />
          <PrimaryButton
            label="Stop!"
            icon="hand-back-left-outline"
            disabled={!respostas.every((resposta) => resposta.trim())}
            onPress={() => enviar('parar', respostas)}
          />
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            O botão libera quando você preenche todas as categorias.
          </ThemedText>
        </>
      )}
      {fase.tipo === 'entregar' && (
        <ThemedText type="subtitle" style={styles.center} accessibilityLiveRegion="polite">
          Stop! Enviando suas respostas…
        </ThemedText>
      )}
      {fase.tipo === 'conferir' && letra !== null && (
        <Conferencia fase={fase} categoria={tela.categorias[fase.categoria]} letra={letra} />
      )}
      {fase.tipo === 'esperar' && (
        <>
          <ThemedText type="subtitle" style={styles.center} accessibilityLiveRegion="polite">
            {fase.pergunta ? 'Mais uma rodada?' : rodada}
          </ThemedText>
          <ThemedText style={styles.center}>
            {fase.pergunta
              ? 'Combine com o grupo. O host continua ou encerra a partida.'
              : 'O host vai sortear a letra. Você escreve aqui, neste celular.'}
          </ThemedText>
        </>
      )}
      {fase.tipo === 'fim' && (
        <Notice tone="success" text={resultadoStop(fase.vencedores, fase.empate)} />
      )}
      {(fase.tipo === 'esperar' || fase.tipo === 'fim') && <PlacarConvidado tela={tela} />}
    </View>
  );
}

/** STP-05.2: a letra, o tempo e um campo por categoria. Igual no aparelho do convidado e no do host. */
export function StopCampos({
  letra,
  legenda,
  categorias,
  respostas,
  mudar,
  guardar,
  restanteMs,
}: {
  letra: string;
  legenda: string;
  categorias: readonly string[];
  respostas: readonly string[];
  mudar: (respostas: string[]) => void;
  /** Chamado ao sair de um campo, para as respostas não se perderem. */
  guardar: () => void;
  /** `null` = sem timer. */
  restanteMs: number | null;
}) {
  const theme = useTheme();
  const [acabou, setAcabou] = useState(false);
  return (
    <>
      <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
        {legenda} · Letra
      </ThemedText>
      <View style={styles.topo}>
        <ThemedText
          accessibilityRole="header"
          accessibilityLabel={`Letra ${letra}`}
          accessibilityLiveRegion="polite"
          style={[styles.letra, { color: theme.accent }]}>
          {letra}
        </ThemedText>
        {restanteMs !== null && (
          <Relogio key={restanteMs} restanteMs={restanteMs} aoMudar={setAcabou} />
        )}
      </View>
      {categorias.map((categoria, i) => (
        <View key={categoria} style={styles.campo}>
          <ThemedText type="smallBold">{categoria}</ThemedText>
          <TextField
            accessibilityLabel={categoria}
            placeholder={`Com ${letra}`}
            value={respostas[i]}
            onChangeText={(texto) => mudar(respostas.map((antes, j) => (j === i ? texto : antes)))}
            onBlur={guardar}
            maxLength={MAX_STOP_ANSWER_LENGTH}
            autoCorrect={false}
            editable={!acabou}
          />
        </View>
      ))}
    </>
  );
}

function Relogio({
  restanteMs,
  aoMudar,
}: {
  restanteMs: number;
  aoMudar: (acabou: boolean) => void;
}) {
  const [fim] = useState(() => Date.now() + restanteMs);
  const [falta, setFalta] = useState(restanteMs);
  const acabou = falta === 0;
  useTicker(!acabou, () => setFalta(Math.max(0, fim - Date.now())));
  useEffect(() => aoMudar(acabou), [acabou, aoMudar]);
  return <TimerReadout text={formatRemaining(falta)} label="Tempo restante" expired={acabou} />;
}

/** STP-05.6: as respostas de todos na categoria que o host está conferindo. */
function Conferencia({
  fase,
  categoria,
  letra,
}: {
  fase: Extract<FaseStop, { tipo: 'conferir' }>;
  categoria: string;
  letra: string;
}) {
  const theme = useTheme();
  const corDe = usePlayerPalette();
  return (
    <>
      <Notice text={quemParou(fase.parou?.nome ?? null)} />
      <ThemedText type="subtitle" style={styles.center} accessibilityRole="header">
        {categoria} com {letra}
      </ThemedText>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        {fase.linhas.map(({ nome, cor, resposta, pontos }, i) => (
          <View
            key={i}
            accessible
            accessibilityLabel={`${nome}: ${respostaTexto(resposta)}, ${pontosTexto(pontos)}`}
            style={styles.linha}>
            <PlayerColorMark color={cor === undefined ? undefined : corDe(cor)} />
            <View style={styles.flex}>
              <ThemedText type="small" themeColor="textSecondary">
                {nome}
              </ThemedText>
              <ThemedText>{respostaTexto(resposta)}</ThemedText>
            </View>
            <ThemedText type="subtitle">{pontos}</ThemedText>
          </View>
        ))}
      </View>
      <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
        O host confere e corrige os pontos com o grupo.
      </ThemedText>
    </>
  );
}

export function respostaTexto(resposta: RespostaStop): string {
  if (resposta.tipo === 'escrita') return resposta.texto || 'Sem resposta';
  return resposta.tipo === 'papel' ? 'No papel' : 'Aguardando as respostas';
}

function PlacarConvidado({ tela }: { tela: TelaStop }) {
  const corDe = usePlayerPalette();
  const colocacao = tela.placar.some((linha) => linha.posicao !== undefined);
  return (
    <StopPlacar
      titulo={
        colocacao ? 'Colocação final' : tela.fase.tipo === 'fim' ? 'Placar ao encerrar' : 'Placar'
      }
      linhas={tela.placar.map(({ nome, cor, pontos, posicao }) => ({
        nome,
        cor: cor === undefined ? undefined : corDe(cor),
        pontos,
        posicao,
      }))}
    />
  );
}

/** Pontos de cada jogador; com `posicao`, é a colocação final (RF-05.9). */
export function StopPlacar({
  titulo,
  linhas,
}: {
  titulo: string;
  linhas: readonly { nome: string; cor?: string; pontos: number; posicao?: number }[];
}) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold">{titulo}</ThemedText>
      {linhas.map(({ nome, cor, pontos, posicao }, i) => {
        const texto = `${posicao === undefined ? '' : `${ordinal(posicao)} `}${nome}`;
        return (
          <View
            key={i}
            accessible
            accessibilityLabel={`${texto}: ${pontosTexto(pontos)}`}
            style={styles.linha}>
            <PlayerColorMark color={cor} />
            <ThemedText style={styles.flex}>{texto}</ThemedText>
            <ThemedText type="subtitle">{pontos}</ThemedText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'stretch',
    gap: Spacing.three,
  },
  topo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },
  letra: {
    fontSize: 72,
    lineHeight: 84,
    fontWeight: 'bold',
  },
  campo: {
    gap: Spacing.one,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  center: {
    textAlign: 'center',
  },
});
