import { expect, observeContextErrors, test } from './fixtures';

test.use({ ignoredErrors: [/sonda de console|sonda de exceção|aviso esperado/] });

test('observa console e exceções nas páginas de todos os contextos', async ({
  page,
  context,
  newContext,
  consoleErrors,
}) => {
  const guestContext = await newContext();
  const errors: string[] = [];
  observeContextErrors(context, errors, [/aviso esperado/]);
  observeContextErrors(guestContext, errors, [/aviso esperado/]);

  const sendErrors = async (ownPage: typeof page, role: string) => {
    await ownPage.setContent(
      `<script>console.error("sonda de console ${role}"); throw Error("sonda de exceção ${role}");</script>`,
    );
  };
  await sendErrors(page, 'principal');
  await sendErrors(await context.newPage(), 'outra aba');
  const guest = await guestContext.newPage();
  await sendErrors(guest, 'convidado');
  await guest.evaluate(() => console.error('aviso esperado'));

  await expect.poll(() => errors.length).toBe(6);
  for (const role of ['principal', 'outra aba', 'convidado']) {
    expect(
      errors.filter((error) => error.endsWith(`console: sonda de console ${role}`)),
    ).toHaveLength(1);
    expect(
      errors.filter((error) => error.endsWith(`pageerror: sonda de exceção ${role}`)),
    ).toHaveLength(1);
  }
  expect(consoleErrors).toEqual([]);
});
