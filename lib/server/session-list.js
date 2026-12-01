// 会话列表归一化（纯函数，无状态）
//
// 为什么单独一个模块：DSH 的 `sessionPersistence.list()` 返回形状变过两次，而面板只认扁平
// 会话头。形状判断写在路由里会散进 async 分支、也没法被测试直接盯住，所以抽成这里。
//
// ★ DSH 0.2.2-rc.5 起 `list()` 返回的是 `SessionPersistenceSnapshot`：
//      { header: { id, createdAt, cwd, origin, ... }, revision, eventCount, sizeBytes, location }
//   更早的版本直接返回会话头 `{ id, createdAt, cwd, origin }`。两种都得吃。
// ★ 取不到 `id` 的条目**必须丢掉**：面板渲染要 `id.slice(0, 8)`，一条没有 id 就会让整张
//   会话列表抛异常、退化成「加载失败」——2026-12-01 在 DSH 0.2.2-rc.5 真机上复现过。

/**
 * 把 `sessionPersistence.list()` 的返回值归一化成扁平会话头数组。
 * @param {unknown} snapshots - `list()` 的返回值，允许不是数组（异常形状按空处理）。
 * @returns {Array<{ id: string, createdAt: number, origin: string, title: string, cwd: string }>}
 */
function sessionEntries(snapshots) {
  const out = []
  const rows = Array.isArray(snapshots) ? snapshots : []
  for (const row of rows) {
    const head = (row && row.header) || row || {}
    const id = typeof head.id === 'string' ? head.id : ''
    if (!id) continue
    out.push({
      id,
      createdAt: Number(head.createdAt) || 0,
      origin: typeof head.origin === 'string' ? head.origin : '',
      title: '',
      cwd: typeof head.cwd === 'string' ? head.cwd : '',
    })
  }
  return out
}

export { sessionEntries }
