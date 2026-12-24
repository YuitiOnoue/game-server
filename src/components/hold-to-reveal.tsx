import { useRef, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useHideSecret } from '@/hooks/use-hide-secret';

type HoldToRevealProps = {
  visible: boolean;
  /** `true` ao segurar, `false` ao soltar, sair da tela ou minimizar o app. */
  onChange: (visible: boolean) => void;
  /** Nome lido pelo leitor de tela com o segredo escondido. */
  hiddenLabel: string;
  /** Nome lido com o segredo à vista; se o segredo fica aqui dentro, inclua-o. */
  visibleLabel: string;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * "Segure para ver": o segredo só aparece enquanto o dedo segura esta área. Quem usa decide o
 * que mostrar em cada estado, aqui dentro ou em outra parte da tela.
 */
export function HoldToReveal({
  visible,
  onChange,
  hiddenLabel,
  visibleLabel,
  style,
  contentStyle,
  children,
}: HoldToRevealProps) {
  // Toque de dedo em andamento: o "toque" que vem depois de soltar não alterna.
  const holding = useRef(false);
  useHideSecret(() => onChange(false));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={visible ? visibleLabel : hiddenLabel}
      accessibilityHint={
        visible
          ? 'Toque duas vezes para esconder.'
          : 'Aparece enquanto você segura. Com leitor de tela, toque duas vezes.'
      }
      // Leitor de tela não segura: no app, o toque duplo chega como "activate" e alterna.
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'activate') onChange(!visible);
      }}
      onPressIn={() => {
        holding.current = true;
        onChange(true);
      }}
      onPressOut={() => onChange(false)}
      // Na web, o leitor de tela manda só o clique, sem dedo antes: alterna.
      onPress={() => {
        if (holding.current) holding.current = false;
        else onChange(!visible);
      }}
      // Com onLongPress, a versão web bloqueia o menu de contexto do toque longo e não cancela
      // o toque por causa dele. Depois de um toque longo não vem onPress, então zera aqui.
      onLongPress={() => {
        holding.current = false;
      }}
      style={[styles.area, style]}>
      {/* O conteúdo não recebe toques: o dedo fica sempre na área, mesmo se o texto trocar. */}
      <View style={[styles.content, contentStyle]}>{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  area: {
    ...(Platform.OS === 'web' &&
      ({
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
        touchAction: 'none',
      } as object)),
  },
  content: {
    pointerEvents: 'none',
  },
});
