import { useRef, useState } from 'react';

import {
  GROUP_WORD_ERRORS,
  GroupWordEntry,
  type AuthoredWord,
} from '@/components/group-word-entry';
import { RemoteWait } from '@/components/impostor/remote-wait';
import { PrimaryButton } from '@/components/primary-button';
import { ACTION_ICONS } from '@/constants/icons';
import { prepareGroupWords, type GroupWord } from '@/domain/group-words';
import { lerPalavrasProibidas } from '@/domain/online/palavra-proibida';
import { usePalavrasOnline } from '@/hooks/use-palavras-online';
import type { PlayerColorMap } from '@/hooks/use-player-colors';

const NENHUMA: readonly string[] = [];

/**
 * PRO-01.7: cada um dos times escreve em segredo palavras e proibidas (na Mímica, só palavras). Com a sala online, quem tem
 * aparelho escreve nele, todos ao mesmo tempo, e este celular só passa por quem não tem (PRO-06.7).
 * Só entrega as palavras quando o último guarda.
 */
export function ProibidaPalavras({
  sessionId,
  participants,
  colors,
  perPlayer,
  previous = NENHUMA,
  usarSala,
  mime = false,
  onDone,
  onCancel,
}: {
  sessionId: number;
  participants: readonly { id: number; name: string }[];
  colors: PlayerColorMap;
  perPlayer: number;
  /** Palavras de rodadas anteriores, que não podem voltar (PRO-01.8). */
  previous?: readonly string[];
  usarSala: boolean;
  /** Mímica (MIM-01.3): palavras sem proibidas. */
  mime?: boolean;
  onDone: (words: AuthoredWord[]) => void;
  onCancel: () => void;
}) {
  // Quem entra ou sai da sessão no meio não muda a roda desta rodada.
  const [writers] = useState(participants);
  const [words, setWords] = useState<AuthoredWord[]>([]);
  const [abertoPara, setAbertoPara] = useState<number | null>(null);
  /** "Escrever neste celular": o host não espera mais os aparelhos. */
  const [aqui, setAqui] = useState(false);
  const [recusas, setRecusas] = useState<Record<number, number>>({});

  const used = [...previous, ...words.map((word) => word.text)];
  const wrote = (id: number) => words.some((word) => word.playerId === id);
  // Dois aparelhos podem enviar antes de a tela atualizar: a conta sai daqui, não do estado.
  const stored = useRef<AuthoredWord[]>([]);
  const store = (playerId: number, written: readonly GroupWord[]) => {
    const all = [...stored.current, ...written.map((word) => ({ ...word, playerId }))];
    stored.current = all;
    if (all.length === writers.length * perPlayer) onDone(all);
    else setWords(all);
  };

  const { vinculados, hostId } = usePalavrasOnline(
    sessionId,
    (jogador) => {
      const writer = writers.find((p) => p.id === jogador);
      return (
        (writer && {
          tela: 'palavra-proibida-escrever',
          nome: writer.name,
          quantas: perPlayer,
          ...(mime && { mimica: true as const }),
          enviadas: wrote(jogador),
          tentativa: recusas[jogador] ?? 0,
          erro: recusas[jogador] ? GROUP_WORD_ERRORS.repeated : null,
        }) ??
        null
      );
    },
    (jogador, dados) => {
      const written = lerPalavrasProibidas(dados);
      if (!written || abertoPara === jogador || !writers.some((p) => p.id === jogador)) return;
      const all = stored.current;
      if (all.some((word) => word.playerId === jogador)) return;
      const before = [...previous, ...all.map((word) => word.text)];
      const texts = written.map((word) => word.text);
      if (
        (mime || written.every((word) => word.forbidden.length > 0)) &&
        prepareGroupWords(before, texts, perPlayer)
      ) {
        store(jogador, mime ? written.map(({ text }) => ({ text, forbidden: [] })) : written);
      } else {
        setRecusas((atual) => ({ ...atual, [jogador]: (atual[jogador] ?? 0) + 1 }));
      }
    },
    { usarSala, prioritario: true },
  );

  const pending = writers.filter((p) => !wrote(p.id));
  const writer =
    // Quem já está digitando aqui continua, mesmo que entre na sala nesse meio-tempo.
    pending.find((p) => p.id === abertoPara) ??
    pending.find((p) => p.id === hostId) ??
    pending.find((p) => aqui || !vinculados.includes(p.id));

  if (!writer) {
    return (
      <RemoteWait
        title="Cada um escreve no próprio celular"
        progress={`${writers.length - pending.length} de ${writers.length} já escreveram`}
        waitingFor={pending.map((p) => ({ name: p.name, color: colors[p.id] }))}
        onUseThisPhone={() => setAqui(true)}
        useThisPhoneLabel="Escrever neste celular">
        <PrimaryButton
          label="Cancelar rodada de palavras"
          icon={ACTION_ICONS.cancelar}
          variant="secondary"
          onPress={onCancel}
        />
      </RemoteWait>
    );
  }
  return (
    <GroupWordEntry
      key={writer.id}
      withForbidden={!mime}
      own={writer.id === hostId}
      fallback={vinculados.includes(writer.id)}
      name={writer.name}
      color={colors[writer.id]}
      count={perPlayer}
      previous={used}
      onOpenChange={(open) => setAbertoPara(open ? writer.id : null)}
      onSave={(written) => {
        setAbertoPara(null);
        store(writer.id, written);
      }}
      onCancel={onCancel}
    />
  );
}
