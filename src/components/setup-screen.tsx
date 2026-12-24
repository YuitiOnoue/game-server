import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { ScreenFooter } from '@/components/screen-footer';
import { ScreenContent, Spacing } from '@/constants/theme';

type Slot = Dispatch<SetStateAction<ReactNode>>;

const FooterSlot = createContext<Slot | null>(null);
const CoverSlot = createContext<Slot | null>(null);

/**
 * Tela de configurar um jogo, com a ação no rodapé fixo. A configuração vem em `children` e põe o
 * próprio botão no rodapé com `SetupFooter`, para a Partida offline e a online trocarem de jogo sem
 * recriar o que fica acima (`header`), nem perder a rolagem e o foco do leitor de tela.
 */
export function SetupScreen({
  header,
  footer,
  children,
}: {
  header?: ReactNode;
  /** Ação que toma o lugar da ação do jogo, como abrir a sala. */
  footer?: ReactNode;
  children: ReactNode;
}) {
  const [slot, setSlot] = useState<ReactNode>(null);
  const [cover, setCover] = useState<ReactNode>(null);
  const action = footer || slot;
  return (
    <>
      {cover}
      <View style={[styles.fill, !!cover && styles.hidden]}>
        <KeyboardAvoidingScreen>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {header}
            <FooterSlot value={setSlot}>
              <CoverSlot value={setCover}>{children}</CoverSlot>
            </FooterSlot>
          </ScrollView>
          {action && <ScreenFooter>{action}</ScreenFooter>}
        </KeyboardAvoidingScreen>
      </View>
    </>
  );
}

function useSlot(slot: Slot | null, content: ReactNode) {
  useLayoutEffect(() => slot?.(content), [slot, content]);
  useLayoutEffect(() => () => slot?.(null), [slot]);
}

/** Ação do jogo, no rodapé da `SetupScreen`. */
export function SetupFooter({ children }: { children: ReactNode }) {
  useSlot(useContext(FooterSlot), children);
  return null;
}

/** Etapa de tela cheia, como escrever as palavras em segredo, sem desmontar a configuração. */
export function SetupCover({ children }: { children: ReactNode }) {
  useSlot(useContext(CoverSlot), children);
  return null;
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  hidden: {
    display: 'none',
  },
  content: {
    ...ScreenContent,
    gap: Spacing.three,
  },
});
