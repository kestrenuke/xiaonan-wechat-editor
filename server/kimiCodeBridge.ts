import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

interface BridgeRequest { action?: string; instruction?: string; context?: string; title?: string; confirmSpend?: boolean }
type BridgeServer = { middlewares: { use: (path: string, handler: (request: IncomingMessage, response: ServerResponse) => void) => void } }

const tasks: Record<string, string> = {
  polish: '润色以下文字，修正语病，使表达自然流畅，保留原意、事实和篇幅感。',
  continue: '顺着以下内容的主题、语气和结构自然续写，补充约 300 字，不要重复原文。',
  expand: '扩写以下内容，增加具体细节、例子和必要过渡，让内容更充实，但不要虚构事实或数据。',
  shorten: '压缩以下内容，保留核心观点和关键信息，删除重复表达，篇幅控制在原文的一半左右。',
  titles: '根据文章内容拟定 5 个微信公众号标题，准确、有吸引力但不过度夸张。每行一个标题，不要编号。',
  outline: '根据文章内容整理一份可直接写作的详细大纲，包含清晰章节和每节要点。',
}

async function readBody(request: IncomingMessage) {
  let body = ''
  for await (const chunk of request) {
    body += String(chunk)
    if (body.length > 60_000) throw new Error('文章内容过长，请选中需要处理的段落后重试')
  }
  try { return JSON.parse(body) as BridgeRequest } catch { throw new Error('请求 JSON 格式不正确') }
}

function writeEvent(response: ServerResponse, event: { text?: string; error?: string }) {
  if (!response.destroyed) response.write(`${JSON.stringify(event)}\n`)
}

export async function handleKimiCodeRequest(request: IncomingMessage, response: ServerResponse) {
  if (request.method !== 'POST') {
    response.statusCode = 405
    response.end('Method Not Allowed')
    return
  }
  response.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
  response.setHeader('Cache-Control', 'no-cache')
  try {
    const input = await readBody(request)
    if (input.confirmSpend !== true) {
      writeEvent(response, { error: '请确认本次模型调用可能产生费用后再生成' })
      response.end()
      return
    }
    const task = tasks[input.action ?? '']
    if (!task || !input.context?.trim() || input.context.length > 40_000) {
      writeEvent(response, { error: '请求内容无效，请选择处理方式和正文内容' })
      response.end()
      return
    }
    const prompt = `${task}\n\n文章标题：${input.title?.slice(0, 100) || '未命名文章'}\n\n待处理内容：\n${input.context}${input.instruction ? `\n\n用户的补充要求：${input.instruction.slice(0, 300)}` : ''}`
    const executable = process.env.KIMI_CODE_BIN || (process.platform === 'win32' ? 'kimi.exe' : 'kimi')
    const agentFile = resolve(process.cwd(), 'server/writing-agent.yaml')
    const child = spawn(executable, ['--quiet', '--agent-file', agentFile], {
      cwd: process.cwd(), env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' }, windowsHide: true,
    })
    let stderr = ''
    let stdout = ''
    let settled = false
    const finish = (event: { text?: string; error?: string }) => {
      if (settled) return
      settled = true
      writeEvent(response, event)
      response.end()
    }
    const timeout = setTimeout(() => { child.kill(); finish({ error: 'Kimi Code 处理超时，请缩短内容后重试' }) }, 120_000)
    child.stdin.end(prompt, 'utf8')
    child.stderr.on('data', chunk => { stderr = `${stderr}${String(chunk)}`.slice(-8000) })
    child.stdout.on('data', chunk => { stdout += String(chunk) })
    child.on('error', () => { clearTimeout(timeout); finish({ error: '未找到 Kimi Code CLI，请确认已安装并加入 PATH' }) })
    child.on('close', code => {
      clearTimeout(timeout)
      if (code !== 0) finish({ error: stderr.trim() || 'Kimi Code 处理失败，请检查本机登录状态' })
      else if (stdout.trim()) finish({ text: stdout.trim() })
      else finish({ error: 'Kimi Code 没有返回文字，请稍后重试' })
    })
    response.on('close', () => { if (!response.writableEnded) { clearTimeout(timeout); child.kill() } })
  } catch (error) {
    writeEvent(response, { error: error instanceof Error ? error.message : '无法读取请求' })
    response.end()
  }
}

function registerKimiCode(server: BridgeServer) {
  server.middlewares.use('/api/kimi-code', (request, response) => { void handleKimiCodeRequest(request, response) })
}

export function kimiCodeBridge(): Plugin {
  return { name: 'xiaonan-kimi-code-bridge', configureServer: registerKimiCode, configurePreviewServer: registerKimiCode }
}
