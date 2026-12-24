import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { HoldToReveal } from '@/components/hold-to-reveal';
import { PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** O que aparece no lugar do personagem de outro jogador enquanto ninguém segura o botão. */
export const PERSONAGEM_OCULTO = '•••';

/** QSE-07.6: com cada um no próprio celular, os personagens dos outros só aparecem ao segurar. */
export function QseRevealButton({
  visible,
  onChange,
}: {
  visible: boolean;
  onChange: (visible: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <HoldToReveal
      visible={visible}
      onChange={onChange}
      hiddenLabel="Segure para ver os personagens"
      visibleLabel="Esconder os personagens"
      style={[styles.button, { backgroundColor: theme.accentSoft }]}
      contentStyle={styles.content}>
      <MaterialCommunityIcons
        name="eye-outline"
        size={30}
        color={theme.onAccentSoft}
        aria-hidden
        importantForAccessibility="no-hide-descendants"
      />
      <ThemedText type="subtitle" style={[styles.label, { color: theme.onAccentSoft }]}>
        {visible ? 'Solte para esconder' : 'Segure para ver os personagens'}
      </ThemedText>
    </HoldToReveal>
  );
}

/**
 * QSE-07.7: o personagem de quem está na vez, embaixo do nome, só enquanto a pessoa segura.
 * Use `key` com o id do jogador: a caixa volta escondida quando a vez muda.
 */
export function QseTurnCharacter({ name, character }: { name: string; character: string }) {
  const theme = useTheme();
  const [visible, setVisible] = useState(false);
  return (
    <HoldToReveal
      visible={visible}
      onChange={setVisible}
      hiddenLabel="Aperte e segure para exibir o personagem"
      visibleLabel={`Personagem de ${name}: ${character}`}
      style={[
        styles.button,
        styles.turn,
        visible
          ? { backgroundColor: theme.backgroundElement, borderColor: theme.accent }
          : { backgroundColor: theme.accentSoft, borderColor: theme.accentSoft },
      ]}
      contentStyle={visible ? styles.open : styles.content}>
      {visible ? (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            Personagem de {name}
          </ThemedText>
          <ThemedText type="subtitle" style={styles.character}>
            {character}
          </ThemedText>
        </>
      ) : (
        <>
          <MaterialCommunityIcons
            name="eye-outline"
            size={30}
            color={theme.onAccentSoft}
            aria-hidden
            importantForAccessibility="no-hide-descendants"
          />
          <ThemedText type="subtitle" style={[styles.label, { color: theme.onAccentSoft }]}>
            Aperte e segure para exibir o personagem
          </ThemedText>
        </>
      )}
    </HoldToReveal>
  );
}

/**
 * Cada personagem aparece sozinho, enquanto alguém segura a linha dele: num celular só (QSE-04.9),
 * onde um botão para todos mostraria também o de quem segura, e no do convidado (QSE-07.12).
 */
export function QseHoldRow({
  name,
  color,
  character,
  onTurn = false,
}: {
  name: string;
  color: string | undefined;
  character: string;
  /** Marca a linha de quem está na vez. */
  onTurn?: boolean;
}) {
  const theme = useTheme();
  const [visible, setVisible] = useState(false);
  return (
    <HoldToReveal
      visible={visible}
      onChange={setVisible}
      hiddenLabel={`Segure para ver o personagem de ${name}`}
      visibleLabel={`${name}: ${character}`}
      style={[
        styles.row,
        { backgroundColor: visible ? theme.backgroundElement : theme.accentSoft },
        onTurn && [styles.rowOnTurn, { borderColor: theme.accent }],
      ]}
      contentStyle={styles.rowContent}>
      <PlayerColorMark color={color} />
      <View style={styles.rowName}>
        <ThemedText style={{ color: visible ? theme.text : theme.onAccentSoft }}>{name}</ThemedText>
        {onTurn && (
          <ThemedText type="small" style={{ color: visible ? theme.text : theme.onAccentSoft }}>
            Na vez
          </ThemedText>
        )}
      </View>
      <ThemedText
        type="smallBold"
        style={[styles.rowCharacter, { color: visible ? theme.text : theme.onAccentSoft }]}>
        {visible ? character : PERSONAGEM_OCULTO}
      </ThemedText>
      <MaterialCommunityIcons
        name="eye-outline"
        size={24}
        color={visible ? theme.text : theme.onAccentSoft}
        aria-hidden
        importantForAccessibility="no-hide-descendants"
      />
    </HoldToReveal>
  );
}

/** QSE-07.8: abre e fecha a lista dos outros jogadores. */
export function QseOthersToggle({
  open,
  onChange,
}: {
  open: boolean;
  onChange: (open: boolean) => void;
}) {
  return (
    <PrimaryButton
      label={open ? 'Esconder outros jogadores' : 'Exibir outros jogadores'}
      icon={open ? 'chevron-up' : 'chevron-down'}
      variant="secondary"
      size="medium"
      aria-expanded={open}
      onPress={() => onChange(!open)}
    />
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 88,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    justifyContent: 'center',
  },
  // A altura não muda ao segurar, para o resto da tela não pular.
  turn: {
    minHeight: 96,
    paddingVertical: Spacing.two,
    borderWidth: 2,
  },
  row: {
    minHeight: 56,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    justifyContent: 'center',
  },
  rowOnTurn: {
    borderWidth: 2,
  },
  rowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  rowName: {
    flexShrink: 1,
  },
  rowCharacter: {
    flex: 1,
    textAlign: 'right',
  },
  open: {
    alignItems: 'center',
  },
  character: {
    textAlign: 'center',
    lineHeight: 40,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  label: {
    flexShrink: 1,
    fontSize: 22,
    lineHeight: 28,
  },
});
