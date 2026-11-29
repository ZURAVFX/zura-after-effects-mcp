import { createServer as createHttpServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createServer } from './server.js';

const host = '127.0.0.1';
const port = Number(process.env.PORT);
const token = process.env.MCP_AUTH_TOKEN ?? '';
if (process.env.ZURA_CEP_PARENT_PIPE !== '1' || !/^[a-f0-9]{64}$/.test(token) ||
    !Number.isInteger(port) || port < 1024 || port > 65535) {
  throw new Error('Start the local HTTP server through the After Effects connector.');
}
const expected = Buffer.from('Bearer ' + token);

const listener = createHttpServer(async (request, response) => {
  if (request.headers.host !== host + ':' + port || request.headers.origin) {
    response.writeHead(403).end();
    return;
  }
  if (request.url !== '/mcp') {
    response.writeHead(404).end();
    return;
  }
  const authorization = Buffer.from(request.headers.authorization ?? '');
  if (authorization.length !== expected.length || !timingSafeEqual(authorization, expected)) {
    response.writeHead(401, { 'WWW-Authenticate': 'Bearer' }).end();
    return;
  }
  // This stateless service only responds to requests. It has no notifications to push.
  if (request.method !== 'POST') {
    response.writeHead(405, { Allow: 'POST' }).end();
    return;
  }

  const transport = new StreamableHTTPServerTransport({ enableJsonResponse: true });
  const server = createServer();
  response.once('close', () => void server.close().catch(console.error));
  try {
    await server.connect(transport);
    await transport.handleRequest(request, response);
  } catch (error) {
    console.error('After Effects MCP request failed:', error);
    if (!response.headersSent) response.writeHead(500);
    response.end();
  }
});

function stop(): void {
  listener.close();
  listener.closeAllConnections();
  process.exit(0);
}

listener.listen(port, host);
process.stdin.once('end', stop);
process.stdin.once('error', stop);
process.stdin.resume();
