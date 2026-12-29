import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { KeepAwake } from '@/components/keep-awake';
import { JogadasAnteriores } from '@/components/online/jogadas-anteriores';
import { AguardandoJogador, PedidoRodape, PedirJogador } from '@/components/online/pedir-jogador';
import { SalaAviso } from '@/components/online/sala-aviso';
import { PrimaryButton } from '@/components/primary-button';
import { RollResult } from '@/components/roll-result';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { getDiceSelection, rollByIdQuery, saveRoll } from '@/db/dice-repository';
import { describeSelection, rollDice, sanitizeSelection, selectedDiceCount } from '@/domain/dice';
import {
  jogadasAnteriores,
  lerRolar,
  pedidoPara,
  rolagensDe,
  telaRolagem,
  textoDaJogada,
  type JogadaDados,
} from '@/domain/online/ferramentas';
import { useFerramentaOnline, useSalaFerramenta } from '@/hooks/use-ferramenta-online';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { useSessionDice } from '@/hooks/use-session-dice';

/**
 * Resultado da jogada atual, com opção de rolar de novo (RF-06.5, RF-06.10). Com a sala online, os
 * convidados rolam os mesmos dados e as jogadas anteriores ficam embaixo (RF-06.15). O host também
 * pode pedir a rolagem a um deles (RF-06.17).
 */
export default function RollScreen() {
  const db = useDatabase();
  const { id, rollId, quem, pedido } = useLocalSearchParams<{
    id: string;
    /** Ausente quando a tela abre por "Cada um rola o seu", sem ninguém ter rolado. */
    rollId?: string;
    /** Quem rolou `rollId`, com a sala online. */
    quem?: string;
    /** Jogador a quem o host pediu a rolagem. Fica na rota para o pedido valer ao recarregar. */
    pedido?: string;
  }>();
  const sessionId = Number(id);
  const colors = usePlayerColors(sessionId);
  const dice = useSessionDice(db, sessionId);
  // As jogadas feitas nesta tela, da primeira à última. Quem recarrega fica com a última.
  const [rolls, setRolls] = useState<readonly JogadaDados[]>(() => {
    const roll = rollId && rollByIdQuery(db, sessionId, Number(rollId)).get();
    if (!roll) return [];
    const { groups, total } = roll;
    return [{ id: roll.id, groups, total, quem: quem ? Number(quem) : null }];
  });
  const latest = useRef(rolls);
  const [momento] = useState(() => String(Date.now()));
  const roll = rolls.at(-1);

  // A seleção salva na sessão é a que gerou esta jogada: ela não muda enquanto
  // o resultado está aberto (RF-06.9).
  const selection = sanitizeSelection(getDiceSelection(db, sessionId), dice);
  const canRoll = selectedDiceCount(selection) > 0;

  const { sala, jogadores } = useSalaFerramenta(sessionId);
  const online = sala !== null && !sala.ocupada ? sala : null;

  const nameOf = (player: number | null) => jogadores.find((j) => j.id === player)?.name ?? null;
  // Sem a sala, ou se a pessoa saiu da sessão, o pedido não vale.
  const asked = online ? (jogadores.find((j) => String(j.id) === pedido) ?? null) : null;

  const rollFor = (player: number | null) => {
    const result = rollDice(selection, dice);
    const newRoll = { ...result, id: saveRoll(db, sessionId, result), quem: player };
    // Dois convidados podem rolar antes de a tela atualizar: a lista mais nova fica no ref.
    latest.current = [...latest.current, newRoll];
    setRolls(latest.current);
    router.setParams({
      rollId: String(newRoll.id),
      quem: player === null ? undefined : String(player),
      pedido: undefined,
    });
  };

  useFerramentaOnline(
    sessionId,
    sala,
    jogadores,
    (jogador) =>
      telaRolagem(
        momento,
        describeSelection(selection, dice),
        rolls,
        jogador,
        jogadores,
        pedidoPara(jogador, asked?.id ?? null, online?.hostId ?? null, jogadores),
      ),
    (jogador, dados) => {
      const toque = lerRolar(dados);
      // Um toque repetido ou de outra escolha de dados não rola de novo.
      if (!toque || toque.momento !== momento || !canRoll) return;
      if (asked && asked.id !== jogador) return;
      if (toque.minhas === rolagensDe(latest.current, jogador)) rollFor(jogador);
    },
  );

  // RF-14.5: quem está sem aparelho rola neste celular.
  const here = online
    ? jogadores.filter((j) => j.id === online.hostId || !online.conectados.includes(j.id))
    : [];
  const [chosen, setChosen] = useState<number | null>(null);
  const roller = here.find((j) => j.id === chosen)?.id ?? online?.hostId ?? null;
  const rolledBy = online && roll ? nameOf(roll.quem) : null;

  return (
    <ThemedView style={styles.container}>
      {/* Com o celular do host apagado, ninguém conseguiria rolar. */}
      {online && <KeepAwake />}
      <ScrollView contentContainerStyle={styles.content}>
        <SalaAviso sala={sala} />
        {asked ? (
          <AguardandoJogador
            acao="rolar"
            nome={asked.name}
            detalhe={describeSelection(selection, dice)}
          />
        ) : roll ? (
          <View style={styles.result}>
            {rolledBy !== null ? (
              <ThemedText type="subtitle" style={styles.center} accessibilityLiveRegion="polite">
                {`${rolledBy} rolou`}
              </ThemedText>
            ) : (
              // Mostra que o resultado mudou mesmo quando os valores se repetem.
              rolls.length > 1 && (
                <ThemedText
                  type="small"
                  themeColor="textSecondary"
                  style={styles.center}
                  accessibilityLiveRegion="polite">
                  {`${rolls.length}ª rolagem`}
                </ThemedText>
              )
            )}
            <RollResult groups={roll.groups} total={roll.total} colors={colors} />
          </View>
        ) : rollId ? (
          <ThemedText themeColor="textSecondary">Jogada não encontrada.</ThemedText>
        ) : (
          <>
            <ThemedText type="subtitle" style={styles.center}>
              Ninguém rolou ainda
            </ThemedText>
            <ThemedText style={styles.center}>{describeSelection(selection, dice)}</ThemedText>
          </>
        )}
        {online && (
          <JogadasAnteriores
            jogadas={jogadasAnteriores(rolls, asked !== null).map((r) => ({
              id: r.id,
              quem: nameOf(r.quem),
              texto: textoDaJogada(r),
            }))}
          />
        )}
        {!asked && here.length > 1 && roller !== null && (
          <SegmentedControl
            label="Quem rola neste celular"
            accessibilityLabel="Quem rola neste celular"
            wrap
            options={here.map((j) => ({
              value: j.id,
              label: j.name,
              markerColor: colors[j.id],
            }))}
            value={roller}
            onChange={setChosen}
          />
        )}
      </ScrollView>
      {asked && online ? (
        <PedidoRodape
          acao="rolar"
          nome={asked.name}
          conectado={online.conectados.includes(asked.id)}
          disabled={!canRoll}
          cancelar={() => router.setParams({ pedido: undefined })}
          jogar={() => rollFor(asked.id)}
        />
      ) : (
        <ScreenFooter>
          <PedirJogador
            acao="rolar"
            detalhe={describeSelection(selection, dice)}
            sala={sala}
            jogadores={jogadores}
            disabled={!canRoll}
            pedir={(jogador) => router.setParams({ pedido: String(jogador) })}
          />
          <PrimaryButton
            icon={roll ? ACTION_ICONS.repetir : 'dice-multiple'}
            label={roll ? 'Rolar de novo' : 'Rolar'}
            disabled={!canRoll}
            onPress={() => rollFor(roller)}
          />
        </ScreenFooter>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.three,
  },
  result: {
    gap: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
});
