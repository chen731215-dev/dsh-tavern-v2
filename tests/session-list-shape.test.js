// 会话列表形状兼容回归（2026-12-01 真机发现）：
// DSH 0.2.2-rc.5 的 `sessionPersistence.list()` 返回 `{ header, revision }` 快照，
// 旧代码按扁平的 `h.id` 取值 ⇒ id 为 undefined ⇒ 面板 `s.id.slice()` 抛异常，
// 整个会话下拉退化成「加载失败」。这里钉死两种形状都能归一化，且缺 id 的条目被丢掉。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { sessionEntries } from '../lib/server/session-list.js'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const ROUTES = fs.readFileSync(path.join(HERE, '..', 'lib', 'server', 'routes.js'), 'utf8')
const CLIENT = fs.readFileSync(path.join(HERE, '..', 'lib', 'client.manager.bundle.js'), 'utf8')

test('① rc.5 快照形状（{ header, revision }）能取到 id 与 cwd', () => {
  const rows = sessionEntries([
    {
      header: { version: 3, id: 'session-abc', createdAt: 1764000000000, cwd: 'D:\\work', origin: 'user', isSeeded: false },
      revision: 'rev-1',
      eventCount: 12,
    },
  ])
  assert.equal(rows.length, 1)
  assert.equal(rows[0].id, 'session-abc')
  assert.equal(rows[0].cwd, 'D:\\work')
  assert.equal(rows[0].origin, 'user')
  assert.equal(rows[0].createdAt, 1764000000000)
})

test('② 旧版扁平会话头仍然可用（向后兼容）', () => {
  const rows = sessionEntries([{ id: 'session-old', createdAt: 1, origin: 'subagent', cwd: '/tmp/x' }])
  assert.deepEqual(rows.map((s) => s.id), ['session-old'])
  assert.equal(rows[0].createdAt, 1)
  assert.equal(rows[0].origin, 'subagent')
})

test('③ 缺 id 的条目被丢掉，不会污染列表', () => {
  const rows = sessionEntries([
    { header: { id: 'session-ok', cwd: '/a' } },
    { header: { cwd: '/b' } },
    { revision: 'rev-only' },
    null,
    { header: { id: '', cwd: '/c' } },
  ])
  assert.deepEqual(rows.map((s) => s.id), ['session-ok'])
})

test('④ 非数组输入返回空数组（不抛）', () => {
  assert.deepEqual(sessionEntries(undefined), [])
  assert.deepEqual(sessionEntries(null), [])
  assert.deepEqual(sessionEntries({ sessions: [] }), [])
})

test('⑤ 路由用 sessionEntries 归一化，客户端不再直接信任 s.id', () => {
  assert.match(ROUTES, /let sessions = sessionEntries\(headers\)/, '★ 会话路由必须走归一化')
  assert.match(CLIENT, /filter\(function \(s\) \{ return s && s\.id; \}\)/, '★ 客户端必须过滤掉无 id 条目')
})
