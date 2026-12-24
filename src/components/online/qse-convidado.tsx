import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { TimerConvidado } from '@/components/online/impostor-partida-convidado';
import { NomeConvidado } from '@/components/online/nome-convidado';
import { InlinePlayerNames, PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { QseHoldRow } from '@/components/qse-reveal-button';
import { QSE_FIELD_HELP, qseFieldLabel, QseWrittenList } from '@/components/qse-writing';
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
import { ordinal } from '@/domain/placement';
import { MAX_QSE_CHARACTER_LENGTH, qseGuessDetail } from '@/domain/quem-sou-eu';
import { usePlayerPalette } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

type Fase<T extends TelaQse['fase']['tipo']> = Extract<TelaQse['fase'], { tipo: T }>;

/** "Quem sou eu?" no aparelho do convidado (QSE-07): escreve um personagem e acompanha. */
export function QseConvidado({
  tela: { nome, fase },
  enviar,
}: {
  tela: TelaQse;
  enviar: (mensagem: MensagemQse) => void;
}) {
  return (
    <>
      {fase.tipo === 'escrever' && fase.alvo && (
        <Escrever key={fase.passo} passo={fase.passo} alvo={fase.alvo} enviar={enviar} />
      )}
      {fase.tipo === 'escrever' && !fase.alvo && <Enviado faltam={fase.faltam} />}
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

/** QSE-07.3: escrever o personagem do seguinte sem passar o celular. */
function Escrever({
  passo,
  alvo,
  enviar,
}: {
  passo: number;
  alvo: JogadorLobby;
  enviar: (mensagem: MensagemQse) => void;
}) {
  const [texto, setTexto] = useState('');
  const salvar = () => {
    if (texto.trim()) enviar(mensagemQse(passo, texto));
  };
  return (
    <>
      <ThemedText type="subtitle">
        Quem <NomeConvidado nome={alvo.name} slot={alvo.cor} /> vai ser?
      </ThemedText>
      <TextField
        accessibilityLabel={qseFieldLabel(alvo.name)}
        placeholder="Ex.: Batman"
        value={texto}
        onChangeText={setTexto}
        autoCapitalize="words"
        autoCorrect={false}
        maxLength={MAX_QSE_CHARACTER_LENGTH}
        onSubmitEditing={salvar}
      />
      <ThemedText type="small" themeColor="textSecondary">
        {QSE_FIELD_HELP} {alvo.name} não pode ver.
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
  const colorAt = usePlayerPalette();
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
              Faça uma pergunta de sim ou não para descobrir quem você é.
            </ThemedText>
          )}
        </>
      )}
      <ThemedText type="small" themeColor="textSecondary" style={styles.centro}>
        Segure um nome para ver o personagem.
      </ThemedText>
      <View style={styles.lista}>
        {acertaram.map((r) => (
          <Linha key={r.jogador.id} {...r} cartao />
        ))}
        {naRoda.map(({ jogador, personagem }) =>
          personagem === null ? (
            <Linha key={jogador.id} jogador={jogador} personagem={null} cartao />
          ) : (
            <QseHoldRow
              key={jogador.id}
              name={jogador.name}
              color={jogador.cor === undefined ? undefined : colorAt(jogador.cor)}
              character={personagem}
              onTurn={jogador.id === vez?.id}
            />
          ),
        )}
      </View>
    </>
  );
}

function Fim({ fase: { colocacao } }: { fase: Fase<'fim'> }) {
  return (
    <>
      <ThemedText type="smallBold">Colocação final</ThemedText>
      {colocacao.map((r) => (
        <Linha key={r.jogador.id} {...r} />
      ))}
    </>
  );
}

function Linha({
  posicao,
  jogador,
  personagem,
  cartao = false,
  perdeu = false,
  rodada,
  segundos,
}: {
  /** `null`: não acertou (QSE-05.3). Sem posição, ainda está na roda. */
  posicao?: number | null;
  jogador: JogadorLobby;
  /** `null`: o do próprio dono do aparelho. */
  personagem: string | null;
  /** QSE-07.12: na lista do jogo, quem acertou fica em verde e o dono do aparelho, em cinza. */
  cartao?: boolean;
  perdeu?: boolean;
  rodada?: number;
  segundos?: number;
}) {
  const acerto = posicao === null ? 'Não acertou' : qseGuessDetail(rodada, segundos);
  const detalhe = !cartao
    ? acerto
    : posicao == null
      ? 'Você'
      : ['Acertou', acerto].filter(Boolean).join(' · ');
  const theme = useTheme();
  const colorAt = usePlayerPalette();
  return (
    <View
      style={
        cartao
          ? [
              styles.cartao,
              { backgroundColor: posicao == null ? theme.backgroundElement : theme.successSoft },
            ]
          : [styles.linha, { borderBottomColor: theme.border }]
      }
      accessibilityLabel={
        posicao === undefined
          ? `${jogador.name}: ${personagem ?? 'escondido'}`
          : [`${posicao === null ? '' : `${ordinal(posicao)} `}${jogador.name}`, personagem, acerto]
              .filter(Boolean)
              .join(', ')
      }>
      {posicao != null && <ThemedText type="smallBold">{ordinal(posicao)}</ThemedText>}
      <PlayerColorMark color={jogador.cor === undefined ? undefined : colorAt(jogador.cor)} />
      <View style={styles.nome}>
        <ThemedText>{jogador.name}</ThemedText>
        {detalhe && (
          <ThemedText type="small" themeColor="textSecondary">
            {detalhe}
          </ThemedText>
        )}
      </View>
      <ThemedText
        type="smallBold"
        themeColor={personagem === null ? 'textSecondary' : perdeu ? 'danger' : undefined}
        style={styles.personagem}>
        {personagem ?? '???'}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  centro: { textAlign: 'center' },
  vez: { gap: Spacing.one },
  lista: { gap: Spacing.two },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cartao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 56,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  nome: { flexShrink: 1 },
  personagem: { flex: 1, textAlign: 'right' },
});
