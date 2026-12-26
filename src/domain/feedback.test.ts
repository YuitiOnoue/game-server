import {
  buildFeedback,
  MAX_FEEDBACK_CONTACT,
  MAX_FEEDBACK_TEXT,
  parseFeedback,
  type AppInfo,
} from './feedback';

const app: AppInfo = { version: '0.38.0+12', platform: 'android', system: 'android 36' };

describe('feedback (RF-20)', () => {
  it('guarda o texto como foi escrito, com as quebras de linha', () => {
    const feedback = buildFeedback(
      '  Adorei!\r\nFalta "truco" <3 \u0007 ',
      ' ana@exemplo.com\n',
      app,
    );
    expect(feedback).toEqual({
      ...app,
      text: 'Adorei!\nFalta "truco" <3',
      contact: 'ana@exemplo.com',
    });
    expect(parseFeedback(JSON.parse(JSON.stringify(feedback)))).toEqual(feedback);
  });

  it('corta o que passa do tamanho', () => {
    const feedback = parseFeedback({ ...app, text: 'a'.repeat(5000), contact: 'b'.repeat(500) });
    expect(feedback?.text).toHaveLength(MAX_FEEDBACK_TEXT);
    expect(feedback?.contact).toHaveLength(MAX_FEEDBACK_CONTACT);
  });

  it.each([
    null,
    'texto',
    { ...app, contact: '' },
    { ...app, text: ' \n ', contact: '' },
    { ...app, text: 'oi' },
    { ...app, text: 'oi', contact: '', platform: 'outra' },
    { ...app, text: 'oi', contact: '', version: '<b>1</b>' },
  ])('recusa o que não tem o formato: %j', (value) => {
    expect(parseFeedback(value)).toBeNull();
  });
});
