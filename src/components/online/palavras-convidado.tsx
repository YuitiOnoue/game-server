import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { GroupWordFields, useGroupWordDraft } from '@/components/group-word-entry';
import { Notice } from '@/components/notice';
import { NomeConvidado } from '@/components/online/nome-convidado';
import { PrimaryButton } from '@/components/primary-button';
import { SwipeToReveal } from '@/components/swipe-to-reveal';
import { ThemedText } from '@/components/themed-text';
import { WordSecretCard } from '@/components/word-secret-card';
import { ACTION_ICONS } from '@/constants/icons';
import type {
  TelaPalavras,
  TelaPalavrasEscrever,
  TelaPalavrasEspera,
} from '@/domain/online/palavras';

/** RF-08.12: a palavra no aparelho de quem está na vez, que sorteia a próxima sem o host. */
export function PalavrasConvidado({ tela, proxima }: { tela: TelaPalavras; proxima: () => void }) {
  const [mostrando, setMostrando] = useState(false);
  return (
    <>
      <NomeConvidado nome={tela.nome} slot={tela.cor} />
      <ThemedText style={styles.centro}>A palavra é sua.</ThemedText>
      {tela.recomecou && <Notice text="Todas as palavras já tinham saído. A lista recomeçou." />}
      <WordSecretCard
        word={tela.palavra}
        visible={mostrando}
        onChange={setMostrando}
        note="Ela some quando você solta. Só você a recebeu."
      />
      {tela.acabou ? (
        <Notice text="Esta é a última palavra. O host pode pedir uma nova rodada ao grupo." />
      ) : (
        <SwipeToReveal
          label="Deslize para a próxima palavra"
          actionLabel="Próxima palavra"
          hint="Arraste até o fim para sortear outra palavra"
          onReveal={proxima}
        />
      )}
    </>
  );
}

/** RF-08.12: quem não está na vez vê só com quem está a palavra. */
export function PalavrasEspera({ tela: { nome, cor, quem } }: { tela: TelaPalavrasEspera }) {
  return (
    <>
      <NomeConvidado nome={nome} slot={cor} />
      <ThemedText type="subtitle" style={styles.centro} accessibilityLiveRegion="polite">
        {quem.name === nome ? (
          'Sua palavra está no celular do host.'
        ) : (
          <>
            A palavra é de <NomeConvidado inline nome={quem.name} slot={quem.cor} />.
          </>
        )}
      </ThemedText>
    </>
  );
}

/** RF-08.12: as palavras do grupo escritas no próprio aparelho. */
export function PalavrasEscrever({
  tela,
  enviar,
}: {
  tela: TelaPalavrasEscrever;
  enviar: (palavras: string[]) => void;
}) {
  const draft = useGroupWordDraft({ count: tela.quantas });
  const guardar = () => {
    const palavras = draft.check();
    if (palavras) enviar(palavras.map(({ text }) => text));
  };
  return (
    <>
      <NomeConvidado nome={tela.nome} slot={tela.cor} />
      {tela.enviadas ? (
        <ThemedText type="subtitle" style={styles.centro} accessibilityLiveRegion="polite">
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
  centro: {
    textAlign: 'center',
  },
});
