interface SearchableMaterial {
  id: string | number
  name: string
  internalMaterialId?: string | number
  platformMaterialId?: string | number
  customerSubjectName?: string
}

/** 每行一个搜索词；忽略空行、首尾空白和重复项，兼容 Windows 换行。 */
export function parseBatchSearch(input: string): string[] {
  return [...new Set(input.split(/\r\n|[\r\n]/).map(value => value.trim().toLowerCase()).filter(Boolean))]
}

/** 同一字段内任一搜索词命中即可，素材和客户主体两个字段同时生效。 */
export function matchesMaterialSearch(
  item: SearchableMaterial,
  materialTerms: string[],
  customerSubjectTerms: string[],
): boolean {
  const normalize = (value: string | number | undefined) => String(value ?? '').trim().toLowerCase()
  const mediaName = normalize(item.name)
  const materialIds = [item.id, item.internalMaterialId, item.platformMaterialId].map(normalize)
  const customerSubject = normalize(item.customerSubjectName)

  const matchesMaterial = !materialTerms.length || materialTerms.some(
    term => mediaName.includes(term) || materialIds.includes(term),
  )
  const matchesCustomer = !customerSubjectTerms.length || customerSubjectTerms.some(
    term => customerSubject.includes(term),
  )

  return matchesMaterial && matchesCustomer
}
