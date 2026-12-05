// Loaded title observation only; does not certify native desktop or sandbox.
import assert from 'node:assert/strict';

export async function verifyDesktopTitle(application, page) {
  const expected = 'Negresco Tools — Gerenciador de Simuladores';
  await page.waitForFunction(title => document.title === title, expected, {timeout: 10000});
  const window = await application.browserWindow(page);
  try {
    const deadline = Date.now() + 10000;
    let title;
    do {
      title = await window.evaluate(win => win.getTitle());
      if (title === expected) break;
      await new Promise(resolve => setTimeout(resolve, 50));
    } while (Date.now() < deadline);
    assert.equal(title, expected, 'Native BrowserWindow title must match the loaded document');
    assert.equal(await page.title(), expected);
  } finally {
    await window.dispose();
  }
  console.log('NEGRESCO_DESKTOP_TITLE_VERIFIED');
}
