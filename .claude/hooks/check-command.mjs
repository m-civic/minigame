import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = realpathSync(fileURLToPath(new URL('../../', import.meta.url)));

function deny(reason) {
  console.log(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: reason
    }
  }));
}

try {
  const event = JSON.parse(readFileSync(0, 'utf8'));
  if (event.hook_event_name !== 'PreToolUse' || event.tool_name !== 'Bash') {
    throw new Error('Neveljaven dogodek za preverjanje ukaza.');
  }
  const settings = JSON.parse(readFileSync(new URL('../settings.json', import.meta.url), 'utf8'));
  // Samo dobesedni ukazi; brez wildcardov, argumentov, ovitkov ali sestavljanja lupine.
  const allowed = settings.permissions.allow
    .map(rule => /^Bash\(([^*\n]+)\)$/.exec(rule)?.[1]).filter(Boolean);
  if (realpathSync(event.cwd) !== root || !allowed.includes(event.tool_input?.command)) {
    deny('Dovoljeni so samo točni projektni ukazi iz permissions.allow v korenu repozitorija. '
      + 'Za pregled kode uporabi Read/Grep/Glob. Drugi shell ukazi zahtevajo ročni pregled konfiguracije.');
  }
  // Brez odločitve allow: običajni preverjevalnik dovoljenj ostane v veljavi.
} catch {
  deny('Varnostnega preverjanja ni bilo mogoče opraviti; ukaz je zavrnjen.');
}
