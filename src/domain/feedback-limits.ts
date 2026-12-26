/** Limite diário de feedback por rede contra flood (RF-20.6). TypeScript puro, usado no Worker. */

/** Quem está no mesmo Wi-Fi divide este número. */
export const MAX_FEEDBACK_PER_NETWORK = 10;

/** Contagem de um dia. `counts` usa o código embaralhado da rede, nunca o endereço. */
export type NetworkCount = { day: number; salt: string; counts: Record<string, number> };

/**
 * Rede de um endereço. No IPv4, o endereço já é o do Wi-Fi todo. No IPv6 cada aparelho tem vários,
 * então valem só os quatro primeiros grupos (/64), iguais para a mesma rede.
 */
export function networkOf(address: string): string {
  if (!address.includes(':')) return address;
  const [start, end] = address.toLowerCase().split('::');
  const head = start ? start.split(':') : [];
  const tail = end ? end.split(':') : [];
  const zeros = end === undefined ? 0 : Math.max(0, 8 - head.length - tail.length);
  return [...head, ...Array<string>(zeros).fill('0'), ...tail]
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ''))
    .join(':');
}

export function networkIsFull(count: NetworkCount, code: string): boolean {
  return (count.counts[code] ?? 0) >= MAX_FEEDBACK_PER_NETWORK;
}

export function addToNetwork(count: NetworkCount, code: string): NetworkCount {
  return { ...count, counts: { ...count.counts, [code]: (count.counts[code] ?? 0) + 1 } };
}
