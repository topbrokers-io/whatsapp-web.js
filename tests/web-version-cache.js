const assert = require('node:assert/strict');
const EventEmitter = require('events');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Client = require('../src/Client');
const { WhatsWebURL } = require('../src/util/Constants');

describe('Pinned WhatsApp Web version', function () {
    let dir, emit, load;

    beforeEach(async function () {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wwebjs-cache-'));
        fs.writeFileSync(
            path.join(dir, '2.3000.1.html'),
            '<html>pinned</html>',
        );

        const client = new Client({
            webVersion: '2.3000.1',
            webVersionCache: { type: 'local', path: dir, strict: true },
        });
        const page = new EventEmitter();
        page.setRequestInterception = async () => {};
        client.pupPage = page;
        await client.initWebVersionCache();

        emit = (event, arg) => page.emit(event, arg);
        load = (url) => {
            const result = {};
            emit('request', {
                url: () => url,
                respond: (response) => (result.served = response.body),
                continue: () => (result.continued = true),
            });
            return result;
        };
    });

    afterEach(function () {
        fs.rmSync(dir, { recursive: true, force: true });
    });

    it('serves the pinned HTML only on the first load, later reloads reach WhatsApp', function () {
        assert.deepEqual(load(WhatsWebURL), {
            served: '<html>pinned</html>',
        });
        assert.deepEqual(load(WhatsWebURL), { continued: true });
        assert.deepEqual(load('https://static.whatsapp.net/x.js'), {
            continued: true,
        });
    });

    it('never serves the pinned HTML once a service worker served the first load', function () {
        emit('framenavigated', { url: () => 'about:blank' });
        emit('framenavigated', { url: () => WhatsWebURL });
        assert.deepEqual(load(WhatsWebURL), { continued: true });
    });

    it('still serves the pinned HTML after the blank page', function () {
        emit('framenavigated', { url: () => 'about:blank' });
        assert.deepEqual(load(WhatsWebURL), {
            served: '<html>pinned</html>',
        });
    });
});
