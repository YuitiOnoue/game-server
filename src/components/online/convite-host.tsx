import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { JuntarPartes } from '@/domain/online/passar-host';
import { AssumirError, abrirBancoDoHost, assumirHost } from '@/utils/assumir-host';
import type { SalaConvidado } from '@/utils/sala-convidado';

/** RF-14.15: o host chamou este convidado; ao aceitar, este navegador vira o host da sala. */
export function ConviteHost({ sala, codigo }: { sala: SalaConvidado; codigo: string }) {
  const [recebendo, setRecebendo] = useState(false);
  const [erro, setErro] = useState<string>();

  // O host desistiu ou a conexão caiu: as partes que chegarem depois não valem.
  useEffect(
    () => () => {
      sala.receberPartes(null);
    },
    [sala],
  );

  const falhar = (e: unknown) => {
    sala.receberPartes(null);
    setRecebendo(false);
    setErro(e instanceof AssumirError ? e.message : 'Não deu certo. Tente de novo.');
  };

  const aceitar = async () => {
    setErro(undefined);
    setRecebendo(true);
    try {
      const db = await abrirBancoDoHost();
      const partes = new JuntarPartes();
      sala.receberPartes((parte) => {
        const texto = partes.receber(parte);
        if (texto === null) return;
        sala.receberPartes(null);
        assumirHost(db, codigo, texto).then(
          (sessionId) => {
            sala.parar();
            // Página nova: as telas do host precisam do banco, que a rota do convidado não monta.
            // A sala volta pelo registro local, como ao recarregar (RF-14.9). Abre no menu da
            // sessão: a tela da sala, sem tela anterior, não teria seta para sair dela.
            window.location.replace(`/sessao/${sessionId}`);
          },
          (e: unknown) => {
            sala.enviar({ acao: 'host', resposta: 'falhou' });
            falhar(e);
          },
        );
      });
      sala.enviar({ acao: 'host', resposta: 'aceitar' });
    } catch (e) {
      falhar(e);
    }
  };

  if (recebendo) {
    return (
      <>
        <ActivityIndicator size="large" />
        <ThemedText style={styles.center} accessibilityRole="alert">
          Recebendo a sessão. Mantenha esta página aberta.
        </ThemedText>
      </>
    );
  }
  return (
    <>
      <ThemedText type="subtitle">Quer ser o host?</ThemedText>
      <ThemedText>
        A sessão, com os jogadores e o placar, passa para este aparelho, e o jogo continua por aqui.
        Ela fica salva neste navegador.
      </ThemedText>
      {erro && (
        <ThemedText themeColor="danger" accessibilityRole="alert">
          {erro}
        </ThemedText>
      )}
      <PrimaryButton icon={ACTION_ICONS.confirmar} label="Aceitar" onPress={aceitar} />
      <PrimaryButton
        icon={ACTION_ICONS.cancelar}
        variant="secondary"
        label="Recusar"
        onPress={() => sala.enviar({ acao: 'host', resposta: 'recusar' })}
      />
    </>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
});
