// 純函式：依 id 合併本機與雲端資料，較新的 updatedAt 勝出
// 回傳 merged（合併後全部資料）與 toPush（雲端需要更新的資料）
const time = (s) => (s ? Date.parse(s) : 0)

export function mergeById(local, remote) {
  const map = new Map(remote.map((r) => [r.id, r]))
  const toPush = []
  for (const l of local) {
    const r = map.get(l.id)
    if (!r || time(l.updatedAt) > time(r.updatedAt)) {
      map.set(l.id, l)
      toPush.push(l)
    }
  }
  const merged = [...map.values()].sort((a, b) => time(b.createdAt) - time(a.createdAt))
  return { merged, toPush }
}
