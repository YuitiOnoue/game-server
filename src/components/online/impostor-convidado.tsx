import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { SecretRoleCard, SecretRoleConfirm } from '@/components/impostor/secret-role';
import { WordHintFields } from '@/components/impostor/word-hint-fields';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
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
import type { TelaImpostor } from '@/domain/online/impostor';
import type { PapelVisto } from '@/domain/online/papel-visto';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  tela: TelaImpostor;
  /** Papel que este aparelho pode mostrar de novo (IMP-10.9). */
  papel: PapelVisto | null;
  enviar: (dados: Record<string, unknown>) => void;
};

/** Telas do Impostor no aparelho do convidado (IMP-10). */
export function ImpostorConvidado({ tela, papel, enviar }: Props) {
  if (tela.tela === 'impostor-revelar') return <Revelar tela={tela} enviar={enviar} />;
  if (tela.tela === 'impostor-escrever') {
    // `key`: cada recusa do host é uma resposta nova; o texto digitado fica.
    return <Escrever key={`${tela.nome}:${tela.momento}`} tela={tela} enviar={enviar} />;
  }
  if (tela.tela === 'impostor-escreveu') {
    return (
      <>
        <Nome nome={tela.nome} slot={tela.cor} />
        <ThemedText style={styles.center}>Palavra guardada. Esperando os outros.</ThemedText>
      </>
    );
  }
  if (tela.tela === 'impostor-rodada') {
    return <RodadaConvidado tela={tela} papel={papel} enviar={enviar} />;
  }
  if (tela.tela === 'impostor-palpite') return <PalpiteConvidado tela={tela} enviar={enviar} />;
  if (tela.tela === 'impostor-adivinhando') return <AdivinhandoConvidado tela={tela} />;
  if (tela.tela === 'impostor-eliminacao') return <EliminacaoConvidado tela={tela} />;
  if (tela.tela === 'impostor-resultado') return <ResultadoConvidado tela={tela} />;
  if (tela.tela === 'impostor-votar') {
    // `key`: um voto novo (outra rodada) começa sem escolha marcada.
    const votacao = [tela.momento, ...tela.opcoes.map((o) => o.id)].join();
    return <Votar key={votacao} tela={tela} enviar={enviar} />;
  }
  return (
    <>
      <Nome nome={tela.nome} slot={tela.cor} />
      <ThemedText style={styles.center}>Voto registrado. Esperando os outros votarem.</ThemedText>
    </>
  );
}

/**
 * IMP-10.1 com IMP-09.1: o segredo só aparece enquanto o dedo segura e some ao sair da página
 * ou trocar de app. Depois de confirmar, só dá para rever durante a rodada (IMP-10.9).
 */
function Revelar({
  tela,
  enviar,
}: {
  tela: Extract<TelaImpostor, { tela: 'impostor-revelar' }>;
  enviar: Props['enviar'];
}) {
  const [confirmado, setConfirmado] = useState(false);
  const [viu, setViu] = useState(false);

  if (confirmado) {
    return (
      <>
        <Nome nome={tela.nome} slot={tela.cor} />
        <ThemedText style={styles.center}>Papel visto. Esperando os outros.</ThemedText>
      </>
    );
  }
  return (
    <>
      <Nome nome={tela.nome} slot={tela.cor} />
      <SecretRoleCard
        word={tela.papel === 'inocente' ? tela.palavra : null}
        hint={tela.papel === 'inocente' ? null : tela.dica}
        onSeen={() => setViu(true)}
      />
      <SecretRoleConfirm
        seen={viu}
        swipeLabel="Deslize para confirmar"
        warning={
          // Host com app anterior não diz a partida, e o aparelho não guarda o papel.
          tela.momento === undefined ? undefined : 'Na rodada, você pode rever o seu papel aqui.'
        }
        onConfirm={() => {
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
      <WordHintFields
        word={palavra}
        hint={dica}
        hintRequired={tela.dicaObrigatoria}
        onChangeWord={setPalavra}
        onChangeHint={setDica}
        onSubmit={confirmar}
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
