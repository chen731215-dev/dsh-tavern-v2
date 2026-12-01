// 记忆总结传输层回归（issue #21）：node:http / node:https 必须显式导入，
// 并用本地真实 HTTP 请求证明 callLLM 不再因传输模块未定义而失败。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { callLLM } from '../lib/server/summary.js'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const SOURCE = fs.readFileSync(path.join(HERE, '..', 'lib', 'server', 'summary.js'), 'utf8')

test('① callLLM 使用的 HTTP/HTTPS 传输模块都有显式 Node 导入', () => {
  assert.match(SOURCE, /^import http from 'node:http'$/m, '★ 缺少 node:http 导入')
  assert.match(SOURCE, /^import https from 'node:https'$/m, '★ 缺少 node:https 导入')
})

test('② callLLM 能完成本地请求并解析模型文本（不需要真实 API key）', async () => {
  let seen = null
  const server = http.createServer((req, res) => {
    let raw = ''
    req.setEncoding('utf8')
    req.on('data', (chunk) => { raw += chunk })
    req.on('end', () => {
      seen = { method: req.method, url: req.url, body: JSON.parse(raw) }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ choices: [{ message: { content: '本地测试通过' } }] }))
    })
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  try {
    const address = server.address()
    const text = await callLLM(
      `http://127.0.0.1:${address.port}/v1`,
      '',
      'test-model',
      [{ role: 'user', content: 'ping' }],
      32,
    )
    assert.equal(text, '本地测试通过')
    assert.equal(seen.method, 'POST')
    assert.equal(seen.url, '/v1/chat/completions')
    assert.equal(seen.body.model, 'test-model')
    assert.equal(seen.body.max_tokens, 32)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
