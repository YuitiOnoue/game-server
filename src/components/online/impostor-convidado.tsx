import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { SwipeToReveal } from '@/components/swipe-to-reveal';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import type { TelaImpostor } from '@/domain/online/impostor';
import { useHideSecret } from '@/hooks/use-hide-secret';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  tela: TelaImpostor;
  enviar: (dados: Record<string, unknown>) => void;
};

/** Telas do Impostor no aparelho do convidado (IMP-10.1, IMP-10.4). */
export function ImpostorConvidado({ tela, enviar }: Props) {
  if (tela.tela === 'impostor-revelar') return <Revelar tela={tela} enviar={enviar} />;
  if (tela.tela === 'impostor-votar') {
    // `key`: um voto novo (outra rodada) começa sem escolha marcada.
    return <Votar key={tela.opcoes.map((o) => o.id).join()} tela={tela} enviar={enviar} />;
  }
  return (
    <>
      <Nome nome={tela.nome} />
      <ThemedText style={styles.center}>Voto registrado. Esperando os outros votarem.</ThemedText>
    </>
  );
}

/**
 * IMP-10.1 com IMP-09.1: o segredo só aparece depois de deslizar e some ao sair da página ou
 * trocar de app. Depois de confirmar, não dá para ver de novo (IMP-02.4).
 */
function Revelar({
  tela,
  enviar,
}: {
  tela: Extract<TelaImpostor, { tela: 'impostor-revelar' }>;
  enviar: Props['enviar'];
}) {
  const theme = useTheme();
  const [aberto, setAberto] = useState(false);
  const [confirmado, setConfirmado] = useState(false);
  useHideSecret(() => setAberto(false));

  if (confirmado) {
    return (
      <>
        <Nome nome={tela.nome} />
        <ThemedText style={styles.center}>Aguarde os outros verem o papel.</ThemedText>
      </>
    );
  }
  if (!aberto) {
    return (
      <>
        <Nome nome={tela.nome} />
        <ThemedText themeColor="textSecondary" style={styles.center}>
          Só você pode ver. Deslize quando ninguém estiver olhando.
        </ThemedText>
        <SwipeToReveal onReveal={() => setAberto(true)} />
      </>
    );
  }
  return (
    <>
      {tela.papel === 'inocente' ? (
        <>
          <ThemedText themeColor="textSecondary" style={styles.center}>
            A palavra secreta é
          </ThemedText>
          <ThemedText
            type="title"
            style={styles.center}
            accessibilityLabel={`Palavra secreta: ${tela.palavra}`}>
            {tela.palavra}
          </ThemedText>
        </>
      ) : (
        <>
          <ThemedText type="title" style={[styles.center, { color: theme.danger }]}>
            Você é o impostor
          </ThemedText>
          {tela.dica ? (
            <View style={[styles.dica, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText themeColor="textSecondary">Dica</ThemedText>
              <ThemedText
                type="subtitle"
                style={styles.center}
                accessibilityLabel={`Dica: ${tela.dica}`}>
                {tela.dica}
              </ThemedText>
            </View>
          ) : (
            <ThemedText themeColor="textSecondary" style={styles.center}>
              Sem dica nesta partida. Ouça os outros e disfarce.
            </ThemedText>
          )}
        </>
      )}
      <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
        Memorize: depois de confirmar, não dá para ver de novo.
      </ThemedText>
      <PrimaryButton
        icon={ACTION_ICONS.confirmar}
        label="Confirmar"
        onPress={() => {
          setAberto(false);
          setConfirmado(true);
          enviar({ acao: 'impostor-vi' });
        }}
      />
    </>
  );
}

/** IMP-10.4: voto secreto no próprio aparelho; ninguém vota em si mesmo. */
function Votar({
  tela,
  enviar,
}: {
  tela: Extract<TelaImpostor, { tela: 'impostor-votar' }>;
  enviar: Props['enviar'];
}) {
  const [escolha, setEscolha] = useState<number | null>(null);
  const [enviado, setEnviado] = useState(false);
  if (enviado) {
    return (
      <>
        <Nome nome={tela.nome} />
        <ThemedText style={styles.center}>Voto registrado. Esperando os outros votarem.</ThemedText>
      </>
    );
  }
  return (
    <>
      <ThemedText type="subtitle">{tela.nome}, em quem você vota?</ThemedText>
      <ThemedText themeColor="textSecondary">Ninguém mais vê o seu voto.</ThemedText>
      <SegmentedControl
        options={tela.opcoes.map((o) => ({ value: o.id, label: o.name }))}
        value={escolha ?? undefined}
        onChange={setEscolha}
        accessibilityLabel="Votar em"
        wrap
      />
      <PrimaryButton
        icon={ACTION_ICONS.confirmar}
        label="Confirmar voto"
        disabled={escolha == null}
        onPress={() => {
          if (escolha == null) return;
          setEnviado(true);
          enviar({ acao: 'impostor-voto', jogador: escolha });
        }}
      />
    </>
  );
}

function Nome({ nome }: { nome: string }) {
  return (
    <ThemedText type="title" style={styles.center} accessibilityRole="header">
      {nome}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  center: {
    textAlign: 'center',
  },
  dica: {
    alignItems: 'center',
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.one,
  },
});
