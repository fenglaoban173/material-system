import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/utils/material-bulk.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
})
const { createBatchPeopleForm, preparePeoplePatch, applyPeoplePatch, selectMaterialPage, retainMatchedSelection } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputText).toString('base64')
)

test('空白表单不覆盖现有业务人员', () => {
  assert.deepEqual(preparePeoplePatch(createBatchPeopleForm()), {})
})

test('只整理已填写字段，演员去重且允许多人', () => {
  assert.deepEqual(preparePeoplePatch({
    operator: ' 王芳 ', editor: undefined, photographer: '', director: '李明', actor: ['苏晚棠', ' 陈昊然 ', '苏晚棠', ''],
  }), { operator: '王芳', director: '李明', actor: ['苏晚棠', '陈昊然'] })
})

test('批量更新只作用于选中ID，未填写字段保持不变', () => {
  const rows = [
    { id: 1, operator: '王芳', editor: '孙磊', photographer: '张伟', director: '李明', actor: ['苏晚棠'] },
    { id: 2, operator: '刘洋', editor: '周涛', photographer: '-', director: '陈静', actor: ['林知微'] },
    { id: 3, operator: '吴磊', editor: '吴强', photographer: '郑军', director: '周琳', actor: ['沈青禾'] },
  ]
  assert.equal(applyPeoplePatch(rows, [1, 2, 2, 999], { operator: '钱程', director: '冯浩', actor: ['苏晚棠', '陈昊然'] }), 2)
  assert.deepEqual(rows[0], { id: 1, operator: '钱程', editor: '孙磊', photographer: '张伟', director: '冯浩', actor: ['苏晚棠', '陈昊然'] })
  assert.deepEqual(rows[1], { id: 2, operator: '钱程', editor: '周涛', photographer: '-', director: '冯浩', actor: ['苏晚棠', '陈昊然'] })
  assert.deepEqual(rows[2], { id: 3, operator: '吴磊', editor: '吴强', photographer: '郑军', director: '周琳', actor: ['沈青禾'] })
  assert.notEqual(rows[0].actor, rows[1].actor)
  assert.equal(applyPeoplePatch(rows, [1, 2], { operator: '钱程', director: '冯浩', actor: ['苏晚棠', '陈昊然'] }), 0)
})

test('允许单独修改剪辑、摄像且不覆盖演员', () => {
  const rows = [{ id: 1, editor: '孙磊', photographer: '张伟', actor: ['苏晚棠'] }]
  assert.equal(applyPeoplePatch(rows, [1], { editor: '周涛', photographer: '杜海' }), 1)
  assert.deepEqual(rows[0], { id: 1, editor: '周涛', photographer: '杜海', actor: ['苏晚棠'] })
})

test('全选本页合并跨页选中项，重复点击保持全选', () => {
  assert.deepEqual(selectMaterialPage([1, 2], [2, 3, 4]), [1, 2, 3, 4])
  assert.deepEqual(selectMaterialPage([1, 2, 3], [2, 3]), [1, 2, 3])
})

test('搜索范围改变后不会误保留不在当前筛选结果中的选中项', () => {
  assert.deepEqual(retainMatchedSelection([1, 2, 2, 3, 8], [2, 3, 4]), [2, 3])
  assert.deepEqual(retainMatchedSelection([1, 2], []), [])
})
