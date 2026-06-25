import { spawn } from 'node:child_process'

const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm'

const serverProcess = spawn(npmCommand, ['run', 'dev:server'], {
  stdio: 'inherit',
  shell: true,
})

const clientProcess = spawn(npmCommand, ['run', 'dev:client'], {
  stdio: 'inherit',
  shell: true,
})

const shutdown = (code = 0) => {
  if (!serverProcess.killed) {
    serverProcess.kill()
  }

  if (!clientProcess.killed) {
    clientProcess.kill()
  }

  process.exit(code)
}

serverProcess.on('exit', (code) => shutdown(code ?? 0))
clientProcess.on('exit', (code) => shutdown(code ?? 0))

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))