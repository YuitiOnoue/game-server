import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { TimerConvidado } from '@/components/online/impostor-partida-convidado';
import { NomeConvidado } from '@/components/online/nome-convidado';
import { InlinePlayerNames } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { QsePlayerList, QseResultRow } from '@/components/qse-player-list';
import {
  QSE_FIELD_HELP,
  QSE_FIELD_PLACEHOLDER,
  qseFieldLabel,
  QseWrittenList,
} from '@/components/qse-writing';
import { ScreenFooter } from '@/components/screen-footer';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import type { JogadorLobby } from '@/domain/online/lobby';
import {
  mensagemPassarQse,
  mensagemQse,
  type MensagemPassarQse,
  type MensagemQse,
  type NaRoda,
  type TelaQse,
} from '@/domain/online/quem-sou-eu';
import { MAX_QSE_CHARACTER_LENGTH } from '@/domain/quem-sou-eu';
import { usePlayerPalette } from '@/hooks/use-player-colors';

type Fase<T extends TelaQse['fase']['tipo']> = Extract<TelaQse['fase'], { tipo: T }>;

/** "Quem sou eu?" no aparelho do convidado (QSE-07): escreve um personagem e acompanha. */
export function QseConvidado({
  tela: { nome, fase },
  enviar,
}: {
  tela: TelaQse;
  enviar: (mensagem: MensagemQse) => void;
}) {
  const escrevendo = fase.tipo === 'escrever' && (fase.alvo !== null || fase.surpresa === true);
  return (
    <>
      {fase.tipo === 'escrever' && escrevendo && (
        <Escrever key={fase.passo} passo={fase.passo} alvo={fase.alvo} enviar={enviar} />
      )}
      {fase.tipo === 'escrever' && !escrevendo && <Enviado faltam={fase.faltam} />}
      {fase.tipo === 'escrever' && fase.escolhidos && <Escolhidos lista={fase.escolhidos} />}
      {fase.tipo === 'jogo' && (
        // Ao começar o jogo, ninguém continua segurando (QSE-07.6).
        <Jogo key={fase.vez === null ? 'espera' : 'jogo'} nome={nome} fase={fase} />
      )}
      {fase.tipo === 'fim' && <Fim fase={fase} />}
    </>
  );
}

/** QSE-07.11: na própria vez, o convidado que não sabe o que perguntar passa a vez. */
export function QseRodape({
  tela: { fase },
  enviar,
}: {
  tela: TelaQse;
  enviar: (mensagem: MensagemPassarQse) => void;
}) {
  const jogada = fase.tipo === 'jogo' ? fase.jogada : undefined;
  if (jogada === undefined) return null;
  return (
    <ScreenFooter>
      <PrimaryButton
        label="Passar a vez"
        icon="arrow-right-circle-outline"
        onPress={() => enviar(mensagemPassarQse(jogada))}
      />
    </ScreenFooter>
  );
}

/** QSE-02.3: fica à vista antes e depois de enviar, e se atualiza conforme os outros enviam. */
function Escolhidos({ lista }: { lista: NaRoda[] }) {
  const colorAt = usePlayerPalette();
  return (
    <QseWrittenList
      rows={lista.map(({ jogador: { id, name, cor }, personagem }) => ({
        id,
        name,
        color: cor === undefined ? undefined : colorAt(cor),
        character: personagem,
      }))}
    />
  );
}

/** QSE-07.3: já escreveu; vê quem falta. */
function Enviado({ faltam }: { faltam: JogadorLobby[] }) {
  const colorAt = usePlayerPalette();
  return (
    <View style={styles.vez}>
      <ThemedText type="subtitle" style={styles.centro} accessibilityLiveRegion="polite">
        Personagem enviado
      </ThemedText>
      <ThemedText
        style={styles.centro}
        accessibilityLabel={`Faltam: ${faltam.map((j) => j.name).join(', ')}`}>
        Faltam:{' '}
        <InlinePlayerNames
          names={faltam.map((j) => ({
            name: j.name,
            color: j.cor === undefined ? undefined : colorAt(j.cor),
          }))}
        />
      </ThemedText>
    </View>
  );
}

/** QSE-07.3: escrever um personagem sem passar o celular. */
function Escrever({
  passo,
  alvo,
  enviar,
}: {
  passo: number;
  alvo: JogadorLobby | null;
  enviar: (mensagem: MensagemQse) => void;
}) {
  const [texto, setTexto] = useState('');
  const salvar = () => {
    if (texto.trim()) enviar(mensagemQse(passo, texto));
  };
  return (
    <>
      <ThemedText type="subtitle">
        {alvo ? (
          <>
            Quem <NomeConvidado nome={alvo.name} slot={alvo.cor} /> vai ser?
          </>
        ) : (
          qseFieldLabel()
        )}
      </ThemedText>
      <TextField
        accessibilityLabel={qseFieldLabel(alvo?.name)}
        placeholder={QSE_FIELD_PLACEHOLDER}
        value={texto}
        onChangeText={setTexto}
        autoCapitalize="words"
        autoCorrect={false}
        maxLength={MAX_QSE_CHARACTER_LENGTH}
        onSubmitEditing={salvar}
      />
      <ThemedText type="small" themeColor="textSecondary">
        {QSE_FIELD_HELP}
        {alvo && ` E nada de mostrar pra ${alvo.name}!`}
      </ThemedText>
      <PrimaryButton
        label="Salvar personagem"
        icon={ACTION_ICONS.confirmar}
        disabled={!texto.trim()}
        onPress={salvar}
      />
    </>
  );
}

function Jogo({ nome, fase }: { nome: string; fase: Fase<'jogo'> }) {
  const { vez, minhaVez, proximo, naRoda, acertaram, rodada, ultimaRodada, timer } = fase;
  // O próprio personagem é o único que vem vazio (RF-14.8).
  const souProximo = naRoda.some((r) => r.personagem === null && r.jogador.id === proximo?.id);
  return (
    <>
      {vez === null ? (
        <View style={styles.vez}>
          <ThemedText style={styles.centro}>O jogo vai começar.</ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.centro}>
            Veja quem são os outros. O seu fica escondido.
          </ThemedText>
        </View>
      ) : (
        <>
          <View style={styles.vez}>
            {rodada !== undefined && (
              <ThemedText type="small" themeColor="textSecondary" style={styles.centro}>
                Rodada {rodada}
                {ultimaRodada && ' · Última rodada'}
              </ThemedText>
            )}
            <ThemedText type="subtitle" style={styles.centro} accessibilityLiveRegion="polite">
              {minhaVez ? (
                `Sua vez, ${nome}!`
              ) : (
                <>
                  Vez de <NomeConvidado nome={vez.name} slot={vez.cor} />
                </>
              )}
            </ThemedText>
            {proximo && (
              <ThemedText themeColor="textSecondary" style={styles.centro}>
                {souProximo ? (
                  'Você é o próximo'
                ) : (
                  <>
                    Próximo: <NomeConvidado nome={proximo.name} slot={proximo.cor} />
                  </>
                )}
              </ThemedText>
            )}
          </View>
          {timer && <TimerConvidado timer={timer} />}
          {minhaVez && (
            <ThemedText type="small" themeColor="textSecondary" style={styles.centro}>
              Faça perguntas de sim ou não. Ouviu “não”? A vez passa.
            </ThemedText>
          )}
        </>
      )}
      <QsePlayerList
        naRoda={naRoda}
        acertaram={acertaram}
        // O próprio personagem é o único que vem vazio (RF-14.8).
        eu={naRoda.find((r) => r.personagem === null)?.jogador.id}
        vez={vez?.id}
      />
    </>
  );
}

function Fim({ fase: { colocacao } }: { fase: Fase<'fim'> }) {
  return (
    <>
      <ThemedText type="smallBold">Colocação final</ThemedText>
      {colocacao.map((r) => (
        <QseResultRow key={r.jogador.id} {...r} />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  centro: { textAlign: 'center' },
  vez: { gap: Spacing.one },
});
