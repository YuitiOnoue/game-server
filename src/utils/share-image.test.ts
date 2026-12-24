import { PixelRatio, Platform, type HostInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { createImage } from './share-image';

jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(async () => 'file:///a.png') }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: async () => true, shareAsync: jest.fn() }));

it.each([
  ['android', { width: 1080, height: 1734 }],
  // O iOS multiplica pela escala da tela: 360 x 578 pontos viram 1080 x 1734 pixels.
  ['ios', { width: 360, height: 578 }],
] as const)('FRA-05.4: pede a imagem com 1080 pixels de largura no %s', async (os, size) => {
  jest.replaceProperty(Platform, 'OS', os);
  jest.spyOn(PixelRatio, 'get').mockReturnValue(3);
  await createImage({} as HostInstance, { fileName: 'a', width: 360, height: 578, scale: 3 });
  expect(captureRef).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining(size));
});
