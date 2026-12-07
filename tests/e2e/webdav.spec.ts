import { expect, test } from '@playwright/test';

const FILE = 'https://nas.example/guitarist/guitarist-data.json';

test('connect to a WebDAV server: creates the file, then syncs changes', async ({ page }) => {
  let body: string | null = null;
  let etag = 0;
  await page.route(FILE, async (route) => {
    const req = route.request();
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
    if (req.headers()['authorization'] !== `Basic ${Buffer.from('me:secret').toString('base64')}`)
      return route.fulfill({ status: 401, headers: cors });
    if (req.method() === 'PUT') {
      body = req.postData();
      etag += 1;
      return route.fulfill({ status: 201, headers: { ...cors, ETag: `"${etag}"` } });
    }
    if (body === null) return route.fulfill({ status: 404, headers: cors });
    return route.fulfill({
      status: 200,
      headers: { ...cors, ETag: `"${etag}"`, 'Content-Type': 'application/json' },
      body: req.method() === 'HEAD' ? '' : body,
    });
  });

  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'Connect to server…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Connect to a server (WebDAV)' });
  await dialog.getByLabel('File address').fill('nas.example/folder/');
  await dialog.getByLabel('User name').fill('me');
  await dialog.getByLabel('Password').fill('wrong');
  await dialog.getByRole('button', { name: 'Connect' }).click();
  await expect(dialog.getByText(/Enter the full address/)).toBeVisible();
  await dialog.getByLabel('File address').fill(FILE);
  await dialog.getByRole('button', { name: 'Connect' }).click();
  await expect(dialog.getByRole('alert')).toHaveText(/refused the user name or password/);
  await dialog.getByLabel('Password').fill('secret');
  await dialog.getByRole('button', { name: 'Connect' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('guitarist-data.json on nas.example')).toBeVisible();
  expect(JSON.parse(body!).schemaVersion).toBeGreaterThan(0);

  // A change is written to the server.
  await page.goto('/#/library');
  await page.getByRole('button', { name: 'Add D to My Chords' }).click();
  await expect.poll(() => JSON.parse(body!).myChords.length, { timeout: 5000 }).toBe(1);

  // The connection survives a reload.
  await page.reload();
  await page.goto('/#/settings');
  await expect(page.getByText('guitarist-data.json on nas.example')).toBeVisible();
});
