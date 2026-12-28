import assert from 'node:assert/strict'
import test from 'node:test'
import { menuItemDraft, separatorDraft } from '../src/core/cms/adp/admin/MenuPanelComponents/menuDraft.js'

test('правка доступа в черновике не затрагивает роли и группы исходного пункта или разделителя', () => {
  const item = { id: 8, is_active: false, allowed_roles: [7], allowed_role_groups: [3] }
  for (const createDraft of [menuItemDraft, separatorDraft]) {
    const draft = createDraft(item)
    assert.equal(draft.id, 8)
    assert.equal(draft.is_active, false)
    draft.allowed_roles.push(1)
    draft.allowed_role_groups.pop()
    assert.deepEqual(item.allowed_roles, [7])
    assert.deepEqual(item.allowed_role_groups, [3])
  }
})

test('начальный родитель применяется только для создания пункта меню', () => {
  assert.equal(menuItemDraft(null, 5).parent, 5)
  const root = menuItemDraft({ parent: null, item_type: 'group' }, 5)
  assert.equal(root.parent, null)
  assert.equal(root.item_type, 'route')
  assert.equal(menuItemDraft({ parent: 8 }, 5).parent, 8)
  assert.equal(separatorDraft({ before_order: 4 }).before_order, 4)
})
