function accessDraft(source) {
  return {
    ...(source ? { id: source.id } : {}),
    name: source?.name || '',
    is_active: source?.is_active !== false,
    allowed_roles: [...(source?.allowed_roles || [])],
    allowed_role_groups: [...(source?.allowed_role_groups || [])],
  }
}

export function menuItemDraft(item, initialParent) {
  return {
    ...accessDraft(item),
    route_name: item?.route_name || '',
    icon: item?.icon || '',
    item_type: !item?.item_type || item.item_type === 'group' ? 'route' : item.item_type,
    page: item?.page || '',
    external_url: item?.external_url || '',
    parent: item ? item.parent ?? null : initialParent ?? null,
    order: item?.order ?? 0,
  }
}

export function separatorDraft(separator) {
  return { ...accessDraft(separator), before_order: separator?.before_order ?? 0 }
}
