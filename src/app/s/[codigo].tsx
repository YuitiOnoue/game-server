import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { HeaderIconButton } from '@/components/header-icon-button';
import { KeepAwake } from '@/components/keep-awake';
import { Notice } from '@/components/notice';
import { CampainhaConfig } from '@/components/online/campainha-config';
import { CampainhaOnline } from '@/components/online/campainha-online';
import { ConviteHost } from '@/components/online/convite-host';
import { ComoSeJoga, JogoEscolhido } from '@/components/online/como-se-joga';
import { DonoDoAparelho } from '@/components/online/nome-convidado';
import { ImpostorConvidado } from '@/components/online/impostor-convidado';
import { ImpostorPlacar } from '@/components/online/impostor-placar';
import { TextField } from '@/components/text-field';
import { MAX_PLAYER_NAME_LENGTH } from '@/domain/session';
import { PrimaryButton } from '@/components/primary-button';
import { usePlayerPalette } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';
import { PhrasePearls } from '@/components/online/phrase-pearls';
import { SharedScore } from '@/components/online/shared-score';
import { EditarNome } from '@/components/online/editar-nome';
import {
  PalavrasConvidado,
  PalavrasEscrever,
  PalavrasEspera,
} from '@/components/online/palavras-convidado';
import { PhraseTurn } from '@/components/online/phrase-turn';
import { Top5Turn } from '@/components/online/top5-turn';
import { MostLikelyGuest } from '@/components/online/most-likely-guest';
import {
  DadosConvidado,
  PersonagensConvidado,
  RoletaConvidado,
  TimesConvidado,
  UltimoSorteio,
} from '@/components/online/ferramentas-convidado';
import { OrdemSecretaConvidado } from '@/components/online/ordem-secreta-convidado';
import { FuncoesConvidado } from '@/components/online/funcoes-convidado';
import { ProibidaEscrever, ProibidaTurn } from '@/components/online/proibida-turn';
import { QseConvidado, QseRodape } from '@/components/online/qse-convidado';
import { StopConvidado } from '@/components/online/stop-convidado';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WebUpdateBanner } from '@/components/web-update-banner';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { mensagemCampainha } from '@/domain/online/campainha';
import type { GuidedGame } from '@/domain/game-guides';
import { textosDaEspera, type Andamento } from '@/domain/online/espera';
import { jogoDaTela } from '@/domain/online/jogo-da-tela';
import type { DonoDaTela, TelaConvidado } from '@/domain/online/lobby';
import { phraseMessage } from '@/domain/online/adivinhe-a-frase';
import { top5Message } from '@/domain/online/meu-top-5';
import { mensagemGirar, mensagemRolar } from '@/domain/online/ferramentas';
import { continuaSemHost, podeJogarSemHost } from '@/domain/online/jogada';
import { mensagemPalavras, mensagemProibida } from '@/domain/online/palavra-proibida';
import { mensagemStop } from '@/domain/online/stop';
import { mensagemEscritas, mensagemProxima } from '@/domain/online/palavras';
import { normalizarCodigo } from '@/domain/online/protocolo';
import type { TimerAlert } from '@/domain/timer';
import { UPDATE_BLOCKED_MESSAGE } from '@/domain/web-update';
import { useSalaConvidado } from '@/hooks/use-sala-convidado';
import {
  applyWebUpdate,
  checkWebUpdate,
  useGuestWebUpdate,
  useWebUpdateApplying,
  useWebUpdateBlocked,
  useWebUpdateCheckStatus,
  useWebUpdateProtection,
  useWebUpdateTyping,
} from '@/hooks/use-web-app';
import type { EstadoConvidado, SalaConvidado, FimConvidado } from '@/utils/sala-convidado';

const FINS: Record<FimConvidado, { titulo: string; texto: string }> = {
  encerrada: {
    titulo: 'Sala encerrada',
    texto: 'O host fechou a sala. Para jogar de novo, peça o código da sala nova.',
  },
  'nao-existe': {
    titulo: 'Sala não encontrada',
    texto: 'Confira o código com o host. A sala pode ter sido fechada.',
  },
  desligado: {
    titulo: 'Aparelho desconectado',
    texto: 'O host desconectou este aparelho da sala.',
  },
  'outra-aba': {
    titulo: 'Sala aberta em outra aba',
    texto: 'Este navegador entrou na sala em outra aba ou janela.',
  },
  cheia: { titulo: 'Sala cheia', texto: 'A sala já tem o máximo de aparelhos.' },
  saiu: {
    titulo: 'Você saiu da sala',
    texto: 'Para voltar, digite o código, abra o link da sala ou leia o QR code.',
  },
};

/** RF-14.4: volta ao campo do código, sem empilhar outra tela se a pessoa já veio dele. */
const DIGITAR_CODIGO = { label: 'Digitar o código', onPress: () => router.dismissTo('/s') };

/**
 * Página do convidado no modo online (RF-14.3, RF-14.4, RF-14.9, RF-14.14): escolher um nome
 * livre da sessão ou digitar um novo e esperar os segredos e a votação. Não abre o banco do navegador.
 */
export default function ConvidadoScreen() {
  const params = useLocalSearchParams<{ codigo: string; nome?: string }>();
  const codigo = normalizarCodigo(params.codigo ?? '');
  if (!codigo) {
    return (
      <Fim
        titulo="Código inválido"
        texto="O código tem 5 caracteres. Confira as letras e os números com o host."
        acao={DIGITAR_CODIGO}
      />
    );
  }
  return <Convidado key={codigo} codigo={codigo} nome={params.nome} />;
}

function Convidado({ codigo, nome }: { codigo: string; nome?: string }) {
  const { estado, sala, entrarDeNovo } = useSalaConvidado(codigo);
  useEntrarComo(nome, estado, sala);
  const versaoNova = useGuestWebUpdate(estado.fase === 'desatualizado', estado);
  const [confirmarSaida, setConfirmarSaida] = useState(false);
  const typing = useWebUpdateTyping();
  const safeUpdate = podeAvisarAtualizacao(estado) && !confirmarSaida && !typing;
  useWebUpdateProtection(!safeUpdate && estado.fase !== 'desatualizado' && estado.fase !== 'fim');
  const blockedUpdate = useWebUpdateBlocked();
  const applyingUpdate = useWebUpdateApplying();
  const updateStatus = useWebUpdateCheckStatus();
  const updateBusy = applyingUpdate || updateStatus === 'checking' || updateStatus === 'preparing';
  // RF-19.7: vale enquanto a página estiver aberta. O convidado não tem banco para guardar.
  const [alerta, setAlerta] = useState<TimerAlert>({ sound: false, vibrate: true });
  const [configurando, setConfigurando] = useState(false);
  const naCampainha = estado.fase === 'tela' && estado.tela.tela === 'campainha';
  // Se a campainha sai da tela com a janela aberta, ela não pode reaparecer na próxima.
  if (configurando && !naCampainha) setConfigurando(false);
  // Continua disponível se o host sair ou a rede cair: os pontos já estão neste aparelho.
  const placar =
    'tela' in estado && estado.tela?.tela === 'impostor-placar' ? estado.tela.scores : null;
  const [vendoPlacar, setVendoPlacar] = useState(false);
  if (vendoPlacar && !placar) setVendoPlacar(false);

  if (estado.fase === 'fim') {
    const fim = FINS[estado.motivo];
    const podeVoltar = estado.motivo === 'desligado' || estado.motivo === 'outra-aba';
    return (
      <Fim
        titulo={fim.titulo}
        texto={fim.texto}
        saiu={estado.motivo === 'saiu'}
        acao={
          podeVoltar
            ? {
                label: estado.motivo === 'outra-aba' ? 'Usar aqui' : 'Entrar de novo',
                onPress: entrarDeNovo,
              }
            : estado.motivo === 'cheia'
              ? undefined
              : DIGITAR_CODIGO
        }
      />
    );
  }

  // RF-14.9: sem o host ou sem rede, o jogo continua na tela com o que a pessoa estava fazendo.
  const jogo = 'tela' in estado && estado.tela && continuaSemHost(estado.tela) ? estado.tela : null;
  const tela = estado.fase === 'tela' ? estado.tela : jogo;
  const aviso = textoDoAviso(estado, jogo);
  const dono = 'dono' in estado ? estado.dono : null;
  const comoSeJoga = tela && jogoDaTela(tela);
  const avisoDeVersao = versaoNova && safeUpdate;
  const nomeDoDono = dono && <DonoDoAparelho nome={dono.nome} slot={dono.cor} />;

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          title: `Sala ${codigo}`,
          headerBackVisible: false,
          headerLeft: () =>
            estado.fase === 'saindo' ? null : (
              <HeaderIconButton
                edge="left"
                icon={ACTION_ICONS.voltarAoMenu}
                accessibilityLabel="Sair da sala"
                onPress={() => setConfirmarSaida(true)}
              />
            ),
          headerRight: naCampainha
            ? () => (
                <HeaderIconButton
                  edge="right"
                  icon={ACTION_ICONS.configurar}
                  accessibilityLabel="Configurar campainha"
                  onPress={() => setConfigurando(true)}
                />
              )
            : placar
              ? () => (
                  <HeaderIconButton
                    edge="right"
                    icon={ACTION_ICONS.vitoria}
                    accessibilityLabel="Ver placar do Impostor"
                    onPress={() => setVendoPlacar(true)}
                  />
                )
              : undefined,
        }}
      />
      <KeepAwake />
      {aviso && (
        <View style={styles.aviso} accessibilityRole="alert">
          <Notice text={aviso} />
        </View>
      )}
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {comoSeJoga ? (
          <ComoSeJoga key={comoSeJoga} jogo={comoSeJoga}>
            {nomeDoDono}
          </ComoSeJoga>
        ) : (
          nomeDoDono
        )}
        {estado.fase === 'conectando' && <Carregando texto="Entrando na sala…" />}
        {estado.fase === 'sem-conexao' && !jogo && (
          <Carregando texto="Sem conexão. Tentando de novo…" alerta />
        )}
        {estado.fase === 'desatualizado' && <Desatualizado versaoNova={versaoNova} />}
        {avisoDeVersao && (
          <View style={styles.aviso}>
            <Notice text="Nova versão disponível." />
            {blockedUpdate && <Notice text={UPDATE_BLOCKED_MESSAGE} />}
            <PrimaryButton
              label="Atualizar"
              icon={ACTION_ICONS.atualizar}
              disabled={updateBusy}
              onPress={applyWebUpdate}
            />
          </View>
        )}
        {estado.fase === 'saindo' && (
          <Carregando texto="Mantenha esta página aberta até a saída ser confirmada." alerta />
        )}
        {estado.fase === 'aguardando-host' && !jogo && (
          <Carregando texto="Aguardando o host" alerta />
        )}
        {tela && (
          <Tela
            tela={tela}
            dono={dono}
            sala={sala}
            codigo={codigo}
            alerta={alerta}
            conectado={estado.fase === 'tela'}
          />
        )}
      </ScrollView>
      {tela?.tela === 'quem-sou-eu' && (
        <QseRodape tela={tela} enviar={(dados) => sala.jogar(dados)} />
      )}
      <ConfirmDialog
        visible={confirmarSaida}
        title="Sair da sala?"
        message="Para entrar de novo, você vai precisar abrir o link da sala, ler o QR code ou digitar o código."
        confirmLabel="Sair"
        onConfirm={() => {
          setConfirmarSaida(false);
          sala.sair();
        }}
        onCancel={() => setConfirmarSaida(false)}
      />
      <CampainhaConfig
        visible={configurando && naCampainha}
        alerta={alerta}
        mudar={(opcao, ligada) => setAlerta((atual) => ({ ...atual, [opcao]: ligada }))}
        fechar={() => setConfigurando(false)}
      />
      <ImpostorPlacar
        visible={vendoPlacar && !!placar}
        scores={placar ?? []}
        fechar={() => setVendoPlacar(false)}
      />
      {avisoDeVersao && <WebUpdateBanner onUpdate={applyWebUpdate} />}
    </ThemedView>
  );
}

/** RF-15.8: escolha de nome e espera sem partida nem jogada pendente. */
function podeAvisarAtualizacao(estado: EstadoConvidado): boolean {
  return (
    estado.fase === 'tela' &&
    !estado.guardada &&
    (estado.tela.tela === 'nome' ||
      (estado.tela.tela === 'espera' && !estado.tela.jogo && !estado.tela.andamento))
  );
}

/** RF-14.18: o host abriu um jogo ou ferramenta que esta versão da página não conhece. */
function Desatualizado({ versaoNova }: { versaoNova: boolean }) {
  useEffect(checkWebUpdate, []);
  const blocked = useWebUpdateBlocked();
  const applying = useWebUpdateApplying();
  const status = useWebUpdateCheckStatus();
  return (
    <View accessibilityRole="alert" style={styles.desatualizado}>
      <ThemedText type="subtitle">Esta página está desatualizada</ThemedText>
      <ThemedText>
        {versaoNova
          ? 'Atualize para ver o que o host abriu.'
          : 'Ela se atualiza sozinha quando a versão nova chegar. Se demorar, feche todas as abas do app neste navegador e abra o link da sala de novo.'}
      </ThemedText>
      {blocked && <Notice text={UPDATE_BLOCKED_MESSAGE} />}
      {versaoNova && (
        <PrimaryButton
          label="Atualizar"
          icon={ACTION_ICONS.atualizar}
          disabled={applying || status === 'checking' || status === 'preparing'}
          onPress={applyWebUpdate}
        />
      )}
    </View>
  );
}

/** RF-14.9: aviso acima do jogo enquanto a jogada não tem como chegar ao host. */
function textoDoAviso(estado: EstadoConvidado, jogo: TelaConvidado | null): string | null {
  if (!jogo || !('guardada' in estado)) return null;
  const { fase, guardada } = estado;
  if (fase === 'tela') {
    return guardada
      ? 'Sua jogada está guardada. Mantenha a página aberta até o host receber.'
      : null;
  }
  const motivo =
    fase === 'sem-conexao' ? 'Sem conexão. Tentando de novo…' : 'Aguardando o host voltar.';
  if (guardada) return `${motivo} Sua jogada está guardada. Mantenha esta página aberta.`;
  return podeJogarSemHost(jogo)
    ? `${motivo} Pode jogar. A jogada fica guardada até o reenvio.`
    : motivo;
}

/** RF-14.15: quem acabou de passar o host entra uma vez com o próprio nome, sem escolher. */
function useEntrarComo(nome: string | undefined, estado: EstadoConvidado, sala: SalaConvidado) {
  const usado = useRef(false);
  useEffect(() => {
    if (!nome || usado.current || estado.fase !== 'tela') return;
    usado.current = true;
    if (estado.tela.tela !== 'nome') return;
    const jogador = estado.tela.jogadores.find((j) => j.name === nome);
    if (jogador) sala.enviar({ acao: 'sou', jogador: jogador.id });
  }, [nome, estado, sala]);
}

function Tela({
  tela,
  dono,
  sala,
  codigo,
  alerta,
  conectado,
}: {
  tela: TelaConvidado;
  dono: DonoDaTela | null;
  sala: SalaConvidado;
  codigo: string;
  alerta: TimerAlert;
  conectado: boolean;
}) {
  if (tela.tela === 'nome') return <Entrada tela={tela} sala={sala} />;
  if (tela.tela === 'campainha') {
    return (
      <CampainhaOnline
        tela={tela}
        alerta={alerta}
        apertar={() => sala.enviar(mensagemCampainha(tela.rodada))}
      />
    );
  }
  if (tela.tela === 'adivinhe-a-frase') {
    return <PhraseTurn view={tela} send={(action) => sala.jogar(phraseMessage(tela, action))} />;
  }
  if (tela.tela === 'meu-top-5') {
    return <Top5Turn view={tela} send={(action) => sala.jogar(top5Message(tela, action))} />;
  }
  if (tela.tela === 'quem-e-mais-provavel') {
    return <MostLikelyGuest key={tela.id} view={tela} sala={sala} conectado={conectado} />;
  }
  if (tela.tela === 'adivinhe-a-frase-perolas') {
    return (
      <>
        <ThemedText type="title" accessibilityRole="header">
          Pérolas da partida
        </ThemedText>
        <PhrasePearls view={tela} />
      </>
    );
  }
  if (tela.tela === 'passar-host') return <ConviteHost sala={sala} codigo={codigo} />;
  if (tela.tela === 'quem-sou-eu') {
    return <QseConvidado tela={tela} enviar={(dados) => sala.jogar(dados)} />;
  }
  if (tela.tela === 'palavra-proibida') {
    return (
      <ProibidaTurn
        tela={tela}
        jogar={(jogada) => {
          const mensagem = mensagemProibida(tela, jogada);
          // Começar, pausar e continuar valem só na hora: o tempo é do host (PRO-06.5).
          if (jogada.tipo === 'palavra') sala.jogar(mensagem);
          else sala.enviar(mensagem);
        }}
      />
    );
  }
  if (tela.tela === 'palavra-proibida-escrever') {
    const { momento } = tela;
    return (
      <ProibidaEscrever
        key={momento}
        tela={tela}
        enviar={(palavras) => sala.jogar({ ...mensagemPalavras(palavras), momento })}
      />
    );
  }
  if (tela.tela === 'stop') {
    return (
      <StopConvidado
        key={tela.momento}
        tela={tela}
        enviar={(jogada, respostas) => {
          const mensagem = mensagemStop(tela, jogada, respostas);
          if (jogada === 'rascunho') sala.enviar(mensagem);
          else sala.jogar(mensagem);
        }}
      />
    );
  }
  if (tela.tela === 'ordem-secreta') {
    return (
      <OrdemSecretaConvidado
        key={`${tela.rodada}:${tela.fase.tipo}`}
        tela={tela}
        conectado={conectado}
        enviar={(dados) => sala.jogar(dados)}
      />
    );
  }
  if (tela.tela === 'funcoes-secretas') {
    return (
      <FuncoesConvidado key={tela.distribuicao} tela={tela} enviar={(dados) => sala.jogar(dados)} />
    );
  }
  if (tela.tela === 'palavras') {
    return (
      <PalavrasConvidado
        key={tela.numero}
        tela={tela}
        proxima={() => sala.jogar(mensagemProxima(tela.numero))}
      />
    );
  }
  if (tela.tela === 'palavras-espera') return <PalavrasEspera tela={tela} />;
  if (tela.tela === 'palavras-escrever') {
    const { momento } = tela;
    return (
      <PalavrasEscrever
        key={momento}
        tela={tela}
        enviar={(palavras) => sala.jogar({ ...mensagemEscritas(palavras), momento })}
      />
    );
  }
  if (tela.tela === 'dados') {
    return (
      <DadosConvidado
        tela={tela}
        rolar={(momento, minhas) => sala.enviar(mensagemRolar(momento, minhas))}
      />
    );
  }
  if (tela.tela === 'roleta') {
    return <RoletaConvidado tela={tela} girar={(momento) => sala.enviar(mensagemGirar(momento))} />;
  }
  if (tela.tela === 'times') return <TimesConvidado tela={tela} />;
  if (tela.tela === 'personagens') return <PersonagensConvidado tela={tela} />;
  if (tela.tela === 'partida-compartilhada') {
    return <SharedScore view={tela} nome={dono?.nome} />;
  }
  if (tela.tela === 'impostor-placar') {
    return (
      <>
        <Espera andamento={tela.andamento} jogo={tela.jogo} />
        {tela.sorteio && <UltimoSorteio sorteio={tela.sorteio} />}
        {tela.nome !== undefined && <EditarNome nome={tela.nome} tela={tela} sala={sala} />}
      </>
    );
  }
  if (tela.tela !== 'espera') {
    const { momento } = tela;
    return (
      <ImpostorConvidado
        tela={tela}
        papel={sala.papelParaRever(tela)}
        enviar={(dados) => sala.jogar({ ...dados, momento })}
      />
    );
  }
  return (
    <>
      <Espera andamento={tela.andamento} jogo={tela.jogo} />
      {tela.sorteio && <UltimoSorteio sorteio={tela.sorteio} />}
      {tela.editarNome && <EditarNome nome={tela.nome} tela={tela} sala={sala} />}
    </>
  );
}

/**
 * RF-14.14: a segunda linha diz o que está acontecendo enquanto a pessoa espera. RF-14.17: com um
 * jogo escolhido pelo host, o cartão dele toma o lugar dela.
 */
function Espera({ andamento, jogo }: { andamento?: Andamento; jogo?: GuidedGame }) {
  if (jogo && !andamento) {
    return (
      <>
        <Carregando texto="Aguardando o host" />
        <JogoEscolhido jogo={jogo} />
      </>
    );
  }
  return (
    <>
      <Carregando texto="Aguardando o host" />
      {textosDaEspera(andamento).map((texto) => (
        <ThemedText key={texto} style={styles.center}>
          {texto}
        </ThemedText>
      ))}
    </>
  );
}

/** RF-14.4: escolher um jogador livre (segue nas partidas) ou digitar um nome novo. */
function Entrada({
  tela,
  sala,
}: {
  tela: Extract<TelaConvidado, { tela: 'nome' }>;
  sala: SalaConvidado;
}) {
  const colorAt = usePlayerPalette();
  const theme = useTheme();
  const [nome, setNome] = useState('');
  const { jogadores, erro, soLista } = tela;
  const entrar = () => {
    if (nome.trim()) sala.enviar({ acao: 'entrar', nome });
  };
  return (
    <>
      <ThemedText type="subtitle">Quem é você?</ThemedText>
      {jogadores.map((j) => (
        <PrimaryButton
          key={j.id}
          label={j.name}
          markerColor={j.cor === undefined ? theme.textSecondary : colorAt(j.cor)}
          variant="secondary"
          onPress={() => sala.enviar({ acao: 'sou', jogador: j.id })}
        />
      ))}
      {soLista ? (
        jogadores.length === 0 && (
          <ThemedText themeColor="textSecondary">
            Todos os nomes estão em uso. Peça ao host para desconectar o aparelho que usa seu nome.
          </ThemedText>
        )
      ) : (
        <NomeNovo
          nome={nome}
          setNome={setNome}
          erro={erro}
          entrar={entrar}
          temLista={jogadores.length > 0}
        />
      )}
    </>
  );
}

function NomeNovo({
  nome,
  setNome,
  erro,
  entrar,
  temLista,
}: {
  nome: string;
  setNome: (nome: string) => void;
  erro?: string;
  entrar: () => void;
  temLista: boolean;
}) {
  return (
    <>
      <ThemedText type={temLista ? 'smallBold' : 'default'}>
        {temLista ? 'Não está na lista? Digite seu nome' : 'Digite seu nome'}
      </ThemedText>
      <TextField
        accessibilityLabel="Seu nome"
        value={nome}
        onChangeText={setNome}
        autoCapitalize="words"
        autoCorrect={false}
        maxLength={MAX_PLAYER_NAME_LENGTH}
        invalid={!!erro}
        onSubmitEditing={entrar}
      />
      {erro && (
        <ThemedText accessibilityRole="alert" themeColor="danger">
          {erro}
        </ThemedText>
      )}
      <PrimaryButton
        label="Entrar"
        icon={ACTION_ICONS.salaOnline}
        disabled={!nome.trim()}
        onPress={entrar}
      />
      <ThemedText type="small" themeColor="textSecondary">
        Se entrar com um nome novo durante a partida, você joga na próxima.
      </ThemedText>
    </>
  );
}

function Carregando({ texto, alerta }: { texto: string; alerta?: boolean }) {
  return (
    <View style={styles.carregando}>
      <ActivityIndicator size="large" />
      <ThemedText
        themeColor="textSecondary"
        style={styles.center}
        accessibilityRole={alerta ? 'alert' : undefined}>
        {texto}
      </ThemedText>
    </View>
  );
}

function Fim({
  titulo,
  texto,
  acao,
  saiu = false,
}: {
  titulo: string;
  texto: string;
  acao?: { label: string; onPress: () => void };
  saiu?: boolean;
}) {
  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{ title: 'Sala online', headerBackVisible: !saiu, headerLeft: undefined }}
      />
      <View style={styles.content}>
        <ThemedText type="subtitle" style={styles.center} accessibilityRole="header">
          {titulo}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          {texto}
        </ThemedText>
        {acao && (
          <PrimaryButton
            label={acao.label}
            icon={ACTION_ICONS.tentarDeNovo}
            onPress={acao.onPress}
          />
        )}
        {saiu && (
          <PrimaryButton
            label="Ir para a tela inicial"
            icon={ACTION_ICONS.voltarAoMenu}
            variant="secondary"
            onPress={() => router.dismissTo('/')}
          />
        )}
      </View>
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
    paddingBottom: Spacing.four,
  },
  aviso: {
    ...ScreenContent,
    paddingBottom: 0,
  },
  desatualizado: {
    gap: Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
  carregando: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.four,
  },
});
