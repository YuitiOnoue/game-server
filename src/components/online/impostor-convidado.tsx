import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { SwipeToReveal } from '@/components/swipe-to-reveal';
import { TextField } from '@/components/text-field';
import {
  AdivinhandoConvidado,
  EliminacaoConvidado,
  PalpiteConvidado,
  ResultadoConvidado,
  RodadaConvidado,
} from '@/components/online/impostor-partida-convidado';
import { NomeConvidado as Nome } from '@/components/online/nome-convidado';
import { usePlayerPalette } from '@/hooks/use-player-colors';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { MAX_HINT_LENGTH, MAX_WORD_LENGTH } from '@/domain/impostor';
import type { TelaImpostor } from '@/domain/online/impostor';
import { useHideSecret } from '@/hooks/use-hide-secret';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  tela: TelaImpostor;
  enviar: (dados: Record<string, unknown>) => void;
};

/** Telas do Impostor no aparelho do convidado (IMP-10). */
export function ImpostorConvidado({ tela, enviar }: Props) {
  if (tela.tela === 'impostor-revelar') return <Revelar tela={tela} enviar={enviar} />;
  if (tela.tela === 'impostor-escrever') {
    // `key`: cada recusa do host é uma resposta nova; o texto digitado fica.
    return <Escrever key={tela.nome} tela={tela} enviar={enviar} />;
  }
  if (tela.tela === 'impostor-escreveu') {
    return (
      <>
        <Nome nome={tela.nome} slot={tela.cor} />
        <ThemedText style={styles.center}>Palavra guardada. Esperando os outros.</ThemedText>
      </>
    );
  }
  if (tela.tela === 'impostor-rodada') return <RodadaConvidado tela={tela} enviar={enviar} />;
  if (tela.tela === 'impostor-palpite') return <PalpiteConvidado tela={tela} enviar={enviar} />;
  if (tela.tela === 'impostor-adivinhando') return <AdivinhandoConvidado tela={tela} />;
  if (tela.tela === 'impostor-eliminacao') return <EliminacaoConvidado tela={tela} />;
  if (tela.tela === 'impostor-resultado') return <ResultadoConvidado tela={tela} />;
  if (tela.tela === 'impostor-votar') {
    // `key`: um voto novo (outra rodada) começa sem escolha marcada.
    return <Votar key={tela.opcoes.map((o) => o.id).join()} tela={tela} enviar={enviar} />;
  }
  return (
    <>
      <Nome nome={tela.nome} slot={tela.cor} />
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
        <Nome nome={tela.nome} slot={tela.cor} />
        <ThemedText style={styles.center}>Aguarde os outros verem o papel.</ThemedText>
      </>
    );
  }
  if (!aberto) {
    return (
      <>
        <Nome nome={tela.nome} slot={tela.cor} />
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
  const colorAt = usePlayerPalette();
  const theme = useTheme();
  const [escolha, setEscolha] = useState<number | null>(null);
  const [enviado, setEnviado] = useState(false);
  if (enviado) {
    return (
      <>
        <Nome nome={tela.nome} slot={tela.cor} />
        <ThemedText style={styles.center}>Voto registrado. Esperando os outros votarem.</ThemedText>
      </>
    );
  }
  return (
    <>
      <ThemedText type="subtitle">
        <Nome nome={tela.nome} slot={tela.cor} inline />, em quem você vota?
      </ThemedText>
      <ThemedText themeColor="textSecondary">Ninguém mais vê o seu voto.</ThemedText>
      <SegmentedControl
        options={tela.opcoes.map((o) => ({
          value: o.id,
          label: o.name,
          markerColor: o.cor === undefined ? theme.textSecondary : colorAt(o.cor),
        }))}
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

/**
 * IMP-10.2, IMP-10.3: escrever a palavra e a dica no próprio aparelho, sem passar o celular.
 * O host confere a palavra; se recusar, a mensagem aparece aqui e dá para corrigir.
 */
function Escrever({
  tela,
  enviar,
}: {
  tela: Extract<TelaImpostor, { tela: 'impostor-escrever' }>;
  enviar: Props['enviar'];
}) {
  const [palavra, setPalavra] = useState('');
  const [dica, setDica] = useState('');
  const [enviadoEm, setEnviadoEm] = useState<number | null>(null);
  // Enviado e o host ainda não respondeu (a tentativa não mudou).
  const enviando = enviadoEm === tela.tentativa;
  const erro = enviando ? null : tela.erro;

  const confirmar = () => {
    if (enviando) return;
    setEnviadoEm(tela.tentativa);
    enviar({ acao: 'impostor-palavra', palavra, dica });
  };

  return (
    <>
      <ThemedText type="subtitle">
        <Nome nome={tela.nome} slot={tela.cor} inline />
        {tela.quem === 'mestre' ? ', a palavra secreta' : ', sua palavra'}
      </ThemedText>
      <ThemedText themeColor="textSecondary">Só você vê o que escrever aqui.</ThemedText>
      <TextField
        value={palavra}
        onChangeText={setPalavra}
        maxLength={MAX_WORD_LENGTH}
        autoCorrect={false}
        accessibilityLabel="Palavra secreta"
        placeholder="Ex.: Praia"
      />
      <ThemedText type="smallBold">
        {tela.dicaObrigatoria ? 'Dica para o impostor' : 'Dica (opcional)'}
      </ThemedText>
      <TextField
        value={dica}
        onChangeText={setDica}
        maxLength={MAX_HINT_LENGTH}
        autoCorrect={false}
        onSubmitEditing={confirmar}
        accessibilityLabel="Dica"
        placeholder="Ex.: Verão"
      />
      {tela.quem === 'jogador' && (
        <ThemedText type="small" themeColor="textSecondary">
          Se a sua palavra for sorteada, você nunca vai ser o impostor nessa partida.
        </ThemedText>
      )}
      {erro && <ThemedText themeColor="danger">{erro}</ThemedText>}
      <PrimaryButton
        icon={tela.quem === 'mestre' ? ACTION_ICONS.confirmar : ACTION_ICONS.salvar}
        label={tela.quem === 'mestre' ? 'Confirmar' : 'Salvar palavra'}
        disabled={enviando}
        onPress={confirmar}
      />
    </>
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
