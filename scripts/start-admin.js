const { spawn } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const command = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
const server = spawn(command, ['exec', 'next', 'dev', '--hostname', '127.0.0.1'], {
  cwd: root,
  shell: process.platform === 'win32',
  stdio: ['inherit', 'pipe', 'pipe'],
});

let output = '';
let opening = false;

function forward(stream, destination) {
  stream.on('data', (chunk) => {
    const text = chunk.toString();
    destination.write(text);
    output = (output + text).slice(-12000);
    const match = output.match(/https?:\/\/127\.0\.0\.1:(\d+)/);
    if (match && !opening) {
      opening = true;
      openWhenReady(Number(match[1]));
    }
  });
}

async function openWhenReady(port) {
  const address = `http://127.0.0.1:${port}/manali`;
  console.log(`\nWaiting for the private admin page at ${address}`);

  for (let attempt = 0; attempt < 90 && server.exitCode === null; attempt += 1) {
    try {
      const response = await fetch(address, { signal: AbortSignal.timeout(5000) });
      if (response.ok) {
        console.log(`\nAdmin page ready: ${address}`);
        if (process.platform === 'win32') {
          spawn('cmd.exe', ['/d', '/c', 'start', '', address], { detached: true, stdio: 'ignore' }).unref();
        } else if (process.platform === 'darwin') {
          spawn('open', [address], { detached: true, stdio: 'ignore' }).unref();
        } else {
          spawn('xdg-open', [address], { detached: true, stdio: 'ignore' }).unref();
        }
        return;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 800));
  }

  if (server.exitCode === null) console.error(`\nThe server did not respond at ${address}. Keep this window open and check the error above.`);
}

forward(server.stdout, process.stdout);
forward(server.stderr, process.stderr);

server.on('error', (error) => {
  console.error(`Could not start the local admin server: ${error.message}`);
  process.exitCode = 1;
});

server.on('exit', (code) => {
  if (code && code !== 0) process.exitCode = code;
});
