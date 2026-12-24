import { useRef, useState } from 'react';

import { GROUP_WORD_ERRORS, GroupWordEntry } from '@/components/group-word-entry';
import { RemoteWait } from '@/components/impostor/remote-wait';
import { PrimaryButton } from '@/components/primary-button';
import { ACTION_ICONS } from '@/constants/icons';
import { conferirEscritas, lerEscritas } from '@/domain/online/palavras';
import { usePalavrasOnline } from '@/hooks/use-palavras-online';
import type { PlayerColorMap } from '@/hooks/use-player-colors';

type Escritas = { playerId: number; texts: readonly string[] };

/**
 * Rodada de palavras do grupo em Palavras (RF-08.8). Com a sala online, quem tem aparelho escreve
 * nele, todos ao mesmo tempo, e este celular só passa por quem não tem (RF-08.12). Só entrega as
 * palavras quando o último guarda.
 */
export function PalavrasDoGrupo({
  sessionId,
  participants,
  colors,
  perPlayer,
  usarSala,
  onDone,
  onCancel,
}: {
  sessionId: number;
  participants: readonly { id: number; name: string }[];
  colors: PlayerColorMap;
  perPlayer: number;
  usarSala: boolean;
  onDone: (words: string[]) => void;
  onCancel: () => void;
}) {
  // Quem entra ou sai da sessão no meio não muda a roda desta rodada.
  const [writers] = useState(participants);
  const [written, setWritten] = useState<readonly Escritas[]>([]);
  const [openFor, setOpenFor] = useState<number | null>(null);
  /** "Escrever neste celular": o host não espera mais os aparelhos. */
  const [here, setHere] = useState(false);
  const [refusals, setRefusals] = useState<Record<number, number>>({});

  // Dois aparelhos podem enviar antes de a tela atualizar: a conta sai daqui, não do estado.
  const stored = useRef<readonly Escritas[]>([]);
  const store = (playerId: number, texts: readonly string[]) => {
    const all = [...stored.current, { playerId, texts }];
    stored.current = all;
    if (all.length === writers.length) onDone(all.flatMap((entry) => entry.texts));
    else setWritten(all);
  };
  const wrote = (id: number) => written.some((entry) => entry.playerId === id);

  const { vinculados, hostId } = usePalavrasOnline(
    sessionId,
    (jogador) => {
      const writer = writers.find((p) => p.id === jogador);
      if (!writer) return null;
      const tentativa = refusals[jogador] ?? 0;
      return {
        tela: 'palavras-escrever',
        nome: writer.name,
        quantas: perPlayer,
        enviadas: wrote(jogador),
        tentativa,
        erro: tentativa > 0 ? GROUP_WORD_ERRORS.repeated : null,
      };
    },
    (jogador, dados) => {
      if (!lerEscritas(dados) || openFor === jogador || !writers.some((p) => p.id === jogador)) {
        return;
      }
      if (stored.current.some((entry) => entry.playerId === jogador)) return;
      const before = stored.current.flatMap((entry) => entry.texts);
      const texts = conferirEscritas(dados, before, perPlayer);
      if (texts) store(jogador, texts);
      else setRefusals((now) => ({ ...now, [jogador]: (now[jogador] ?? 0) + 1 }));
    },
    { usarSala },
  );

  const pending = writers.filter((p) => !wrote(p.id));
  const writer =
    // Quem já está digitando aqui continua, mesmo que entre na sala nesse meio-tempo.
    pending.find((p) => p.id === openFor) ??
    pending.find((p) => p.id === hostId) ??
    pending.find((p) => here || !vinculados.includes(p.id));

  if (!writer) {
    return (
      <RemoteWait
        title="Cada um escreve no próprio celular"
        progress={`${written.length} de ${writers.length} já escreveram`}
        waitingFor={pending.map((p) => ({ name: p.name, color: colors[p.id] }))}
        onUseThisPhone={() => setHere(true)}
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
      own={writer.id === hostId}
      fallback={vinculados.includes(writer.id)}
      name={writer.name}
      color={colors[writer.id]}
      count={perPlayer}
      previous={written.flatMap((entry) => entry.texts)}
      onOpenChange={(open) => setOpenFor(open ? writer.id : null)}
      onSave={(words) => {
        setOpenFor(null);
        store(
          writer.id,
          words.map((word) => word.text),
        );
      }}
      onCancel={onCancel}
    />
  );
}
