import { isAppleMobile, shouldSuggestInstall, type BrowserInfo } from './web-install';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPAD_AS_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

const browser = (userAgent: string, extra: Partial<BrowserInfo> = {}): BrowserInfo => ({
  userAgent,
  maxTouchPoints: 0,
  standalone: false,
  ...extra,
});

describe('aviso no iPhone (RF-15.7)', () => {
  it('reconhece iPhone e iPad, inclusive o iPad que se apresenta como Mac', () => {
    expect(isAppleMobile(browser(IPHONE, { maxTouchPoints: 5 }))).toBe(true);
    expect(isAppleMobile(browser(IPAD_AS_MAC, { maxTouchPoints: 5 }))).toBe(true);
  });

  it('não confunde Mac de mesa nem Android', () => {
    expect(isAppleMobile(browser(IPAD_AS_MAC))).toBe(false);
    expect(isAppleMobile(browser(ANDROID, { maxTouchPoints: 5 }))).toBe(false);
  });

  it('sugere instalar só no Safari do iPhone, sem a página instalada e sem dispensar', () => {
    const iphone = browser(IPHONE, { maxTouchPoints: 5 });
    expect(shouldSuggestInstall(iphone, false)).toBe(true);
    expect(shouldSuggestInstall(iphone, true)).toBe(false);
    expect(shouldSuggestInstall({ ...iphone, standalone: true }, false)).toBe(false);
    expect(shouldSuggestInstall(browser(ANDROID, { maxTouchPoints: 5 }), false)).toBe(false);
  });
});
