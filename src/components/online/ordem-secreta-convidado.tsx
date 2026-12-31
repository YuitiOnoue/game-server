import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SecretOrderNumber } from '@/components/ordem-secreta/distribution';
import { Notice } from '@/components/notice';
import { PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ordinal } from '@/domain/placement';
import { Spacing } from '@/constants/theme';
import type { MensagemOrdemSecreta, TelaOrdemSecreta } from '@/domain/online/ordem-secreta';
import { usePlayerPalette } from '@/hooks/use-player-colors';

export function OrdemSecretaConvidado({
  tela: { rodada, tema, fase },
  conectado,
  enviar,
}: {
  tela: TelaOrdemSecreta;
  conectado: boolean;
  enviar: (mensagem: MensagemOrdemSecreta) => void;
}) {
  const colorAt = usePlayerPalette();
  const [visivel, setVisivel] = useState(false);
  const [olhou, setOlhou] = useState(false);
  const [conexaoAnterior, setConexaoAnterior] = useState(conectado);
  if (conexaoAnterior !== conectado) {
    // ORD-05.4: cubra o cartão sem perder a possibilidade de guardar a confirmação durante a queda.
    setConexaoAnterior(conectado);
    setVisivel(false);
  }
  return (
    <>
      <ThemedText type="subtitle" accessibilityRole="header">
        {tema}
      </ThemedText>
      {fase.tipo === 'distribuir' ? (
        <>
          <SecretOrderNumber
            number={fase.numero}
            visible={visivel}
            seen={fase.visto}
            note="Só você olha. Memorize seu número."
            onChange={(mostrar) => {
              setVisivel(mostrar);
              if (mostrar) setOlhou(true);
            }}
          />
          {fase.visto ? (
            <ThemedText accessibilityLiveRegion="polite">
              {fase.faltam === 1
                ? 'Falta 1 pessoa confirmar.'
                : `Faltam ${fase.faltam} pessoas confirmarem.`}
            </ThemedText>
          ) : (
            <PrimaryButton
              label="Já vi meu número"
              disabled={!olhou || visivel}
              onPress={() => enviar({ acao: 'ordem-secreta-vi', rodada })}
            />
          )}
        </>
      ) : (
        <>
          {fase.tipo === 'fim' && fase.venceu ? (
            <View accessibilityRole="header" accessibilityLiveRegion="polite">
              <Notice tone="success" text="O grupo venceu" />
            </View>
          ) : (
            <ThemedText type="subtitle" accessibilityRole="header" accessibilityLiveRegion="polite">
              {fase.tipo === 'fim'
                ? 'O grupo perdeu'
                : fase.tipo === 'ordenar'
                  ? 'Ordem proposta'
                  : 'Revelação dos números'}
            </ThemedText>
          )}
          <View style={styles.ordem}>
            {fase.ordem.map(({ id, nome, cor, numero }, posicao) => (
              <View
                key={id}
                style={styles.linha}
                accessible
                accessibilityLabel={`${ordinal(posicao + 1)} ${nome}: ${numero ?? 'Oculto'}`}>
                <PlayerColorMark color={cor === undefined ? undefined : colorAt(cor)} />
                <ThemedText style={styles.nome}>{`${ordinal(posicao + 1)} ${nome}`}</ThemedText>
                {numero !== undefined && (
                  <ThemedText type="smallBold" accessibilityLiveRegion="polite">
                    {numero}
                  </ThemedText>
                )}
              </View>
            ))}
          </View>
          {fase.tipo !== 'fim' && (
            <SecretOrderNumber
              number={fase.numero}
              visible={visivel}
              onChange={setVisivel}
              note="Use para lembrar sua dica."
              seen
            />
          )}
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  ordem: { gap: Spacing.one },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  nome: { flex: 1 },
});
