// Поддерживаем оба контракта Vue Router. Отмена имеет приоритет над переходом.
export async function runRouteGuard(guard, to, from) {
  let redirect = null
  let aborted = false
  const result = await guard(to, from, next => {
    if (next === false) {
      aborted = true
    } else if (typeof next === 'string' || (next && typeof next === 'object')) {
      redirect = next
    }
  })
  if (result === false || aborted) return false
  if (result && result !== true) return result
  return redirect || null
}
