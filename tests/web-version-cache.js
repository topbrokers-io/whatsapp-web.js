const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Client = require('../src/Client');
const { WhatsWebURL } = require('../src/util/Constants');

describe('Pinned WhatsApp Web version', function () {
    it('serves the pinned HTML only on the first load, later reloads reach WhatsApp', async function () {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wwebjs-cache-'));
        fs.writeFileSync(
            path.join(dir, '2.3000.1.html'),
            '<html>pinned</html>',
        );

        const client = new Client({
            webVersion: '2.3000.1',
            webVersionCache: { type: 'local', path: dir, strict: true },
        });
        let onRequest;
        client.pupPage = {
            setRequestInterception: async () => {},
            on: (event, handler) => {
                if (event === 'request') onRequest = handler;
            },
        };
        await client.initWebVersionCache();

        const load = async (url) => {
            const result = {};
            await onRequest({
                url: () => url,
                respond: (response) => (result.served = response.body),
                continue: () => (result.continued = true),
            });
            return result;
        };

        assert.deepEqual(await load(WhatsWebURL), {
            served: '<html>pinned</html>',
        });
        assert.deepEqual(await load(WhatsWebURL), { continued: true });
        assert.deepEqual(await load('https://static.whatsapp.net/x.js'), {
            continued: true,
        });
        fs.rmSync(dir, { recursive: true, force: true });
    });
});
