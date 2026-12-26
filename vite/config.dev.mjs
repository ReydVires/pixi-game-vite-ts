import { defineConfig } from 'vite';
import { BASE, PORT } from './config.shared.mjs';

/**
 * Dev-only endpoint used by `scripts/dev.mjs`: when a second `yarn dev`
 * finds the server already running, it GETs `/__dev-reload` and the running
 * server pushes a full-reload to every connected browser tab.
 */
const reloadEndpoint = () => ({
    name: 'dev-reload-endpoint',
    configureServer(server) {
        server.middlewares.use((req, res, next) => {
            if (req.url === '/__dev-reload') {
                res.setHeader('Content-Type', 'application/json');
                res.end('{"ok":true}');
                server.ws.send({ type: 'full-reload' });
                return;
            }
            next();
        });
    },
});

export default defineConfig({
    base: BASE,
    server: {
        port: PORT,
        // Open the browser when the dev server starts.
        open: true
    },
    plugins: [reloadEndpoint()]
});
