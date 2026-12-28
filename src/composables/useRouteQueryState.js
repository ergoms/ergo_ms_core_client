import { computed, nextTick, onScopeDispose, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

function readQueryValue(raw, rule) {
  if (raw == null || raw === '') {
    return rule.default
  }

  if (rule.deserialize) {
    return rule.deserialize(raw)
  }

  if (rule.type === 'number') {
    const parsed = Number(raw)
    const min = typeof rule.min === 'number' ? rule.min : 1
    return Number.isFinite(parsed) && parsed >= min ? parsed : rule.default
  }

  const value = String(raw)
  if (Array.isArray(rule.enum) && rule.enum.length > 0 && !rule.enum.includes(value)) {
    return rule.default
  }

  return value
}

function writeQueryValue(value, rule) {
  if (rule.serialize) {
    return rule.serialize(value)
  }

  if (rule.type === 'number') {
    return String(value)
  }

  return String(value)
}

function isDefaultValue(value, rule) {
  return value === rule.default
}

function pickPreservedQuery(query, preserveKeys = []) {
  const preserved = {}
  for (const key of preserveKeys) {
    const value = query[key]
    if (value != null && value !== '') {
      preserved[key] = value
    }
  }
  return preserved
}

function parseQueryState(query, schema) {
  const result = {}
  for (const [key, rule] of Object.entries(schema)) {
    result[key] = readQueryValue(query[key], rule)
  }
  return result
}

function buildQueryFromState(state, schema, preserveKeys, currentQuery) {
  const next = pickPreservedQuery(currentQuery, preserveKeys)

  for (const [key, rule] of Object.entries(schema)) {
    const value = state[key]
    if (value == null || value === '' || isDefaultValue(value, rule)) {
      continue
    }
    next[key] = writeQueryValue(value, rule)
  }

  return next
}

function areStatesEqual(left, right, schema) {
  return Object.keys(schema).every((key) => left[key] === right[key])
}

/**
 * Состояние фильтров в route.query. Встроенные панели могут хранить его
 * локально (syncRouteQuery: false), сохраняя правила сброса и смены страниц.
 *
 * @param {Record<string, { default: unknown, type?: 'string'|'number', enum?: string[], min?: number, serialize?: Function, deserialize?: Function }>} schema
 * @param {{ syncRouteQuery?: boolean, debounceKeys?: string[], debounceMs?: number, replace?: boolean, preserveKeys?: string[], resetPageOnChange?: boolean, pageKey?: string }} [options]
 */
export function useRouteQueryState(schema, options = {}) {
  const syncRouteQuery = options.syncRouteQuery !== false
  const route = syncRouteQuery ? useRoute() : null
  const router = syncRouteQuery ? useRouter() : null

  const {
    debounceKeys = [],
    debounceMs = 300,
    replace = true,
    preserveKeys = [],
    resetPageOnChange = true,
    pageKey = 'page',
  } = options

  let pending = null
  let suppressWatchDepth = 0

  const state = route ? computed(() => parseQueryState(route.query, schema)) : ref(parseQueryState({}, schema))

  function cancelPending() {
    if (!pending) return
    clearTimeout(pending.timer)
    pending.resolve()
    pending = null
  }

  if (route) watch(() => route.fullPath, cancelPending, { flush: 'sync' })

  function navigateWithState(nextState) {
    if (!route) {
      state.value = nextState
      return
    }
    const query = buildQueryFromState(nextState, schema, preserveKeys, route.query)
    const method = replace ? 'replace' : 'push'
    return router[method]({ path: route.path, query })
  }

  async function applyNavigate(nextState, { silent = false } = {}) {
    if (silent) {
      suppressWatchDepth += 1
    }

    try {
      await navigateWithState(nextState)
      if (silent) {
        await nextTick()
      }
    } finally {
      if (silent) {
        suppressWatchDepth -= 1
      }
    }
  }

  function patchState(partial, { immediate = false, silent = false } = {}) {
    // Номер страницы от прежнего ответа не должен подавить ввод нового фильтра.
    if (pending && silent && Object.keys(partial).every((key) => key === pageKey)) {
      const queued = pending
      cancelPending()
      return applyNavigate(queued.patch, { silent: queued.silent })
    }

    const merged = { ...state.value, ...pending?.patch, ...partial }
    cancelPending()

    const changedFilterKeys = Object.keys(partial).filter((key) => key !== pageKey)
    if (
      resetPageOnChange
      && pageKey in schema
      && changedFilterKeys.length > 0
      && !Object.prototype.hasOwnProperty.call(partial, pageKey)
    ) {
      merged[pageKey] = schema[pageKey].default
    }

    if (areStatesEqual(merged, state.value, schema)) {
      return Promise.resolve()
    }

    const shouldDebounce = !immediate && changedFilterKeys.some((key) => debounceKeys.includes(key))
    if (!shouldDebounce) return applyNavigate(merged, { silent })

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending = null
        applyNavigate(merged, { silent }).then(resolve, reject)
      }, debounceMs)
      pending = { patch: merged, resolve, timer, silent }
    })
  }

  function resetState() {
    const defaults = Object.fromEntries(
      Object.entries(schema).map(([key, rule]) => [key, rule.default]),
    )
    return patchState(defaults, { immediate: true })
  }

  function watchState(callback, watchOptions = {}) {
    return watch(
      state,
      (nextState, prevState) => {
        if (suppressWatchDepth > 0) {
          return
        }
        if (prevState && areStatesEqual(nextState, prevState, schema)) {
          return
        }
        callback(nextState, prevState)
      },
      { ...watchOptions, deep: false },
    )
  }

  onScopeDispose(cancelPending)

  return {
    state,
    patchState,
    resetState,
    watchState,
  }
}

/**
 * Собирает объект для FilterMenu из плоского route state.
 *
 * @param {Record<string, unknown>} state
 * @param {Record<string, string>} mapping queryKey -> objectKey
 */
export function filtersObjectFromState(state, mapping) {
  const result = {}
  for (const [queryKey, objectKey] of Object.entries(mapping)) {
    result[objectKey] = state[queryKey] ?? ''
  }
  return result
}

/**
 * Преобразует объект FilterMenu в patch для route state.
 *
 * @param {Record<string, unknown>} filters
 * @param {Record<string, string>} mapping queryKey -> objectKey
 */
export function filtersObjectToPatch(filters, mapping) {
  const patch = {}
  for (const [queryKey, objectKey] of Object.entries(mapping)) {
    patch[queryKey] = filters[objectKey] ?? ''
  }
  return patch
}
