import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useDatabase } from "@/components/database-provider";
import { IconButton } from "@/components/icon-button";
import { PrimaryButton } from "@/components/primary-button";
import { Stepper } from "@/components/stepper";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import {
  getDiceSelection,
  saveDiceSelection,
  saveRoll,
} from "@/db/dice-repository";
import {
  describeSelection,
  MAX_DICE_PER_TYPE,
  PLAYERS_DIE_KEY,
  rollDice,
  sanitizeSelection,
  selectedDiceCount,
  type DiceSelection,
  type DieType,
} from "@/domain/dice";
import { useSessionDice } from "@/hooks/use-session-dice";
import { useTheme } from "@/hooks/use-theme";

/** Subtítulo de cada opção: faixa dos dados padrão ou as faces do personalizado. */
function describeDie(die: DieType): string {
  if (die.key === "coin") return "Cara ou coroa";
  if (die.key === PLAYERS_DIE_KEY)
    return `Sorteia um jogador: ${die.faces.join(", ")}`;
  if (!die.key.startsWith("custom:")) return `1 a ${die.faces.length}`;
  return `${die.faces.length} faces: ${die.faces.join(", ")}`;
}

/** Tela única de dados e moeda (RF-06.9). */
export default function DiceScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const params = { id: String(sessionId) };

  const dice = useSessionDice(db, sessionId);

  // A seleção fica salva na sessão e continua escolhida ao voltar do resultado.
  const [rawSelection, setRawSelection] = useState<DiceSelection>(() =>
    getDiceSelection(db, sessionId),
  );
  const selection = sanitizeSelection(rawSelection, dice);
  const count = selectedDiceCount(selection);

  useEffect(() => {
    saveDiceSelection(db, sessionId, rawSelection);
  }, [db, sessionId, rawSelection]);

  const setCount = (key: string, value: number) =>
    setRawSelection(sanitizeSelection({ ...selection, [key]: value }, dice));

  const play = () => {
    const rollId = saveRoll(db, sessionId, rollDice(selection, dice));
    router.push({
      pathname: "/sessao/[id]/jogada",
      params: { ...params, rollId },
    });
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {dice.map((die) => {
          const isCustom = die.key.startsWith("custom:");
          return (
            <View
              key={die.key}
              style={[styles.row, { backgroundColor: theme.backgroundElement }]}
            >
              <View style={styles.info}>
                <View style={styles.titleRow}>
                  <ThemedText
                    type="subtitle"
                    style={styles.label}
                    numberOfLines={1}
                  >
                    {die.label}
                  </ThemedText>
                  {isCustom && (
                    <IconButton
                      icon="✎"
                      accessibilityLabel={`Editar dado ${die.label}`}
                      onPress={() =>
                        router.push({
                          pathname: "/sessao/[id]/dado",
                          params: {
                            ...params,
                            dieId: die.key.slice("custom:".length),
                          },
                        })
                      }
                    />
                  )}
                </View>
                <ThemedText
                  type="small"
                  themeColor="textSecondary"
                  numberOfLines={2}
                >
                  {describeDie(die)}
                </ThemedText>
              </View>
              <Stepper
                value={selection[die.key] ?? 0}
                min={0}
                max={MAX_DICE_PER_TYPE}
                onChange={(value) => setCount(die.key, value)}
                label={`quantidade de ${die.label}`}
              />
            </View>
          );
        })}

        <View style={styles.actions}>
          <PrimaryButton
            label="Adicionar dado personalizado"
            variant="secondary"
            onPress={() =>
              router.push({ pathname: "/sessao/[id]/dado", params })
            }
          />
          <PrimaryButton
            label="Histórico de jogadas"
            variant="secondary"
            onPress={() =>
              router.push({ pathname: "/sessao/[id]/historico", params })
            }
          />
        </View>
      </ScrollView>

      <SafeAreaView
        edges={["bottom"]}
        style={[styles.footer, { borderColor: theme.border }]}
      >
        <View style={styles.summaryRow}>
          <ThemedText
            themeColor="textSecondary"
            style={styles.summary}
            numberOfLines={2}
          >
            {count === 0
              ? "Escolha os dados com + e −."
              : describeSelection(selection, dice)}
          </ThemedText>
          {count > 0 && (
            <PrimaryButton
              label="Zerar"
              variant="secondary"
              size="medium"
              onPress={() => setRawSelection({})}
            />
          )}
        </View>
        <PrimaryButton label="Jogar" disabled={count === 0} onPress={play} />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    width: "100%",
    maxWidth: MaxContentWidth,
    alignSelf: "center",
    padding: Spacing.four,
    gap: Spacing.two,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: 12,
    minHeight: 72,
  },
  info: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  label: {
    flexShrink: 1,
    fontSize: 24,
    lineHeight: 30,
  },
  actions: {
    marginTop: Spacing.three,
    gap: Spacing.three,
  },
  footer: {
    width: "100%",
    maxWidth: MaxContentWidth,
    alignSelf: "center",
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    gap: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
    minHeight: 44,
  },
  summary: {
    flex: 1,
  },
});
