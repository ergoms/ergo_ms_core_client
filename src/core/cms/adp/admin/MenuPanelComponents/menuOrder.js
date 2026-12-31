export function menuTree(items, hiddenId = null) {
  const byId = new Map(items.map(item => [item.id, { ...item, children: [] }]))
  const roots = []
  for (const item of byId.values()) {
    if (item.id === hiddenId) continue
    const parent = byId.get(item.parent)
    if (parent) parent.children.push(item)
    else roots.push(item)
  }
  const byOrder = (a, b) => a.order - b.order
  for (const item of byId.values()) item.children.sort(byOrder)
  return roots.sort(byOrder)
}

export function menuParentOptions(items, excludedId) {
  const options = []
  function visit(nodes, depth) {
    for (const item of nodes) {
      // Перенос в собственное поддерево создал бы цикл.
      if (item.id === excludedId) continue
      options.push({ id: item.id, name: item.name, depth })
      visit(item.children, depth + 1)
    }
  }
  visit(items, 0)
  return options
}

export function combinedMenuRows(items, separators) {
  const rows = [
    ...items.map(item => ({ ...item, _type: 'menu_item', _uniqueKey: 'menu_' + item.id, _sortOrder: item.order })),
    ...separators.map(sep => ({ ...sep, _type: 'separator', _uniqueKey: 'sep_' + sep.id, _sortOrder: sep.before_order })),
  ]
  return rows.sort((a, b) => a._sortOrder - b._sortOrder || Number(a._type === 'menu_item') - Number(b._type === 'menu_item'))
}

export function orderSignature(items, separators) {
  const rows = combinedMenuRows(menuTree(items), separators)
  const keys = []
  function visit(nodes, parent = null) {
    for (const item of nodes) {
      keys.push([item._type || 'menu_item', item.id, parent])
      if (item.children?.length) visit(item.children, item.id)
    }
  }
  visit(rows)
  return JSON.stringify(keys)
}

export function reorderRows(rows) {
  const items = []
  const separators = []
  let anchor = null
  // Обратный обход находит следующий ключ даже для нескольких разделителей подряд.
  for (let index = rows.length - 1; index >= 0; index--) {
    const row = rows[index]
    const order = index * 10
    if (row._type === 'separator') {
      separators.push({ id: row.id, before_order: order, before_catalog_key: anchor })
    } else {
      // Перетаскивание меняет порядок среди соседей. Родителя меняет только форма.
      items.push({ id: row.id, order })
      if (row.catalog_key) anchor = row.catalog_key
    }
  }
  return { items: items.reverse(), separators: separators.reverse() }
}
