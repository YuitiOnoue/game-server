import { useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, View } from 'react-native';

import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Radius, Spacing } from '@/constants/theme';
import type { JogadorLobby } from '@/domain/online/lobby';
import type { PlayerId } from '@/domain/teams';
import type { SalaFerramenta } from '@/hooks/use-ferramenta-online';
import { usePlayerPalette } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

/** O que se pede (RF-06.17): rolar os dados ou girar a roleta. */
export type AcaoPedida = 'rolar' | 'girar';

/**
 * Botão "Pedir a um jogador" e o diálogo com os convidados conectados (RF-06.17). Sem nenhum, não
 * aparece. `curto` é para quando ele divide a linha com outro botão.
 */
export function PedirJogador({
  acao,
  detalhe,
  sala,
  jogadores,
  curto = false,
  disabled,
  pedir,
}: {
  acao: AcaoPedida;
  /** O que a pessoa vai jogar, ex.: "2×d6". */
  detalhe: string;
  sala: SalaFerramenta | null;
  jogadores: readonly JogadorLobby[];
  curto?: boolean;
  disabled?: boolean;
  pedir: (jogador: PlayerId) => void;
}) {
  const theme = useTheme();
  const colorAt = usePlayerPalette();
  const [aberto, setAberto] = useState(false);
  if (!sala || sala.ocupada) return null;
  const conectados = jogadores.filter(({ id }) => sala.conectados.includes(id));
  if (conectados.length === 0) return null;
  const semAparelho = conectados.length + 1 < jogadores.length;
  const fechar = () => setAberto(false);
  return (
    <>
      <PrimaryButton
        label={curto ? 'Pedir a…' : 'Pedir a um jogador'}
        accessibilityLabel="Pedir a um jogador"
        icon={ACTION_ICONS.pedirAJogador}
        variant="secondary"
        size="medium"
        disabled={disabled}
        onPress={() => setAberto(true)}
        style={curto && styles.metade}
      />
      <Modal visible={aberto && !disabled} transparent animationType="fade" onRequestClose={fechar}>
        <View style={styles.fundo}>
          <View style={[styles.dialogo, { backgroundColor: theme.backgroundElement }]}>
            <ScrollView contentContainerStyle={styles.lista}>
              <ThemedText type="subtitle" accessibilityRole="header">
                {`Quem vai ${acao}?`}
              </ThemedText>
              <ThemedText>{detalhe}</ThemedText>
              {conectados.map(({ id, name, cor }) => (
                <PrimaryButton
                  key={id}
                  label={name}
                  markerColor={cor === undefined ? theme.textSecondary : colorAt(cor)}
                  variant="secondary"
                  size="medium"
                  onPress={() => {
                    fechar();
                    pedir(id);
                  }}
                />
              ))}
              {semAparelho && (
                <ThemedText type="small" themeColor="textSecondary">
                  Quem está sem aparelho joga neste celular.
                </ThemedText>
              )}
              <PrimaryButton
                label="Cancelar"
                icon={ACTION_ICONS.cancelar}
                variant="secondary"
                size="medium"
                onPress={fechar}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

/** Quem não foi escolhido espera a jogada, no host e nos outros aparelhos. */
export function AguardandoJogador({
  acao,
  nome,
  detalhe,
}: {
  acao: AcaoPedida;
  nome: string;
  /** Sem ele, a tela já mostra o que vai ser jogado (o disco da roleta). */
  detalhe?: string;
}) {
  return (
    <View style={styles.aguardando}>
      {detalhe !== undefined && <ActivityIndicator size="large" />}
      <ThemedText
        type="subtitle"
        style={styles.centro}
        accessibilityRole="header"
        accessibilityLiveRegion="polite">
        {`Aguardando ${nome} ${acao}`}
      </ThemedText>
      {detalhe !== undefined && <ThemedText style={styles.centro}>{detalhe}</ThemedText>}
    </View>
  );
}

/** Rodapé do host com um pedido aberto: desistir dele ou jogar no lugar da pessoa. */
export function PedidoRodape({
  acao,
  nome,
  conectado,
  disabled,
  cancelar,
  jogar,
}: {
  acao: AcaoPedida;
  nome: string;
  conectado: boolean;
  disabled?: boolean;
  cancelar: () => void;
  jogar: () => void;
}) {
  return (
    <ScreenFooter>
      {!conectado && <Notice text={`${nome} está sem conexão com a sala.`} />}
      <View style={styles.linha}>
        <PrimaryButton
          label="Cancelar"
          accessibilityLabel="Cancelar pedido"
          icon={ACTION_ICONS.cancelar}
          variant="warning"
          size="medium"
          onPress={cancelar}
          style={styles.cancelar}
        />
        <PrimaryButton
          label={`${acao === 'rolar' ? 'Rolar' : 'Girar'} por ${nome}`}
          icon={ACTION_ICONS.mostrarNesteCelular}
          variant="secondary"
          size="medium"
          disabled={disabled}
          onPress={jogar}
          style={styles.metade}
        />
      </View>
    </ScreenFooter>
  );
}

const styles = StyleSheet.create({
  // Divide a linha pelo tamanho do texto: no meio a meio, o mais longo quebraria em 360 px.
  metade: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  // Uma palavra só: não encolhe, para não partir em 320 px.
  cancelar: { flexGrow: 1 },
  linha: { flexDirection: 'row', gap: Spacing.two },
  centro: { textAlign: 'center' },
  aguardando: { gap: Spacing.three, alignItems: 'center' },
  fundo: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  dialogo: {
    width: '100%',
    maxWidth: 420,
    flexShrink: 1,
    borderRadius: Radius.panel,
    overflow: 'hidden',
  },
  lista: { padding: Spacing.four, gap: Spacing.three },
});
