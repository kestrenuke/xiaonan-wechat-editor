import { expect, test, type Page } from '@playwright/test'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')

async function openAssets(page: Page) {
  await page.getByRole('tab', { name: '图片素材', exact: true }).click()
}

test('图片素材可上传去重、插入并阻止删除被引用素材', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  await openAssets(page)
  const workspace = page.locator('.asset-library')
  await workspace.getByLabel('上传图片素材', { exact: true }).setInputFiles({ name: 'pixel.png', mimeType: 'image/png', buffer: png })
  await expect(workspace.locator('.asset-card')).toHaveCount(1)
  await workspace.getByLabel('上传图片素材', { exact: true }).setInputFiles({ name: 'pixel-copy.png', mimeType: 'image/png', buffer: png })
  await expect(workspace.locator('.asset-card')).toHaveCount(1)
  await workspace.getByRole('button', { name: /^插入pixel/ }).click()
  await expect(page.locator('.ProseMirror img')).toHaveCount(1)
  page.once('dialog', dialog => dialog.accept())
  await workspace.getByRole('button', { name: /^删除pixel/ }).click()
  await expect(page.locator('.toast')).toContainText('仍被')
  await expect(page.locator('.status-save')).toHaveText('所有更改已保存到本机')
  await page.reload()
  await openAssets(page)
  await expect(workspace.locator('.asset-card')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('模板包可导出、预览导入，并拒绝危险内容', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  await page.getByRole('button', { name: /模板包导入/ }).click()
  const dialog = page.getByRole('dialog', { name: '开放模板包' })
  const downloadPromise = page.waitForEvent('download')
  await dialog.getByRole('button', { name: '导出当前文章', exact: true }).click()
  const download = await downloadPromise
  const path = await download.path()
  expect(path).toBeTruthy()
  await dialog.locator('input[type="file"]').setInputFiles(path!)
  await expect(dialog.locator('.package-preview')).toBeVisible()
  await dialog.getByRole('button', { name: '确认导入模板', exact: true }).click()
  await expect(dialog).not.toBeVisible()
  await page.getByRole('button', { name: /模板包导入/ }).click()
  const malicious = JSON.stringify({ format: 'xiaonan-template', version: 1, kind: 'block', name: '危险模板', template: { content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '<script>alert(1)</script>' }] }] } } })
  await dialog.locator('input[type="file"]').setInputFiles({ name: 'unsafe.xiaonan.json', mimeType: 'application/json', buffer: Buffer.from(malicious) })
  await expect(dialog.locator('.package-error')).toContainText('拒绝导入')
  expect(errors).toEqual([])
})

test('SVG 热区支持键盘定位，时间线可排序播放，发布检查可定位', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  await page.getByRole('button', { name: 'SVG互动', exact: true }).click()
  await page.getByRole('button', { name: '使用多热区弹窗', exact: true }).click()
  const scene = page.locator('.ProseMirror .svg-scene-node[data-kind="popup"]')
  await scene.locator('.scene-title').click()
  const hotspot = scene.locator('.hotspot').first()
  await hotspot.focus()
  await page.keyboard.press('Home')
  await expect.poll(() => hotspot.evaluate((element: HTMLElement) => element.style.left)).toBe('50%')
  await page.keyboard.press('ArrowRight')
  const composer = page.locator('.scene-composer')
  await composer.locator('summary').click()
  await composer.getByRole('button', { name: '下移步骤1', exact: true }).click()
  await composer.getByRole('button', { name: '播放预览', exact: true }).click()
  await expect(composer.locator('.preview-state')).toContainText('正在预览')
  await composer.getByRole('button', { name: '停止', exact: true }).click()
  const checks = page.locator('.publish-check')
  await checks.locator('summary').click()
  await expect(checks).toContainText('微信真机验收')
  await checks.getByRole('button', { name: /定位问题/ }).first().click()
  expect(errors).toEqual([])
})

test('移动端素材中心和模板包对话框没有横向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: '打开素材库', exact: true }).click()
  await page.getByRole('tab', { name: '图片素材', exact: true }).click()
  await expect(page.locator('.asset-library')).toBeVisible()
  await page.getByRole('button', { name: /模板包导入/ }).click()
  const dialog = page.getByRole('dialog', { name: '开放模板包' })
  await expect(dialog).toBeVisible()
  const viewport = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, width: window.innerWidth }))
  expect(viewport.content).toBeLessThanOrEqual(viewport.width)
  const box = await dialog.boundingBox()
  expect(box?.width).toBeLessThanOrEqual(390)
})

test.describe('本机模拟多模态厂商', () => {
  let server: Server
  let baseUrl = ''
  test.beforeEach(async () => {
    server = createServer((request, response) => {
      if (request.url === '/v1/images/generations') {
        response.writeHead(200, { 'Content-Type': 'application/json' })
        response.end(JSON.stringify({ data: [{ b64_json: png.toString('base64') }] }))
        return
      }
      if (request.url === '/v1/chat/completions') {
        response.writeHead(200, { 'Content-Type': 'text/event-stream' })
        response.end(`data: ${JSON.stringify({ choices: [{ delta: { content: '一枚透明像素示例图，可用于测试图片替代文本。' } }] })}\n\ndata: [DONE]\n\n`)
        return
      }
      response.writeHead(404).end()
    })
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`
  })
  test.afterEach(async () => { await new Promise<void>(resolve => server.close(() => resolve())) })

  test('AI 封面经确认入库，图片理解不会向浏览器持久化 Key', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'AI 创作助手', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'AI 创作助手' })
    await dialog.getByRole('button', { name: '添加模型服务', exact: true }).click()
    await dialog.getByRole('combobox', { name: '厂商预设' }).selectOption('custom')
    await dialog.getByRole('textbox', { name: '服务名称', exact: true }).fill('本地多模态模拟')
    await dialog.getByRole('textbox', { name: '接口基础地址', exact: true }).fill(baseUrl)
    await dialog.getByRole('textbox', { name: '模型服务 API Key', exact: true }).fill('e2e-fake-key')
    await dialog.getByRole('textbox', { name: '模型 ID 列表', exact: true }).fill('mock-vision')
    await dialog.getByRole('checkbox', { name: /使用 Windows DPAPI 加密保存/ }).uncheck()
    await dialog.getByRole('button', { name: '保存服务', exact: true }).click()
    await dialog.getByRole('button', { name: '配置当前模型服务', exact: true }).click()
    await dialog.getByRole('checkbox', { name: /允许访问本机\/内网接口/ }).check()
    await dialog.getByRole('checkbox', { name: '图片理解', exact: true }).check()
    await dialog.getByRole('checkbox', { name: '图片生成', exact: true }).check()
    await dialog.getByRole('button', { name: '保存并测试连接', exact: true }).click()
    await dialog.getByRole('button', { name: /封面创作/ }).click()
    await dialog.getByRole('textbox', { name: /封面主题/ }).fill('抽象蓝色新年封面')
    await dialog.getByRole('checkbox', { name: /我确认本次调用/ }).check()
    await dialog.getByRole('button', { name: '开始封面创作', exact: true }).click()
    await expect(dialog.locator('.cover-result img')).toBeVisible()
    await dialog.getByRole('button', { name: '保存到素材中心并插入正文', exact: true }).click()
    await expect(page.locator('.ProseMirror img')).toHaveCount(1)
    await expect(dialog).not.toBeVisible()
    await page.getByRole('button', { name: 'AI 创作助手', exact: true }).click()
    await dialog.getByRole('button', { name: /图片理解/ }).click()
    await expect(dialog.getByRole('combobox', { name: '选择要理解的图片' })).not.toHaveValue('')
    await dialog.getByRole('button', { name: '生成替代文本和图注', exact: true }).click()
    await dialog.getByRole('checkbox', { name: /我确认本次调用/ }).check()
    await dialog.getByRole('button', { name: '开始图片理解', exact: true }).click()
    await expect(dialog.locator('.result-text')).toContainText('透明像素示例图')
    const stored = await page.evaluate(() => JSON.stringify(localStorage))
    expect(stored).not.toContain('e2e-fake-key')
  })
})
