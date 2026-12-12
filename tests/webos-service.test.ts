import { afterAll, describe, expect, it } from 'vitest';
// @ts-ignore: the LG service is plain Node code without types.
import createServer from '../webos-service/server.js';

const server = createServer();
afterAll(() => server.close());

describe('LG phone remote service', () => {
  it('hands a phone message to the app and returns the answer', async () => {
    const port = await new Promise<number>((resolve, reject) =>
      server.listen(
        (id: number, body: string) => server.reply(id, JSON.stringify({ got: JSON.parse(body) })),
        (error: Error | null, found: number) => (error ? reject(error) : resolve(found)),
      ),
    );
    const response = await fetch(`http://127.0.0.1:${port}/remote`, { method: 'POST', body: '{"method":"state"}' });
    expect(await response.json()).toEqual({ got: { method: 'state' } });
    expect((await fetch(`http://127.0.0.1:${port}/anything-else`)).status).toBe(404);
  });
});
