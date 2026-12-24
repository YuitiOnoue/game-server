import { useState } from 'react';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { MAX_PLAYER_NAME_LENGTH, normalizeName } from '@/domain/session';
import type { SalaConvidado } from '@/utils/sala-convidado';

/**
 * RF-14.4: o convidado corrige o próprio nome enquanto espera. O host confere o nome: a janela
 * só fecha quando a tela volta com ele, e o motivo aparece se ele for recusado.
 */
export function EditarNome({
  nome,
  tela,
  sala,
}: {
  nome: string;
  /** Tela atual, com o motivo se o host recusou o nome. */
  tela: { erro?: string };
  sala: SalaConvidado;
}) {
  const [texto, setTexto] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  // O motivo de uma tentativa anterior não aparece ao abrir a janela de novo.
  const [telaAoAbrir, setTelaAoAbrir] = useState(tela);
  const novo = normalizeName(texto ?? '');
  const fechar = () => {
    setTexto(null);
    setEnviado(false);
  };
  if (enviado && novo === nome) fechar();
  const erro = tela !== telaAoAbrir ? tela.erro : undefined;
  const salvar = () => {
    if (!novo) return;
    setEnviado(true);
    if (novo !== nome) sala.enviar({ acao: 'renomear', nome: novo });
  };
  return (
    <>
      <PrimaryButton
        label="Editar nome"
        icon="account-edit-outline"
        variant="secondary"
        onPress={() => {
          setTelaAoAbrir(tela);
          setTexto(nome);
        }}
      />
      <ConfirmDialog
        visible={texto !== null}
        title="Editar nome"
        message="Escolheu o nome errado? Saia da sala e entre de novo."
        confirmLabel="Salvar"
        confirmDisabled={!novo}
        onConfirm={salvar}
        onCancel={fechar}>
        <TextField
          accessibilityLabel="Seu nome"
          placeholder="Digite seu nome"
          value={texto ?? ''}
          onChangeText={(valor) => {
            setTexto(valor);
            setEnviado(false);
          }}
          autoCapitalize="words"
          autoCorrect={false}
          maxLength={MAX_PLAYER_NAME_LENGTH}
          invalid={!!erro}
          onSubmitEditing={salvar}
        />
        {erro && (
          <ThemedText accessibilityRole="alert" themeColor="danger">
            {erro}
          </ThemedText>
        )}
      </ConfirmDialog>
    </>
  );
}
