import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { useDatabase } from '@/components/database-provider';
import { FieldLabel } from '@/components/field-label';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl, type SegmentOption } from '@/components/segmented-control';
import { InlinePlayerName, InlinePlayerNames } from '@/components/player-color-mark';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  characterListsQuery,
  getCharacterDrawSettings,
  lastCharacterDrawQuery,
  saveCharacterDraw,
  saveCharacterDrawSettings,
  type CharacterDrawSettings,
} from '@/db/characters-repository';
import {
  characterDrawSettings,
  characterDraws,
  characterLists,
  players as playersTable,
  type CharacterDrawResult,
} from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { useLastDraw } from '@/db/use-last-draw';
import {
  drawCharacters,
  findEntry,
  type CharacterPlayer,
  type RepeatRule,
} from '@/domain/characters';
import { teamName } from '@/domain/teams';
import { useTheme } from '@/hooks/use-theme';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Sortear personagens (RF-16): cada jogador recebe um personagem entre os liberados
 * para ele na lista escolhida, sem repetir no time ou na partida.
 */
export default function DrawCharactersScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const colors = usePlayerColors(sessionId);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const lists = useDbQuery(() => characterListsQuery(db).all(), [characterLists]);
  const lastDraw = useLastDraw(db, sessionId);
  const result = useDbQuery(
    () => lastCharacterDrawQuery(db, sessionId).get() ?? null,
    [characterDraws],
    sessionId,
  );

  // Lido do banco (não de um estado local): a lista criada no editor já volta escolhida.
  const settings = useDbQuery(
    () => getCharacterDrawSettings(db, sessionId),
    [characterDrawSettings],
    sessionId,
  );
  const [error, setError] = useState<string | null>(null);

  const update = (patch: Partial<CharacterDrawSettings>) => {
    setError(null);
    saveCharacterDrawSettings(db, sessionId, { ...settings, ...patch });
  };

  const list = lists.find((l) => l.id === settings.listId) ?? lists[0];
  const hasTeams = lastDraw !== null && lastDraw.teams.some((team) => team.length > 0);
  // Sem sorteio de times, "Não repete no time" vira "Ninguém repete" (RF-16.5).
  const rule: RepeatRule =
    settings.repeatRule === 'team' && !hasTeams ? 'all' : settings.repeatRule;
  const ruleOptions: SegmentOption<RepeatRule>[] = [
    ...(hasTeams ? [{ value: 'team' as const, label: 'Não repete no time' }] : []),
    { value: 'all', label: 'Ninguém repete' },
    { value: 'none', label: 'Pode repetir' },
  ];

  const participants = players.filter((p) => !settings.excluded.includes(p.id));
  const missing = list ? participants.filter((p) => !findEntry(list.entries, p.name)) : [];

  const openList = (listId?: number, faltando?: string[]) =>
    router.push({
      pathname: '/sessao/[id]/personagens-lista',
      params: {
        id: String(sessionId),
        ...(listId !== undefined ? { listId: String(listId) } : {}),
        ...(faltando && faltando.length > 0 ? { faltando: faltando.join('\n') } : {}),
      },
    });

  const draw = () => {
    if (!list) return;
    if (participants.length === 0) return setError('Marque quem participa do sorteio.');
    // RF-16.4: quem não está na lista é sinalizado e o sorteio espera a lista.
    if (missing.length > 0)
      return setError(
        `Informe na lista os personagens de ${missing.map((p) => p.name).join(', ')}.`,
      );

    const teamOf = new Map<number, number>();
    if (rule === 'team' && lastDraw)
      lastDraw.teams.forEach((team, index) => team.forEach((m) => teamOf.set(m.playerId, index)));
    const groups = new Map<number, CharacterPlayer[]>();
    for (const player of participants) {
      // Quem ficou fora do sorteio de times forma um grupo à parte.
      const group = teamOf.get(player.id) ?? -1;
      groups.set(group, [
        ...(groups.get(group) ?? []),
        { playerId: player.id, characters: findEntry(list.entries, player.name)!.characters },
      ]);
    }
    const assignments = drawCharacters([...groups.values()], rule);
    const byId = new Map(assignments.map((a) => [a.playerId, a]));
    const results: CharacterDrawResult[] = participants.map((player) => ({
      playerId: player.id,
      name: player.name,
      character: byId.get(player.id)!.character,
      teamIndex: rule === 'team' ? (teamOf.get(player.id) ?? null) : null,
      repeated: byId.get(player.id)!.repeated,
    }));
    if (rule === 'team') results.sort((a, b) => (a.teamIndex ?? 99) - (b.teamIndex ?? 99));
    saveCharacterDraw(db, sessionId, list.name, results);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  // Resultado agrupado por time, quando foi sorteado por time.
  const resultGroups: { title: string | null; rows: CharacterDrawResult[] }[] = [];
  for (const row of result?.results ?? []) {
    const title =
      row.teamIndex == null
        ? result!.results.some((r) => r.teamIndex != null)
          ? 'Sem time'
          : null
        : teamName(row.teamIndex);
    const last = resultGroups[resultGroups.length - 1];
    if (last && last.title === title) last.rows.push(row);
    else resultGroups.push({ title, rows: [row] });
  }
  const repeatedCount = result?.results.filter((r) => r.repeated).length ?? 0;

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        {result && (
          <View
            style={[styles.card, { backgroundColor: theme.backgroundElement }]}
            accessibilityLabel="Personagens sorteados">
            <FieldLabel>{`Sorteio: ${result.listName}`}</FieldLabel>
            {resultGroups.map((group, index) => (
              <View key={index} style={styles.group}>
                {group.title && <ThemedText type="smallBold">{group.title}</ThemedText>}
                {group.rows.map((row) => (
                  <ThemedText
                    key={row.playerId}
                    style={styles.resultRow}
                    accessibilityLabel={`${row.name}: ${row.character}${row.repeated ? ', repetido' : ''}`}>
                    <InlinePlayerName name={row.name} color={colors[row.playerId]} />:{' '}
                    <ThemedText type="smallBold" style={styles.character}>
                      {row.character}
                    </ThemedText>
                    {row.repeated ? ' (repetido)' : ''}
                  </ThemedText>
                ))}
              </View>
            ))}
            {repeatedCount > 0 && (
              <Notice text="Não deu para evitar a repetição: os jogadores marcados não têm outro personagem livre." />
            )}
          </View>
        )}

        {lists.length === 0 || !list ? (
          <View style={styles.section}>
            <Notice text='Crie uma lista com os personagens de cada jogador, uma linha por jogador: "Nome; personagem1, personagem2".' />
            <PrimaryButton
              label="Nova lista"
              icon={ACTION_ICONS.criar}
              variant="secondary"
              onPress={() =>
                openList(
                  undefined,
                  players.map((p) => p.name),
                )
              }
            />
          </View>
        ) : (
          <>
            <View style={styles.section}>
              <ThemedText type="smallBold">Lista</ThemedText>
              <SegmentedControl
                options={lists.map((l) => ({ value: l.id, label: l.name }))}
                value={list.id}
                onChange={(listId) => update({ listId })}
                accessibilityLabel="Lista de personagens"
                wrap
              />
              <View style={styles.row}>
                <View style={styles.rowItem}>
                  <PrimaryButton
                    label="Editar lista"
                    icon="pencil-outline"
                    variant="secondary"
                    size="medium"
                    onPress={() => openList(list.id)}
                  />
                </View>
                <View style={styles.rowItem}>
                  <PrimaryButton
                    label="Nova lista"
                    icon={ACTION_ICONS.criar}
                    variant="secondary"
                    size="medium"
                    onPress={() =>
                      openList(
                        undefined,
                        players.map((p) => p.name),
                      )
                    }
                  />
                </View>
              </View>
            </View>

            <View style={styles.section}>
              <ThemedText type="smallBold">Repetição</ThemedText>
              <SegmentedControl
                options={ruleOptions}
                value={rule}
                onChange={(repeatRule) => update({ repeatRule })}
                accessibilityLabel="Repetição"
                wrap
              />
              {rule === 'team' && <Notice text="Usa os times do último sorteio de times." />}
            </View>

            <View style={styles.section}>
              <ThemedText type="smallBold">Quem participa</ThemedText>
              {players.map((player) => {
                const entry = findEntry(list.entries, player.name);
                const checked = !settings.excluded.includes(player.id);
                return (
                  <CheckboxRow
                    key={player.id}
                    label={`${player.name} · ${entry ? plural(entry.characters.length, 'personagem', 'personagens') : 'sem lista'}`}
                    markerColor={colors[player.id] ?? theme.textSecondary}
                    checked={checked}
                    onChange={(value) =>
                      update({
                        excluded: value
                          ? settings.excluded.filter((pid) => pid !== player.id)
                          : [...settings.excluded, player.id],
                      })
                    }
                  />
                );
              })}
              {missing.length > 0 && (
                <>
                  <Notice
                    accessibilityLabel={`Sem personagens na lista: ${missing.map((p) => p.name).join(', ')}. Informe na lista ou desmarque.`}
                    text={
                      <>
                        Sem personagens na lista:{' '}
                        <InlinePlayerNames
                          names={missing.map((p) => ({ name: p.name, color: colors[p.id] }))}
                        />
                        . Informe na lista ou desmarque.
                      </>
                    }
                  />
                  <PrimaryButton
                    label="Informar na lista"
                    icon="pencil-outline"
                    variant="secondary"
                    size="medium"
                    onPress={() =>
                      openList(
                        list.id,
                        missing.map((p) => p.name),
                      )
                    }
                  />
                </>
              )}
            </View>
          </>
        )}
      </ScrollView>

      {list && (
        <ScreenFooter>
          {error && (
            <ThemedText type="small" style={{ color: theme.danger }} accessibilityRole="alert">
              {error}
            </ThemedText>
          )}
          <PrimaryButton
            label={result ? 'Sortear de novo' : 'Sortear personagens'}
            icon="shuffle-variant"
            onPress={draw}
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
    gap: Spacing.five,
  },
  section: {
    gap: Spacing.two,
  },
  card: {
    padding: Spacing.three,
    borderRadius: 12,
    gap: Spacing.three,
  },
  group: {
    gap: Spacing.one,
  },
  resultRow: {
    fontSize: 20,
  },
  character: {
    fontSize: 20,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  rowItem: {
    flex: 1,
    minWidth: 140,
  },
});
