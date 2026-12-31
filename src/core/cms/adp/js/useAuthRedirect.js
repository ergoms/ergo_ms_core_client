import { onScopeDispose } from 'vue'
import { useRouter } from 'vue-router'

export function useAuthRedirect() {
  const router = useRouter()
  let timer
  let disposed = false

  onScopeDispose(() => {
    disposed = true
    clearTimeout(timer)
  })

  return (destination, delay = 2000) => {
    if (disposed) return
    clearTimeout(timer)
    timer = setTimeout(() => router.push(destination), delay)
  }
}
