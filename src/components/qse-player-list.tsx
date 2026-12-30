import { StyleSheet, View } from 'react-native';

import { PlayerColorMark } from '@/components/player-color-mark';
import { QseHoldRow } from '@/components/qse-reveal-button';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import type { JogadorLobby } from '@/domain/online/lobby';
import type { Colocado, NaRoda } from '@/domain/online/quem-sou-eu';
import { ordinal } from '@/domain/placement';
import { qseGuessDetail } from '@/domain/quem-sou-eu';
import { usePlayerPalette } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

/**
 * QSE-07.12: quem já acertou e quem está na roda numa lista só, igual no convidado e no host
 * (QSE-07.8). Segurar uma linha mostra só o personagem dela.
 */
export function QsePlayerList({
  naRoda,
  acertaram,
  eu,
  vez,
}: {
  naRoda: NaRoda[];
  acertaram: Colocado[];
  /** Dono do aparelho. */
  eu: number | undefined;
  vez: number | undefined;
}) {
  const colorAt = usePlayerPalette();
  return (
    <>
      <ThemedText type="small" themeColor="textSecondary" style={styles.centro}>
        Segure um nome para ver o personagem.
      </ThemedText>
      <View style={styles.lista}>
        {acertaram.map((r) => (
          <QseResultRow key={r.jogador.id} {...r} cartao />
        ))}
        {naRoda.map(({ jogador, personagem }) =>
          personagem === null ? (
            <QseResultRow
              key={jogador.id}
              jogador={jogador}
              personagem={null}
              cartao
              nota={jogador.id === eu ? 'Você' : jogador.id === vez ? 'Na vez' : undefined}
            />
          ) : (
            <QseHoldRow
              key={jogador.id}
              name={jogador.name}
              color={jogador.cor === undefined ? undefined : colorAt(jogador.cor)}
              character={personagem}
              onTurn={jogador.id === vez}
            />
          ),
        )}
      </View>
    </>
  );
}

/** Um jogador com o personagem à vista, ou "???" para um escondido. */
export function QseResultRow({
  posicao,
  jogador,
  personagem,
  cartao = false,
  nota,
  perdeu = false,
  rodada,
  segundos,
}: {
  /** `null`: não acertou (QSE-05.3). Sem posição, ainda está na roda. */
  posicao?: number | null;
  jogador: JogadorLobby;
  /** `null`: escondido de quem usa este aparelho. */
  personagem: string | null;
  /** QSE-07.12: na lista do jogo, quem acertou fica em verde e o dono do aparelho, em cinza. */
  cartao?: boolean;
  /** Embaixo do nome de quem ainda está na roda, no cartão. */
  nota?: string;
  perdeu?: boolean;
  rodada?: number;
  segundos?: number;
}) {
  const acerto = posicao === null ? 'Não acertou' : qseGuessDetail(rodada, segundos);
  const detalhe = !cartao
    ? acerto
    : posicao == null
      ? nota
      : ['Acertou', acerto].filter(Boolean).join(' · ');
  const theme = useTheme();
  const colorAt = usePlayerPalette();
  return (
    <View
      style={
        cartao
          ? [
              styles.cartao,
              { backgroundColor: posicao == null ? theme.backgroundElement : theme.successSoft },
            ]
          : [styles.linha, { borderBottomColor: theme.border }]
      }
      accessibilityLabel={
        posicao === undefined
          ? `${jogador.name}: ${personagem ?? 'escondido'}`
          : [`${posicao === null ? '' : `${ordinal(posicao)} `}${jogador.name}`, personagem, acerto]
              .filter(Boolean)
              .join(', ')
      }>
      {posicao != null && <ThemedText type="smallBold">{ordinal(posicao)}</ThemedText>}
      <PlayerColorMark color={jogador.cor === undefined ? undefined : colorAt(jogador.cor)} />
      <View style={styles.nome}>
        <ThemedText>{jogador.name}</ThemedText>
        {detalhe && (
          <ThemedText type="small" themeColor="textSecondary">
            {detalhe}
          </ThemedText>
        )}
      </View>
      <ThemedText
        type="smallBold"
        themeColor={personagem === null ? 'textSecondary' : perdeu ? 'danger' : undefined}
        style={styles.personagem}>
        {personagem ?? '???'}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  centro: { textAlign: 'center' },
  lista: { gap: Spacing.two },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cartao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 56,
    borderRadius: Radius.small,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  nome: { flexShrink: 1 },
  personagem: { flex: 1, textAlign: 'right' },
});
