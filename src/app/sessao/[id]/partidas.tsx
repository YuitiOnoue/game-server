import { useLocalSearchParams } from 'expo-router';

import { MatchHistory } from '@/components/match-history';

/** Histórico de partidas só da sessão atual (RF-09.3). */
export default function SessionHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MatchHistory sessionId={Number(id)} />;
}
