export const businessPeopleFields = [
  { key: 'operator', label: '运营' },
  { key: 'editor', label: '剪辑' },
  { key: 'photographer', label: '摄像' },
  { key: 'director', label: '编导' },
] as const

type SinglePeopleField = typeof businessPeopleFields[number]['key']

export type BatchPeopleForm = Record<SinglePeopleField, string | undefined> & { actor: string[] }

export type MaterialPeoplePatch = Partial<Record<SinglePeopleField, string> & { actor: string[] }>

interface MaterialPeopleRecord {
  id: number
  operator?: string
  editor?: string
  photographer?: string
  director?: string
  actor?: string[]
}

export const createBatchPeopleForm = (): BatchPeopleForm => ({
  operator: undefined,
  editor: undefined,
  photographer: undefined,
  director: undefined,
  actor: [],
})

/** 未填写的字段不出现在更新请求中；演员采用多个姓名整体替换。 */
export function preparePeoplePatch(form: BatchPeopleForm): MaterialPeoplePatch {
  const patch: MaterialPeoplePatch = {}
  for (const { key } of businessPeopleFields) {
    const value = form[key]?.trim()
    if (value) patch[key] = value
  }
  const actors = [...new Set((form.actor ?? []).map(name => name.trim()).filter(Boolean))]
  if (actors.length) patch.actor = actors
  return patch
}

/** 只更新已选素材，不替换行对象，也不共享各条素材的演员数组。 */
export function applyPeoplePatch(
  materials: MaterialPeopleRecord[],
  selectedIds: readonly number[],
  patch: MaterialPeoplePatch,
): number {
  const selected = new Set(selectedIds)
  let changedCount = 0
  for (const material of materials) {
    if (!selected.has(material.id)) continue
    let changed = false
    for (const { key } of businessPeopleFields) {
      const value = patch[key]
      if (value !== undefined && material[key] !== value) {
        material[key] = value
        changed = true
      }
    }
    if (patch.actor !== undefined) {
      const previous = material.actor ?? []
      if (previous.length !== patch.actor.length || previous.some((name, index) => name !== patch.actor![index])) {
        material.actor = [...patch.actor]
        changed = true
      }
    }
    if (changed) changedCount++
  }
  return changedCount
}

/** 本页全选不会影响其他页；所有查询结果全选时直接采用查询结果的 ID。 */
export function selectMaterialPage(selected: readonly number[], pageIds: readonly number[]): number[] {
  return [...new Set([...selected, ...pageIds])]
}

/** 查询范围改变后，移除已不可见的选中项，避免误操作隐藏素材。 */
export function retainMatchedSelection(selected: readonly number[], matchedIds: readonly number[]): number[] {
  const matched = new Set(matchedIds)
  return [...new Set(selected.filter(id => matched.has(id)))]
}
