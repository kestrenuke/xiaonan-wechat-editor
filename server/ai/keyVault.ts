import { spawn } from 'node:child_process'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, resolve } from 'node:path'

interface VaultFile { version: 1; entries: Record<string, string> }

const defaultFile = resolve(process.env.XIAONAN_AI_CONFIG_DIR || resolve(process.env.APPDATA || homedir(), 'xiaonan-wechat-editor'), 'ai-key-vault.json')

function runPowerShell(script: string, input: string, shell = 'pwsh.exe'): Promise<string> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(shell, ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
    let output = ''
    let error = ''
    const timeout = setTimeout(() => { child.kill(); reject(new Error('系统密钥服务响应超时')) }, 5000)
    child.stdout.on('data', chunk => { output = `${output}${String(chunk)}`.slice(0, 2_000_000) })
    child.stderr.on('data', chunk => { error = `${error}${String(chunk)}`.slice(-2000) })
    child.on('error', (cause: NodeJS.ErrnoException) => {
      clearTimeout(timeout)
      if (cause.code === 'ENOENT' && shell === 'pwsh.exe') resolvePromise(runPowerShell(script, input, 'powershell.exe'))
      else reject(new Error('无法调用 Windows 密钥保护服务'))
    })
    child.on('close', code => {
      clearTimeout(timeout)
      if (code === 0) resolvePromise(output.trim())
      else if (code !== null) reject(new Error(error.trim() || 'Windows 密钥保护失败'))
    })
    child.stdin.end(input, 'utf8')
  })
}

async function encrypt(value: string) {
  if (process.platform !== 'win32') throw new Error('当前系统仅支持会话密钥，Windows 可使用加密保存')
  return runPowerShell('$v=[Console]::In.ReadToEnd();ConvertFrom-SecureString (ConvertTo-SecureString $v -AsPlainText -Force)', value)
}
async function decrypt(value: string) {
  if (process.platform !== 'win32') throw new Error('当前系统无法读取 Windows 加密密钥')
  return runPowerShell('$s=ConvertTo-SecureString ([Console]::In.ReadToEnd());$b=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($s);try{[Runtime.InteropServices.Marshal]::PtrToStringBSTR($b)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b)}', value)
}

export class AiKeyVault {
  private session = new Map<string, string>()
  private persisted: Record<string, string> = {}
  private loaded?: Promise<void>
  constructor(private readonly filePath = defaultFile) {}

  private async load() {
    if (!this.loaded) this.loaded = (async () => {
      try {
        const value = JSON.parse(await readFile(this.filePath, 'utf8')) as VaultFile
        if (value.version === 1 && value.entries && typeof value.entries === 'object') this.persisted = value.entries
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw new Error('密钥保险库读取失败，请检查本机配置目录', { cause: error })
      }
    })()
    return this.loaded
  }

  private async write() {
    await mkdir(dirname(this.filePath), { recursive: true })
    const temporary = `${this.filePath}.${process.pid}.tmp`
    await writeFile(temporary, JSON.stringify({ version: 1, entries: this.persisted } satisfies VaultFile), { mode: 0o600 })
    await rename(temporary, this.filePath)
  }

  async save(providerId: string, apiKey: string, persist: boolean) {
    const key = apiKey.trim()
    if (!/^[a-z0-9_-]{1,80}$/i.test(providerId)) throw new Error('模型服务标识无效')
    if (!key || key.length > 4096 || /[\r\n]/.test(key)) throw new Error('API Key 格式无效')
    await this.load()
    if (persist) {
      this.persisted[providerId] = await encrypt(key)
      await this.write()
      this.session.delete(providerId)
    } else {
      this.session.set(providerId, key)
      if (this.persisted[providerId]) { delete this.persisted[providerId]; await this.write() }
    }
  }

  async has(providerId: string) {
    await this.load()
    return this.session.has(providerId) || Boolean(this.persisted[providerId])
  }

  async get(providerId: string) {
    await this.load()
    const session = this.session.get(providerId)
    if (session) return session
    const encrypted = this.persisted[providerId]
    if (!encrypted) throw new Error('尚未配置这个模型服务的 API Key')
    return decrypt(encrypted)
  }

  async remove(providerId: string) {
    await this.load()
    this.session.delete(providerId)
    if (this.persisted[providerId]) { delete this.persisted[providerId]; await this.write() }
  }
}

export const aiKeyVault = new AiKeyVault()
