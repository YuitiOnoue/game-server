import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CharacterResults } from '@/components/character-results';
import { Notice } from '@/components/notice';
import { JogadasAnteriores } from '@/components/online/jogadas-anteriores';
import { AguardandoJogador, type AcaoPedida } from '@/components/online/pedir-jogador';
import { InlinePlayerName } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { RollResult } from '@/components/roll-result';
import { TeamList } from '@/components/team-list';
import { ThemedText } from '@/components/themed-text';
import { Wheel, wheelFills } from '@/components/wheel';
import { Spacing } from '@/constants/theme';
import type {
  CoresOnline,
  PedidoOnline,
  TelaDados,
  TelaPersonagens,
  TelaRoleta,
  TelaTimes,
} from '@/domain/online/ferramentas';
import { teamName } from '@/domain/teams';
import { usePlayerPalette, type PlayerColorMap } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

function useCores(cores: CoresOnline): PlayerColorMap {
  const colorAt = usePlayerPalette();
  return Object.fromEntries(Object.entries(cores).map(([id, slot]) => [id, colorAt(slot)]));
}

function Titulo({ children }: { children: string }) {
  return (
    <ThemedText type="subtitle" style={styles.centro} accessibilityRole="header">
      {children}
    </ThemedText>
  );
}

/** RF-06.17: o host escolheu o dono deste aparelho. */
function SuaVez({ pedido: { quem, por }, acao }: { pedido: PedidoOnline; acao: AcaoPedida }) {
  return (
    <>
      <ThemedText
        type="title"
        style={styles.centro}
        accessibilityRole="header"
        accessibilityLiveRegion="polite">
        {`Sua vez, ${quem}!`}
      </ThemedText>
      <ThemedText style={styles.centro}>
        {`${por ?? 'O anfitrião'} pediu para você ${acao}.`}
      </ThemedText>
    </>
  );
}

/** RF-06.15: os dados que o host escolheu, a última jogada e o botão para rolar os mesmos dados. */
export function DadosConvidado({
  tela,
  rolar,
}: {
  tela: TelaDados;
  rolar: (momento: string, minhas: number) => void;
}) {
  const cores = useCores(tela.cores);
  // Jogada pedida e ainda sem resposta do host: o segundo toque não pede outra.
  const [pedida, setPedida] = useState<string | null>(null);
  const { selecao, rolagem } = tela;
  if (!rolagem) {
    return (
      <>
        <Titulo>Dados e moeda</Titulo>
        <ThemedText themeColor="textSecondary" style={styles.centro}>
          O host está escolhendo os dados.
        </ThemedText>
        {selecao !== '' && <ThemedText style={styles.centro}>{selecao}</ThemedText>}
      </>
    );
  }
  const { momento, minhas, ultima, anteriores, pedido } = rolagem;
  const espera = pedido && !pedido.meu ? pedido : null;
  // O host recusa o toque de quem não foi escolhido: depois da espera, o botão volta a valer.
  if (espera && pedida !== null) setPedida(null);
  const toque = `${momento}:${minhas}`;
  return (
    <>
      {pedido?.meu ? (
        <SuaVez pedido={pedido} acao="rolar" />
      ) : espera ? (
        <AguardandoJogador acao="rolar" nome={espera.quem} detalhe={selecao} />
      ) : ultima ? (
        <View style={styles.resultado}>
          {(ultima.minha || ultima.quem !== null) && (
            <ThemedText type="subtitle" style={styles.centro} accessibilityLiveRegion="polite">
              {ultima.minha ? 'Você rolou' : `${ultima.quem} rolou`}
            </ThemedText>
          )}
          <RollResult groups={ultima.groups ?? []} total={ultima.total} colors={cores} />
          {!ultima.groups && (
            <Notice text="São dados demais para mostrar aqui. Veja no celular do host." />
          )}
        </View>
      ) : (
        <Titulo>Ninguém rolou ainda</Titulo>
      )}
      {!espera && (
        <PrimaryButton
          label={minhas > 0 && !pedido ? 'Rolar de novo' : 'Rolar'}
          detail={selecao}
          icon="dice-multiple"
          disabled={pedida === toque}
          onPress={() => {
            setPedida(toque);
            rolar(momento, minhas);
          }}
        />
      )}
      <JogadasAnteriores jogadas={anteriores} />
    </>
  );
}

/** RF-06.16: o disco do host, que gira junto e para na mesma opção. O escolhido gira (RF-06.17). */
export function RoletaConvidado({
  tela: { opcoes, giro, restam, cores, pedido, girou },
  girar,
}: {
  tela: TelaRoleta;
  girar: (momento: string) => void;
}) {
  // Giro pedido e ainda sem resposta do host: o segundo toque não pede outro.
  const [pedida, setPedida] = useState<string | null>(null);
  // Sem o pedido, o toque já foi respondido ou recusado: um pedido novo volta a valer.
  if (!pedido?.meu && pedida !== null) setPedida(null);
  const coresDosNomes = useCores(cores);
  const saiu = giro && !giro.girando ? opcoes[giro.index] : null;
  return (
    <>
      {pedido?.meu ? (
        <SuaVez pedido={pedido} acao="girar" />
      ) : pedido ? (
        <AguardandoJogador acao="girar" nome={pedido.quem} />
      ) : (
        <Titulo>{girou ? (girou.meu ? 'Você girou' : `${girou.quem} girou`) : 'Roleta'}</Titulo>
      )}
      <Wheel
        options={opcoes.map(({ name }) => name)}
        fills={wheelFills(opcoes, cores)}
        spin={giro && { key: giro.numero, index: giro.index, still: !giro.girando }}
      />
      {pedido?.meu && (
        <PrimaryButton
          label="Girar"
          icon="rotate-right"
          disabled={pedida === pedido.momento}
          onPress={() => {
            setPedida(pedido.momento);
            girar(pedido.momento);
          }}
        />
      )}
      {pedido ? null : saiu ? (
        <Notice
          tone="success"
          text={
            <>
              Saiu:{' '}
              {saiu.id === undefined ? (
                saiu.name
              ) : (
                <InlinePlayerName name={saiu.name} color={coresDosNomes[saiu.id]} />
              )}
            </>
          }
          accessibilityLabel={`Resultado da roleta: ${saiu.name}`}
        />
      ) : (
        <ThemedText themeColor="textSecondary" style={styles.centro}>
          {giro ? 'Girando…' : 'O host vai girar a roleta.'}
        </ThemedText>
      )}
      {restam && <Notice text={`Restam ${restam.faltam} de ${restam.total} opções.`} />}
    </>
  );
}

/** RF-02.11: o time do dono do aparelho em destaque e, embaixo, todos os times. */
export function TimesConvidado({ tela: { eu, times, resumo, cores } }: { tela: TelaTimes }) {
  const playerColors = useCores(cores);
  const meu = times.findIndex((time) => time.some(({ playerId }) => playerId === eu));
  return (
    <>
      <Titulo>{meu < 0 ? 'Você ficou fora deste sorteio' : `Você está no ${teamName(meu)}`}</Titulo>
      {resumo && <Notice text={resumo} />}
      <TeamList teams={times} playerColors={playerColors} />
    </>
  );
}

/** RF-02.11: na espera, o time do dono do aparelho e os times do último sorteio, como no menu do host. */
export function UltimoSorteio({ sorteio: { eu, times, cores } }: { sorteio: TelaTimes }) {
  const theme = useTheme();
  const playerColors = useCores(cores);
  const meu = times.findIndex((time) => time.some(({ playerId }) => playerId === eu));
  return (
    <View style={[styles.sorteio, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="small" themeColor="textSecondary">
        Último sorteio
      </ThemedText>
      <ThemedText type="subtitle" accessibilityRole="header">
        {meu < 0 ? 'Você ficou fora' : `Você está no ${teamName(meu)}`}
      </ThemedText>
      <TeamList teams={times} playerColors={playerColors} variant="compact" />
    </View>
  );
}

/** RF-16.8: o personagem do dono do aparelho em destaque e, embaixo, os de todos. */
export function PersonagensConvidado({
  tela: { eu, lista, resultados, cores },
}: {
  tela: TelaPersonagens;
}) {
  const colors = useCores(cores);
  const meu = resultados.find(({ playerId }) => playerId === eu);
  return (
    <>
      <Titulo>{meu ? `Seu personagem: ${meu.character}` : 'Você ficou fora deste sorteio'}</Titulo>
      <CharacterResults listName={lista} results={resultados} colors={colors} />
    </>
  );
}

const styles = StyleSheet.create({
  centro: {
    textAlign: 'center',
  },
  sorteio: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  resultado: {
    gap: Spacing.two,
  },
});
