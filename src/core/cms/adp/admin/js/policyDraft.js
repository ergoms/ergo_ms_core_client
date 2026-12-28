export function defaultUserRoleId(roles) {
  const role = roles.find(item => item.is_system && item.role_type === 'user')
    ?? roles.find(item => item.name === 'Пользователь')
  return role?.id ?? null
}

export function parsePolicyPriority(value) {
  const number = Number(value)
  if (String(value ?? '').trim() === '' || !Number.isInteger(number)) return null
  return number >= -2147483648 && number <= 2147483647 ? number : null
}

// И создание, и редактирование отправляют ровно одну цель и один путь на политику.
export function buildPolicyPayloads({ resources, action, priority, targetType, targetId, name, suggest }) {
  const customName = name?.trim()
  return resources.map(resource => ({
    name: customName
      ? (resources.length === 1 ? customName : `${customName} — ${resource.path}`)
      : suggest(resource).trim(),
    policy_type: resource.policy_type,
    action,
    resource_path: resource.path.trim(),
    is_pattern: Boolean(resource.is_pattern),
    priority,
    role: targetType === 'role' ? targetId : null,
    role_group: targetType === 'role_group' ? targetId : null,
  }))
}

export async function createPolicyBatch(payloads, create) {
  const results = await Promise.allSettled(payloads.map(async payload => create(payload)))
  const failed = []
  for (const [index, result] of results.entries()) {
    if (result.status === 'rejected') failed.push(index)
  }
  return {
    failed,
    created: results.length - failed.length,
    error: results[failed[0]]?.reason,
  }
}
