#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createServer } from './server.js';

const server = createServer();
const transport = new StdioServerTransport();
process.stdin.once('end', () => void server.close().finally(() => process.exit(0)));
await server.connect(transport);
