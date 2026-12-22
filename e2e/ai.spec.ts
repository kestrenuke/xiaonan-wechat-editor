import { expect, test, type Page } from '@playwright/test'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'

let mockServer: Server
let mockBaseUrl = ''
const testSecret = 'e2e-session-key-not-a-real-credential'

function sendJson(response: import('node:http').ServerResponse, value: unknown) {
  response.writeHead(200, { 'Content-Type': 'application/json' })
  response.end(JSON.stringify(value))
}

test.beforeEach(async () => {
  mockServer = createServer((request, response) => {
    if (request.url === '/v1/models') {
      sendJson(response, { data: [{ id: 'mock-fast' }] })
      return
    }
    if (request.url !== '/v1/chat/completions') {
      response.writeHead(404).end()
      return
    }
    let body = ''
    request.on('data', chunk => { body += String(chunk) })
    request.on('end', () => {
      const payload = JSON.parse(body)
      if (payload.response_format?.type === 'json_object') {
        sendJson(response, {
          choices: [{ message: { content: JSON.stringify({
            title: 'AI 排版后的标题',
            summary: '由本地模拟模型生成的安全排版。',
            blocks: [
              { type: 'template', templateId: 'heading-center', values: ['AI LAYOUT', '结构化排版章节'] },
              { type: 'paragraph', text: '模型只输出受约束的组件 JSON。' },
              { type: 'template', templateId: 'card-soft', values: ['安全边界', '不直接生成 HTML、脚本或任意 SVG。'] },
              { type: 'svgScene', config: { kind: 'expand', title: '展开查看排版能力', items: [{ label: '01', title: '真实预览', text: '确认之前不会改动正文。' }, { label: '02', title: '版本保护', text: '应用前自动保存历史版本。' }] } },
            ],
          }) } }],
          usage: { prompt_tokens: 120, completion_tokens: 80 },
        })
        return
      }
      response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
      response.write(`data: ${JSON.stringify({ choices: [{ delta: { content: '模拟润色结果：' } }] })}\n\n`)
      const delayed = body.includes('延迟')
      const timer = setTimeout(() => {
        if (!response.destroyed) {
          response.write(`data: ${JSON.stringify({ choices: [{ delta: { content: delayed ? '延迟结束' : '事实保持不变，表达更加清晰。' } }] })}\n\n`)
          response.write(`data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: 30, completion_tokens: 12 } })}\n\n`)
          response.end('data: [DONE]\n\n')
        }
      }, delayed ? 3000 : 20)
      response.on('close', () => clearTimeout(timer))
    })
  })
  await new Promise<void>(resolve => mockServer.listen(0, '127.0.0.1', resolve))
  mockBaseUrl = `http://127.0.0.1:${(mockServer.address() as AddressInfo).port}/v1`
})

test.afterEach(async () => {
  await new Promise<void>((resolve, reject) => mockServer.close(error => error ? reject(error) : resolve()))
})

async function saveMockProvider(page: Page) {
  await page.getByRole('button', { name: 'AI 创作助手', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'AI 创作助手' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: '添加模型服务', exact: true }).click()
  await dialog.getByRole('combobox', { name: '厂商预设' }).selectOption('custom')
  await dialog.getByRole('textbox', { name: '服务名称', exact: true }).fill('本地模拟厂商')
  await dialog.getByRole('textbox', { name: '接口基础地址', exact: true }).fill(mockBaseUrl)
  await dialog.getByRole('textbox', { name: '模型服务 API Key', exact: true }).fill(testSecret)
  await dialog.getByRole('textbox', { name: '模型 ID 列表', exact: true }).fill('mock-fast')
  await dialog.getByRole('checkbox', { name: /使用 Windows DPAPI 加密保存/ }).uncheck()
  await dialog.getByRole('button', { name: '保存服务', exact: true }).click()
  await expect(dialog.getByRole('combobox', { name: '当前模型服务', exact: true })).toHaveValue(/provider_/)
  return dialog
}

async function allowMockNetwork(dialog: ReturnType<Page['getByRole']>) {
  await dialog.getByRole('checkbox', { name: /允许访问本机\/内网接口/ }).check()
  await dialog.getByRole('button', { name: '保存并测试连接', exact: true }).click()
}

test('多模型服务可保存、读取模型、流式润色并插入，浏览器不保存 Key', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  const dialog = await saveMockProvider(page)
  await dialog.getByRole('button', { name: '配置当前模型服务', exact: true }).click()
  await dialog.getByRole('button', { name: '保存并测试连接', exact: true }).click()
  await expect(dialog.locator('.settings-message')).toContainText('HTTPS')

  await allowMockNetwork(dialog)
  await expect(dialog.locator('.settings-message')).toContainText('连接成功')
  await dialog.getByRole('checkbox', { name: /我确认本次调用/ }).check()
  await dialog.getByRole('button', { name: '开始润色', exact: true }).click()
  await expect(dialog.locator('.result-text')).toContainText('模拟润色结果：事实保持不变，表达更加清晰。')
  await expect(dialog.locator('.actual-model').first()).toContainText('本地模拟厂商 · mock-fast')
  await expect(dialog.locator('.actual-model').nth(1)).toContainText('42 tokens')
  await expect(dialog.locator('.usage-chip')).toContainText('今日 1 / 20 次')
  await page.screenshot({ path: 'test-results/ai-assistant-desktop.png' })
  await dialog.getByRole('button', { name: '插入正文', exact: true }).click()
  await expect(page.locator('.ProseMirror')).toContainText('模拟润色结果：事实保持不变，表达更加清晰。')
  expect(await page.evaluate(secret => Object.values(localStorage).join('\n').includes(secret), testSecret)).toBe(false)

  await page.reload()
  await page.getByRole('button', { name: 'AI 创作助手', exact: true }).click()
  const reloadedDialog = page.getByRole('dialog', { name: 'AI 创作助手' })
  const serviceSelect = reloadedDialog.getByRole('combobox', { name: '当前模型服务', exact: true })
  const serviceOption = serviceSelect.locator('option').filter({ hasText: '本地模拟厂商' })
  await expect(serviceOption).toHaveCount(1)
  await serviceSelect.selectOption({ value: (await serviceOption.getAttribute('value')) || '' })
  await reloadedDialog.getByRole('button', { name: '配置当前模型服务', exact: true }).click()
  await expect(reloadedDialog.getByRole('textbox', { name: '模型服务 API Key', exact: true })).toHaveAttribute('placeholder', '已保存，留空则不更换')
  expect(errors).toEqual([])
})

test('AI 一键排版预览后应用，并保留应用前历史版本', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  const dialog = await saveMockProvider(page)
  await dialog.getByRole('button', { name: '配置当前模型服务', exact: true }).click()
  await allowMockNetwork(dialog)
  await expect(dialog.locator('.settings-message')).toContainText('连接成功')
  await dialog.getByRole('button', { name: /一键排版/ }).click()
  await dialog.getByRole('checkbox', { name: /我确认本次调用/ }).check()
  await dialog.getByRole('button', { name: '开始一键排版', exact: true }).click()
  const preview = dialog.locator('.layout-preview')
  await expect(preview).toBeVisible()
  await expect(dialog.locator('.layout-preview-title')).toHaveText('AI 排版后的标题')
  await expect(preview).toContainText('结构化排版章节')
  await expect(page.locator('.ProseMirror')).not.toContainText('结构化排版章节')
  await page.screenshot({ path: 'test-results/ai-layout-preview.png' })
  await dialog.getByRole('button', { name: /确认应用排版/ }).click()
  await expect(page.getByRole('textbox', { name: '文章标题' })).toHaveValue('AI 排版后的标题')
  await expect(page.locator('.ProseMirror')).toContainText('结构化排版章节')
  await expect(page.locator('.ProseMirror [data-kind="expand"]')).toBeVisible()

  await page.getByRole('button', { name: '文档中心', exact: true }).click()
  await expect(page.locator('.version-item').first()).toContainText('应用 AI 排版前')
  expect(errors).toEqual([])
})

test('远程流式生成可以停止，移动端 AI 设置无横向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const dialog = await saveMockProvider(page)
  await dialog.getByRole('button', { name: '配置当前模型服务', exact: true }).click()
  await allowMockNetwork(dialog)
  await expect(dialog.locator('.settings-message')).toContainText('连接成功')
  const viewport = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, width: innerWidth }))
  expect(viewport.content).toBeLessThanOrEqual(viewport.width)
  const box = await dialog.boundingBox()
  expect(box?.width).toBeLessThanOrEqual(390)
  await page.screenshot({ path: 'test-results/ai-mobile.png' })
  await dialog.getByRole('textbox', { name: '补充要求 选填' }).fill('延迟')
  await dialog.getByRole('checkbox', { name: /我确认本次调用/ }).check()
  await dialog.getByRole('button', { name: '开始润色', exact: true }).click()
  await expect(dialog.getByRole('button', { name: '停止生成', exact: true })).toBeVisible()
  await dialog.getByRole('button', { name: '停止生成', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('已停止本次 AI 生成')
  await expect(dialog.getByRole('button', { name: '开始润色', exact: true })).toBeVisible()
})
