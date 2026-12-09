#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ConfigError, loadConfig } from './config.js';
import { GameService } from './game-service.js';
import { createServer } from './server.js';

// stdout je rezerviran za MCP protokol; diagnostika gre samo na stderr.
function log(message: string): void {
  process.stderr.write(`[minigame-mcp] ${message}\n`);
}

async function main(): Promise<void> {
  let config;
  try {
    config = loadConfig(process.env);
  } catch (err) {
    log(err instanceof ConfigError ? err.message : 'Konfiguracije ni bilo mogoče prebrati.');
    process.exit(1);
  }

  const server = createServer(new GameService(config), log);
  await server.connect(new StdioServerTransport());
  log(`Pripravljen; lokalni API ${config.apiBaseUrl.origin}.`);
}

main().catch(() => {
  log('Zagon ni uspel.');
  process.exit(1);
});
