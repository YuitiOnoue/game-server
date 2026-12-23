import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PossibleWords } from '@/components/impostor/word-list';
import { NomeConvidado } from '@/components/online/nome-convidado';
import { PlayerChips } from '@/components/player-chips';
import { ThemedText } from '@/components/themed-text';
import { TimerReadout } from '@/components/timer-readout';
import { Spacing } from '@/constants/theme';
import type { TelaImpostor, TimerOnline } from '@/domain/online/impostor';
import type { JogadorLobby } from '@/domain/online/lobby';
import { formatRemaining } from '@/domain/timer';
import { usePlayerPalette } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

type Tela<T extends TelaImpostor['tela']> = { tela: Extract<TelaImpostor, { tela: T }> };

/** IMP-10.6: rodada de dicas, com quem começa, quem já saiu e o timer do host. */
export function RodadaConvidado({ tela }: Tela<'impostor-rodada'>) {
  const theme = useTheme();
  const { comeca, palavras } = tela;
  return (
    <>
      <NomeConvidado nome={tela.nome} slot={tela.cor} />
      <ThemedText type="subtitle" style={styles.center}>
        {tela.rodada == null ? 'Rodada de dicas' : `Rodada ${tela.rodada}`}
      </ThemedText>
      {tela.saiu && <ThemedText style={styles.center}>Você saiu do jogo</ThemedText>}
      {tela.votacao ? (
        <ThemedText themeColor="textSecondary" style={styles.center}>
          Votação em andamento.
        </ThemedText>
      ) : (
        comeca && (
          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText themeColor="textSecondary">Quem começa</ThemedText>
            <ThemedText type="subtitle" accessibilityLabel={`Quem começa: ${comeca.name}`}>
              <NomeConvidado nome={comeca.name} slot={comeca.cor} inline />
            </ThemedText>
          </View>
        )
      )}
      {tela.timer && <TimerConvidado timer={tela.timer} />}
      {palavras && (
        <PossibleWords list={{ category: palavras.categoria, words: palavras.palavras }} />
      )}
      {tela.sairam.length > 0 && <Jogadores titulo="Saíram do jogo" jogadores={tela.sairam} />}
    </>
  );
}

/**
 * IMP-10.6: o tempo do host, só para ler. O aparelho conta sozinho a partir do que faltava quando
 * a mensagem chegou; cada mensagem é um `timer` novo e acerta a contagem. Não vibra ao zerar.
 */
function TimerConvidado({ timer }: { timer: TimerOnline }) {
  const [contado, setContado] = useState({ timer, restanteMs: timer.restanteMs });
  useEffect(() => {
    if (!timer.rodando) return;
    const acabaEm = Date.now() + timer.restanteMs;
    const contagem = setInterval(() => {
      const restanteMs = Math.max(0, acabaEm - Date.now());
      setContado({ timer, restanteMs });
      if (restanteMs === 0) clearInterval(contagem);
    }, 250);
    return () => clearInterval(contagem);
  }, [timer]);
  const restanteMs = contado.timer === timer ? contado.restanteMs : timer.restanteMs;
  const acabou = restanteMs === 0;
  return (
    <View>
      <TimerReadout text={formatRemaining(restanteMs)} label="Tempo restante" expired={acabou} />
      {acabou ? (
        <ThemedText type="smallBold" themeColor="danger" style={styles.center}>
          Tempo esgotado!
        </ThemedText>
      ) : (
        !timer.rodando && (
          <ThemedText themeColor="textSecondary" style={styles.center}>
            Timer parado
          </ThemedText>
        )
      )}
    </View>
  );
}

/** IMP-10.7: quem saiu do jogo e se era impostor, ou "Ninguém saiu". */
export function EliminacaoConvidado({ tela }: Tela<'impostor-eliminacao'>) {
  const theme = useTheme();
  const { eliminado, eraImpostor } = tela;
  if (!eliminado) {
    return (
      <>
        <NomeConvidado nome={tela.nome} slot={tela.cor} />
        <ThemedText type="subtitle" style={styles.center}>
          Ninguém saiu
        </ThemedText>
      </>
    );
  }
  const saiu = tela.errouPalpite ? ' errou a palavra e saiu do jogo' : ' saiu do jogo';
  return (
    <>
      {tela.voce ? (
        <ThemedText type="title" style={styles.center} accessibilityRole="header">
          Você saiu do jogo
        </ThemedText>
      ) : (
        <ThemedText
          type="subtitle"
          style={styles.center}
          accessibilityRole="header"
          accessibilityLabel={`${eliminado.name}${saiu}`}>
          <NomeConvidado nome={eliminado.name} slot={eliminado.cor} inline />
          {saiu}
        </ThemedText>
      )}
      <View
        style={[
          styles.card,
          { backgroundColor: eraImpostor ? theme.danger : theme.backgroundElement },
        ]}>
        <ThemedText
          type="subtitle"
          style={[styles.center, eraImpostor && { color: theme.onAccent }]}>
          {eraImpostor ? 'Era impostor!' : 'Não era impostor'}
        </ThemedText>
      </View>
      {tela.vaiAdivinhar && (
        <ThemedText themeColor="textSecondary" style={styles.center}>
          Antes de sair, o impostor tenta adivinhar a palavra.
        </ThemedText>
      )}
    </>
  );
}

/** IMP-10.7: lado vencedor, motivo, palavra e impostores. Os pontos ficam no host. */
export function ResultadoConvidado({ tela }: Tela<'impostor-resultado'>) {
  const theme = useTheme();
  const impostoresVenceram = tela.vencedor === 'impostores';
  const plural = tela.impostores.length > 1;
  return (
    <>
      {tela.venceu != null && (
        <ThemedText type="title" style={styles.center} accessibilityRole="header">
          {tela.venceu ? 'Você venceu' : 'Você perdeu'}
        </ThemedText>
      )}
      <View
        style={[
          styles.card,
          { backgroundColor: impostoresVenceram ? theme.danger : theme.accent },
        ]}>
        <ThemedText type="subtitle" style={[styles.center, { color: theme.onAccent }]}>
          {!impostoresVenceram
            ? 'Os inocentes venceram!'
            : plural
              ? 'Os impostores venceram!'
              : 'O impostor venceu!'}
        </ThemedText>
        <ThemedText style={[styles.center, { color: theme.onAccent }]}>{tela.motivo}</ThemedText>
      </View>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="smallBold">Palavra</ThemedText>
        <ThemedText
          type="subtitle"
          style={styles.center}
          accessibilityLabel={`Palavra: ${tela.palavra}`}>
          {tela.palavra}
        </ThemedText>
      </View>
      <Jogadores titulo={plural ? 'Impostores' : 'Impostor'} jogadores={tela.impostores} />
    </>
  );
}

function Jogadores({ titulo, jogadores }: { titulo: string; jogadores: JogadorLobby[] }) {
  const colorAt = usePlayerPalette();
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold">{titulo}</ThemedText>
      <PlayerChips
        names={jogadores.map((j) => j.name)}
        colors={jogadores.map((j) => (j.cor === undefined ? undefined : colorAt(j.cor)))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    textAlign: 'center',
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
    alignItems: 'center',
  },
});
