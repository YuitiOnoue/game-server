import {
  addToNetwork,
  MAX_FEEDBACK_PER_NETWORK,
  networkIsFull,
  networkOf,
  type NetworkCount,
} from './feedback-limits';

describe('limite de feedback por rede (RF-20.6)', () => {
  it('uma rede cheia não atrapalha a outra', () => {
    let count: NetworkCount = { day: 1, salt: 's', counts: {} };
    for (let i = 0; i < MAX_FEEDBACK_PER_NETWORK; i++) {
      expect(networkIsFull(count, 'a')).toBe(false);
      count = addToNetwork(count, 'a');
    }
    expect(networkIsFull(count, 'a')).toBe(true);
    expect(networkIsFull(count, 'b')).toBe(false);
  });

  it.each([
    ['203.0.113.7', '203.0.113.7'],
    ['2001:db8:12:34:aaaa:bbbb:cccc:dddd', '2001:db8:12:34'],
    ['2001:0DB8:0012:0034::1', '2001:db8:12:34'],
    ['2001:db8::1', '2001:db8:0:0'],
    ['::1', '0:0:0:0'],
  ])('a rede de %s é %s', (address, network) => {
    expect(networkOf(address)).toBe(network);
  });
});
