import { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import { NomeConvidado } from '@/components/online/nome-convidado';
import { RoleCard, RoleRow } from '@/components/role-card';
import { ThemedText } from '@/components/themed-text';
import {
  mensagemFuncoes,
  type MensagemFuncoes,
  type TelaFuncoes,
} from '@/domain/online/funcoes-secretas';
import { usePlayerPalette } from '@/hooks/use-player-colors';

/** Funções secretas no aparelho do convidado (RF-07.8): vê a própria quantas vezes quiser. */
export function FuncoesConvidado({
  tela: { nome, cor, distribuicao, fase },
  enviar,
}: {
  tela: TelaFuncoes;
  enviar: (mensagem: MensagemFuncoes) => void;
}) {
  const colorAt = usePlayerPalette();
  const [mostrando, setMostrando] = useState(false);
  // Num toque rápido, soltar chega antes de a tela atualizar: o estado ainda diria "escondida".
  const olhou = useRef(false);

  if (fase.tipo === 'todas') {
    return (
      <>
        <ThemedText type="subtitle" accessibilityRole="header">
          Funções de todos
        </ThemedText>
        {fase.funcoes.map((f) => (
          <RoleRow
            key={f.id}
            name={f.nome}
            role={f.funcao}
            color={f.cor === undefined ? undefined : colorAt(f.cor)}
          />
        ))}
      </>
    );
  }

  const mudar = (visivel: boolean) => {
    // Só conta como vista depois de soltar, com a função já escondida.
    if (visivel) olhou.current = true;
    else if (olhou.current) {
      olhou.current = false;
      if (!fase.visto) enviar(mensagemFuncoes(distribuicao));
    }
    setMostrando(visivel);
  };
  return (
    <>
      <NomeConvidado nome={nome} slot={cor} />
      <RoleCard role={fase.funcao} visible={mostrando} onChange={mudar} />
      <ThemedText style={styles.centro} accessibilityLiveRegion="polite">
        {!fase.visto
          ? 'Veja a sua função para o jogo começar.'
          : fase.prontos
            ? 'Todos já viram. Podem jogar!'
            : 'Esperando os outros verem a função.'}
      </ThemedText>
      {fase.visto && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.centro}>
          Esqueceu? Segure o cartão de novo.
        </ThemedText>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  centro: { textAlign: 'center' },
});
