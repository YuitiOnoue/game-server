import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { KeepAwake } from '@/components/keep-awake';
import { Notice } from '@/components/notice';
import { PassarHost } from '@/components/online/passar-host';
import { InlinePlayerName } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { QrCode } from '@/components/qr-code';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { linkConvite } from '@/constants/online';
import { ScreenContent, Spacing } from '@/constants/theme';
import { players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import {
  aparelhoDe,
  escolhendo,
  faltaNaSala,
  situacao,
  type SituacaoJogador,
} from '@/domain/online/lobby';
import { usePlayerColorSlots, usePlayerPalette } from '@/hooks/use-player-colors';
import { useSalaHost } from '@/hooks/use-sala-host';
import { useTheme } from '@/hooks/use-theme';
import {
  salaHost,
  type ConexaoSala,
  type HostPassado,
  type MotivoFechada,
} from '@/utils/sala-host';

const MOTIVOS: Record<MotivoFechada, string> = {
  indisponivel:
    'Não deu para abrir a sala. Confira a internet e tente de novo; se continuar, a sala online pode estar indisponível hoje.',
  encerrada: 'A sala foi encerrada. Abra uma sala nova para jogar online.',
  'em-outro-lugar': 'A sala foi aberta em outro aparelho e fechou aqui.',
};

const CONEXOES: Record<ConexaoSala, string> = {
  conectando: 'Conectando…',
  conectada: 'Sala aberta.',
  reconectando: 'Sem conexão com a sala. Tentando de novo…',
};

const SITUACOES: Record<SituacaoJogador, string> = {
  conectado: 'Conectado',
  caiu: 'Caiu',
  'sem-aparelho': 'Sem aparelho',
};

/** RF-14.15: o link da sala com o nome de quem passou o host, para entrar sem escolher. */
const linkComNome = ({ codigo, nome }: HostPassado) =>
  `${linkConvite(codigo)}?nome=${encodeURIComponent(nome)}`;

/**
 * Sala online do host (RF-14.2, RF-14.4, RF-14.6, RF-14.10): abrir a sala, mostrar o código e o
 * QR code, ver quem está conectado, desligar um aparelho, ir escolher o jogo e fechar a sala.
 * Template T2.
 */
export default function SalaOnlineScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const slots = usePlayerColorSlots(sessionId);
  const colorAt = usePlayerPalette();
  const sala = useSalaHost();
  const [hostId, escolher] = useState<number>();
  const [confirmar, setConfirmar] = useState(false);

  const rows = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const jogadores = useMemo(
    () => rows.map((p) => ({ id: p.id, name: p.name, cor: slots[p.id] })),
    [rows, slots],
  );
  useEffect(
    () => salaHost.definirJogadores(sessionId, jogadores),
    [sessionId, jogadores, sala.fase],
  );

  // RF-14.15: na web, a mesma aba vira o convidado; no app instalado, o botão abre o navegador.
  const focada = useIsFocused();
  const passado =
    sala.fase === 'fechada' && sala.sessionId === sessionId ? sala.passado : undefined;
  useEffect(() => {
    if (!passado || !focada || Platform.OS !== 'web') return;
    // Página nova: a rota do convidado não monta o banco de que esta tela precisa.
    window.location.replace(linkComNome(passado));
  }, [passado, focada]);

  const outraSessao = sala.fase !== 'fechada' && sala.sessionId !== sessionId;
  const aberta = sala.fase === 'aberta' && !outraSessao ? sala : null;
  const falta = aberta
    ? faltaNaSala(
        aberta,
        jogadores.map((j) => j.id),
      )
    : null;
  const fecharSala = (
    <PrimaryButton
      icon={ACTION_ICONS.cancelar}
      label="Fechar sala"
      variant="danger"
      onPress={() => setConfirmar(true)}
    />
  );
  const motivo =
    sala.fase === 'fechada' && sala.sessionId === sessionId && sala.motivo
      ? MOTIVOS[sala.motivo]
      : null;

  return (
    <ThemedView style={styles.container}>
      {aberta && <KeepAwake />}
      <ScrollView contentContainerStyle={styles.content}>
        {outraSessao && <Notice text="A sala online está aberta em outra sessão." />}

        {passado && (
          <>
            <Notice tone="success" text={`${passado.novoHost} agora é o host da sala.`} />
            <PrimaryButton
              size="medium"
              variant="secondary"
              icon={ACTION_ICONS.salaOnline}
              label="Entrar como convidado"
              onPress={() => Linking.openURL(linkComNome(passado))}
            />
          </>
        )}
        {!aberta && !outraSessao && (
          <>
            <ThemedText>
              Cada jogador pode usar o próprio celular para ver os segredos e votar. Os convidados
              entram pelo navegador com o QR code ou o código, escolhem o próprio nome na lista ou
              digitam um nome novo.
            </ThemedText>
            <ThemedText themeColor="textSecondary">
              Precisa de internet em todos os aparelhos. Quem ficar sem aparelho continua jogando
              neste celular.
            </ThemedText>
            <SegmentedControl<number>
              label="Quem é você?"
              accessibilityLabel="Quem é você?"
              wrap
              options={jogadores.map((j) => ({
                value: j.id,
                label: j.name,
                markerColor: j.cor === undefined ? undefined : colorAt(j.cor),
              }))}
              value={hostId}
              onChange={(id) => {
                if (sala.fase === 'fechada') escolher(id);
              }}
            />
            <ThemedText themeColor="textSecondary">
              Você fica com esse nome até fechar a sala.
            </ThemedText>
            {motivo && (
              <ThemedText style={{ color: theme.danger }} accessibilityRole="alert">
                {motivo}
              </ThemedText>
            )}
          </>
        )}

        {aberta && (
          <>
            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="small" themeColor="textSecondary">
                Código da sala
              </ThemedText>
              <ThemedText
                type="title"
                style={styles.codigo}
                accessibilityLabel={`Código da sala: ${aberta.codigo.split('').join(' ')}`}>
                {aberta.codigo}
              </ThemedText>
              <QrCode
                value={linkConvite(aberta.codigo)}
                size={220}
                accessibilityLabel="QR code para entrar na sala"
              />
              <LinkConvite link={linkConvite(aberta.codigo)} />
            </View>
            <ThemedText
              type="small"
              themeColor="textSecondary"
              accessibilityRole={aberta.conexao === 'reconectando' ? 'alert' : undefined}>
              {CONEXOES[aberta.conexao]}
            </ThemedText>

            <ThemedText type="smallBold">Jogadores</ThemedText>
            {jogadores.map((jogador) => {
              const estado = situacao(aberta.lobby, jogador.id);
              const descricao = aberta.hostId === jogador.id ? 'Você (host)' : SITUACOES[estado];
              const aparelho = aparelhoDe(aberta.lobby, jogador.id);
              return (
                <View
                  key={jogador.id}
                  style={[styles.linha, { borderBottomColor: theme.border }]}
                  accessibilityLabel={`${jogador.name}: ${descricao}`}>
                  <View style={styles.nome}>
                    <ThemedText>
                      <InlinePlayerName
                        name={jogador.name}
                        color={jogador.cor === undefined ? undefined : colorAt(jogador.cor)}
                      />
                    </ThemedText>
                    <ThemedText
                      type="small"
                      style={{
                        color:
                          estado === 'conectado'
                            ? theme.success
                            : estado === 'caiu'
                              ? theme.danger
                              : theme.textSecondary,
                      }}>
                      {descricao}
                    </ThemedText>
                  </View>
                  {aparelho && (
                    <PrimaryButton
                      size="medium"
                      variant="secondary"
                      icon="link-variant-off"
                      label="Desligar"
                      accessibilityLabel={`Desligar o aparelho de ${jogador.name}`}
                      onPress={() => salaHost.desligar(aparelho)}
                    />
                  )}
                </View>
              );
            })}
            {escolhendo(aberta.lobby) > 0 && (
              <Notice
                text={
                  escolhendo(aberta.lobby) === 1
                    ? '1 aparelho escolhendo o nome.'
                    : `${escolhendo(aberta.lobby)} aparelhos escolhendo o nome.`
                }
              />
            )}
            <PassarHost sala={aberta} jogadores={jogadores} />
            {fecharSala}
          </>
        )}
      </ScrollView>

      <ScreenFooter>
        {aberta ? (
          <>
            {falta === 'convidado' && <Notice text="Espere alguém entrar." />}
            <PrimaryButton
              icon={ACTION_ICONS.comecar}
              label="Escolher o jogo"
              disabled={falta !== null}
              onPress={() =>
                // Volta à Partida online se ela abriu a sala; senão, toma o lugar desta tela.
                router.dismissTo({
                  pathname: '/sessao/[id]/partida-nova',
                  params: { id: String(sessionId), modo: 'online' },
                })
              }
            />
          </>
        ) : outraSessao ? (
          fecharSala
        ) : (
          <PrimaryButton
            icon={ACTION_ICONS.salaOnline}
            label={sala.fase === 'abrindo' ? 'Abrindo a sala…' : 'Abrir sala'}
            disabled={sala.fase === 'abrindo' || !jogadores.some((j) => j.id === hostId)}
            onPress={async () => {
              if (
                hostId !== undefined &&
                (await salaHost.abrir(db, sessionId, jogadores, hostId))
              ) {
                escolher(undefined);
              }
            }}
          />
        )}
      </ScreenFooter>

      <ConfirmDialog
        visible={confirmar}
        title="Fechar a sala?"
        tone="danger"
        message="Os convidados veem “Sala encerrada”. Para jogar online de novo, abra uma sala nova, com outro código."
        confirmLabel="Fechar"
        onConfirm={() => {
          setConfirmar(false);
          salaHost.fechar();
        }}
        onCancel={() => setConfirmar(false)}
      />
    </ThemedView>
  );
}

type Copia = 'copiado' | 'falhou';

const COPIAS: Record<Copia, string> = {
  copiado: 'Link copiado',
  falhou: 'Não deu para copiar. Selecione o link e copie à mão.',
};

/**
 * Link de convite embaixo do QR code (RF-14.2): tocar copia o link para a área de transferência,
 * pronto para colar numa mensagem, e mostra "Link copiado" por alguns segundos.
 */
function LinkConvite({ link }: { link: string }) {
  const theme = useTheme();
  const [copia, setCopia] = useState<Copia>();
  const limpar = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(limpar.current), []);

  const copiar = async () => {
    let ok = false;
    try {
      ok = (await Clipboard.setStringAsync(link)) !== false;
    } catch {
      ok = false;
    }
    setCopia(ok ? 'copiado' : 'falhou');
    clearTimeout(limpar.current);
    limpar.current = setTimeout(() => setCopia(undefined), 3000);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Copiar o link: ${link}`}
        onPress={copiar}
        style={({ pressed }) => [styles.link, pressed && styles.pressionado]}>
        <MaterialCommunityIcons
          name={ACTION_ICONS.copiar}
          size={20}
          color={theme.text}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        />
        <ThemedText type="small" style={[styles.center, styles.linkTexto]}>
          {link}
        </ThemedText>
      </Pressable>
      <ThemedText
        type="small"
        themeColor={copia === 'falhou' ? 'danger' : 'textSecondary'}
        accessibilityLiveRegion="polite"
        accessibilityRole={copia ? 'alert' : undefined}
        style={styles.center}>
        {copia ? COPIAS[copia] : 'Toque no link para copiar.'}
      </ThemedText>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.three,
    paddingBottom: Spacing.four,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
    alignItems: 'center',
  },
  codigo: {
    letterSpacing: 6,
  },
  center: {
    textAlign: 'center',
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  nome: {
    flex: 1,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: 48,
    paddingHorizontal: Spacing.two,
  },
  linkTexto: {
    flexShrink: 1,
    textDecorationLine: 'underline',
  },
  pressionado: {
    opacity: 0.6,
  },
});
