import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

// 在不引入额外运行时或测试依赖的情况下测试项目里的 TypeScript 搜索函数。
const source = readFileSync(new URL('../src/utils/material-search.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
})
const { parseBatchSearch, matchesMaterialSearch } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputText).toString('base64')
)

const records = [
  { id: 1, name: 'Product_Video.mp4', internalMaterialId: 'MAT_1001', platformMaterialId: 'PLT_780001', customerSubjectName: '主体A' },
  { id: 2, name: 'banner_spring.jpg', internalMaterialId: 'MAT_1002', platformMaterialId: 'PLT_780002', customerSubjectName: '主体B' },
  { id: 3, name: 'tutorial_video.mp4', internalMaterialId: 'MAT_1003', platformMaterialId: 'PLT_780003', customerSubjectName: '主体C' },
  { id: 10, name: 'unnamed.jpg', internalMaterialId: 'MAT_1010', platformMaterialId: 'PLT_780010' },
]
const search = (material = '', customer = '') => records.filter(record =>
  matchesMaterialSearch(record, parseBatchSearch(material), parseBatchSearch(customer)),
).map(record => record.id)

test('换行兼容、去空白去重、忽略大小写', () => {
  assert.deepEqual(parseBatchSearch('  Product  \r\n\r\n MAT_1002 \nproduct\r主体A '), ['product', 'mat_1002', '主体a'])
})
test('单行名称仍支持模糊搜索', () => assert.deepEqual(search('PRODUCT'), [1]))
test('素材名称、内部ID、平台ID可混合批量查询且结果不重复', () => {
  assert.deepEqual(search('product\nMAT_1002\r\nplt_780003\nproduct'), [1, 2, 3])
})
test('数字ID精确匹配，不误匹配其他ID', () => assert.deepEqual(search('1'), [1]))
test('客户主体名称支持多行、模糊、大小写无关', () => {
  assert.deepEqual(search('', '主体a\r\n 主体C\n'), [1, 3])
  assert.deepEqual(search('', '主体'), [1, 2, 3])
})
test('双字段求交集，无匹配结果正确', () => {
  assert.deepEqual(search('product\nMAT_1002', '主体B\n主体C'), [2])
  assert.deepEqual(search('product', '主体C'), [])
})
test('空白条件与清空后等价于全量', () => assert.deepEqual(search(' \n ', '\r\n'), [1, 2, 3, 10]))
