<script setup>
import { ref, computed, watch, onMounted, onUnmounted, defineAsyncComponent } from 'vue'
import { useRouter } from 'vue-router'
import { useRouteQueryState, filtersObjectFromState, filtersObjectToPatch } from '@/composables/useRouteQueryState.js'
import { useToast } from '@/js/utils/toast.js'
import { logError } from '@/js/utils/logError.js'
import { Settings, Upload, MailPlus, UserPlus, FilePenLine } from '@lucide/vue'
import { useServerPage } from '@/composables/useServerSearchList.js'
import { useBreakpoint } from '@/composables/useBreakpoint.js'
import { updatePresenceRows } from '@/core/cms/adp/admin/js/userPresenceRows.js'
import IconActionButton from '@/components/IconActionButton.vue'
import DataTable from '@/components/DataTable.vue'
import SpinnerLoading from '@/components/SpinnerLoading.vue'
import LoadingContentArea from '@/components/LoadingContentArea.vue'
import UserAvatar from '@/components/UserAvatar.vue'
import { formatDateShort, formatDateTime } from '@/js/utils/timeUtils.js'
import { getAdminUsers, getRoles, getRoleGroupOptions, checkAccessToAdminPanel } from '@/core/cms/adp/admin/js/adminAccessApi.js'
import { presenceStore, seedFromUsers } from '@/core/cms/adp/js/presence/presenceStore.js'
import { useAdminPresenceFeed } from '@/core/cms/adp/admin/js/useAdminPresenceFeed.js'
import FilterMenu from '@/components/FilterMenu.vue'
import Breadcrumbs from '@/components/Breadcrumbs.vue'
import HoverTooltip from '@/components/HoverTooltip.vue'
import { buildFilterTooltip } from '@/js/utils/filterTooltip.js'
import SearchInput from '@/components/SearchInput.vue'
import AlphabetFilter from '@/components/AlphabetFilter.vue'
import { resolveAlphabetLetters } from '@/composables/alphabetFilterLetters.js'
import {
  USERS_FILTER_MAP,
  getUsersFilterFields,
  buildAdminUsersQueryParams,
} from '@/core/cms/adp/admin/js/usersListFilters.js'
import { fetchProfileSettings } from '@/core/cms/adp/js/profileSettings.js'
import { fetchAdminProfileChangeRequests } from '@/core/cms/adp/admin/js/profileChangeRequestService.js'
import { accessDeniedState } from '@/js/accessDeniedState'
import { tGlobal } from '@/i18n/index.js'
import { prefetchRouteByName } from '@/js/utils/prefetchRoute.js'

const AdminUserSettingsModal = defineAsyncComponent(() =>
  import('@/core/cms/adp/admin/UsersComponent/AdminUserSettingsModal.vue'),
)
const AdminUserCreateModal = defineAsyncComponent(() =>
  import('@/core/cms/adp/admin/UsersComponent/AdminUserCreateModal.vue'),
)

const router = useRouter()
const toast = useToast()

const breadcrumbItems = computed(() => [
  { label: tGlobal('admin.users.breadcrumb') },
])

const { connect: connectAdminPresenceFeed, disconnect: disconnectAdminPresenceFeed } = useAdminPresenceFeed()
const { isSmUp, isMdUp } = useBreakpoint()
const roles = ref([])
const roleGroups = ref([])
const hasAdminAccess = ref(false)
const isCheckingAccess = ref(true)
const showUserSettings = ref(false)
const showUserCreate = ref(false)
const selectedUserRef = ref(null)

const rowsPerPage = ref(12)
const profileSelfEditEnabled = ref(true)

const { state: listState, patchState, watchState } = useRouteQueryState({
  q: { default: '' },
  page: { default: 1, type: 'number' },
  presence: { default: '', enum: ['', 'online', 'offline'] },
  role: { default: '' },
  joined_from: { default: '' },
  joined_to: { default: '' },
  last_seen_from: { default: '' },
  last_seen_to: { default: '' },
  letter: { default: '', enum: [...resolveAlphabetLetters('all')] },
}, { debounceKeys: ['q'] })

const searchQuery = computed(() => listState.value.q)
const currentPage = computed(() => listState.value.page)
const letterFilter = computed({
  get: () => listState.value.letter,
  set: (value) => {
    patchState({ letter: value || '' }, { immediate: true })
  },
})
const usersFilters = computed({
  get: () => filtersObjectFromState(listState.value, USERS_FILTER_MAP),
  set: (filters) => {
    patchState(filtersObjectToPatch(filters, USERS_FILTER_MAP), { immediate: true })
  },
})
const usersFilterFields = computed(() => getUsersFilterFields(roles.value))
const usersFiltersTooltip = computed(() =>
  buildFilterTooltip(usersFilterFields.value, usersFilters.value)
    || tGlobal('admin.users.filterTooltip'),
)
const pendingProfileChangeCount = ref(0)

const profileChangeRequestsTooltip = computed(() => {
  const label = tGlobal('admin.users.profileChangeLink')
  const count = pendingProfileChangeCount.value
  return count > 0 ? `${label} (${count})` : label
})

let presenceReloadTimer = null

const mapUserToRow = (user) => ({
  user_id: user.user_id,
  public_id: user.public_id ?? null,
  user: user.full_name || user.username,
  username: user.username,
  email: user.email,
  first_name: user.first_name || null,
  last_name: user.last_name || null,
  date_joined: user.date_joined || null,
  is_active: user.is_active !== false,
  is_online: Boolean(user.is_online),
  last_seen: user.last_seen || null,
  role: user.role,
  role_groups: user.role_groups,
  avatar_url: user.avatar_url || null,
})

const { rows, total: totalUsers, isLoading: isLoadingUsers, load: loadUsers } = useServerPage({
  state: listState,
  patchState,
  pageSize: rowsPerPage,
  fetchPage: (query, size) => getAdminUsers(buildAdminUsersQueryParams(query, size)),
  mapMeta: data => ({
    items: data.users ?? [],
    total: data.total ?? data.users?.length ?? 0,
    page: data.page,
    page_size: data.page_size,
  }),
  mapRows: users => {
    seedFromUsers(users)
    return users.map(mapUserToRow)
  },
  onError: error => {
    logError('Ошибка загрузки пользователей:', error)
    toast.error(tGlobal('admin.users.loadError'))
  },
})

// Store заменяет запись целиком. Снимок сохраняет старые статусы для сравнения.
watch(
  () => ({ ...presenceStore.state.entries }),
  (entries, previous) => {
    if (!hasAdminAccess.value) return
    const { items, removed, reload } = updatePresenceRows(rows.value, entries, previous, listState.value.presence)
    rows.value = items
    totalUsers.value = Math.max(0, totalUsers.value - removed)
    if (reload && !presenceReloadTimer) {
      presenceReloadTimer = setTimeout(() => {
        presenceReloadTimer = null
        loadUsers()
      }, 500)
    }
  },
)

const loadRefs = async () => {
  const [nextRoles, nextRoleGroups] = await Promise.all([
    getRoles(),
    getRoleGroupOptions(),
  ])
  roles.value = nextRoles
  roleGroups.value = nextRoleGroups
}

onMounted(async () => {
  try {
    const accessData = await checkAccessToAdminPanel()
    if (!accessData.access_to_panel) {
      toast.error(tGlobal('admin.users.noAdminAccess'))
      accessDeniedState.active = true
      accessDeniedState.title = tGlobal('admin.access.deniedTitle')
      accessDeniedState.message = tGlobal('admin.access.adminRequired')
      return
    }
    hasAdminAccess.value = true
    isCheckingAccess.value = false
    // Prefetch чанка модалки пока грузится список — открытие пользователя без waterfall.
    void import('@/core/cms/adp/admin/UsersComponent/AdminUserSettingsModal.vue')
    await Promise.all([loadRefs(), loadUsers(), loadProfileChangeMeta()])
    connectAdminPresenceFeed()
  } catch (error) {
    logError('Ошибка проверки прав доступа или загрузки данных:', error)
    if (!hasAdminAccess.value) {
      toast.error(tGlobal('admin.users.accessCheckError'))
      accessDeniedState.active = true
      accessDeniedState.title = tGlobal('admin.access.deniedTitle')
      accessDeniedState.message = tGlobal('admin.users.accessCheckFailed')
    }
  }
})

onUnmounted(() => {
  disconnectAdminPresenceFeed()
  if (presenceReloadTimer) {
    clearTimeout(presenceReloadTimer)
  }
})

watchState(() => {
  if (!hasAdminAccess.value) {
    return
  }
  clearTimeout(presenceReloadTimer)
  presenceReloadTimer = null
  loadUsers()
})

const handlePageChange = (page) => {
  patchState({ page: Number(page) }, { immediate: true })
}

const handleSearchQuery = (query) => {
  patchState({ q: query })
}

const columns = computed(() => [
  {
    key: 'user',
    label: tGlobal('admin.users.colUser'),
  },
  {
    key: 'date_joined',
    label: tGlobal('admin.users.colRegistered'),
    headerClass: 'text-center',
    cellClass: 'text-center',
    hideBelow: 'md',
  },
  {
    key: 'last_activity',
    label: tGlobal('admin.users.colLastActive'),
    headerClass: 'text-center',
    cellClass: 'text-center',
    hideBelow: 'lg',
  },
  {
    key: 'role',
    label: tGlobal('admin.users.colRole'),
    headerClass: 'text-center',
    cellClass: 'text-center',
  },
  {
    key: 'role_groups',
    label: tGlobal('admin.users.colGroups'),
    headerClass: 'text-center',
    cellClass: 'text-center',
    hideBelow: 'md',
  },
  {
    key: 'actions',
    label: tGlobal('admin.access.headers.actions'),
    headerClass: 'text-end',
    cellClass: 'text-end',
  },
])

const openUserSettings = (item) => {
  if (!item?.public_id) {
    toast.error(tGlobal('admin.users.openSettingsMissingId'))
    return
  }
  selectedUserRef.value = item.public_id
  showUserSettings.value = true
}

const openUserCreate = () => {
  showUserCreate.value = true
}

const handleUserCreated = async () => {
  if (listState.value.page !== 1) {
    await patchState({ page: 1 }, { immediate: true })
  } else {
    await loadUsers()
  }
}

function routeAction(icon, text, name) {
  return {
    id: name,
    icon,
    text,
    prefetch: () => prefetchRouteByName(router, name),
    run: () => router.push({ name }),
  }
}

const toolbarActions = computed(() => [
  {
    id: 'create',
    icon: UserPlus,
    text: tGlobal('admin.users.createTooltip'),
    prefetch: () => import('@/core/cms/adp/admin/UsersComponent/AdminUserCreateModal.vue'),
    run: openUserCreate,
  },
  routeAction(MailPlus, tGlobal('admin.users.invitationsTooltip'), 'InvitationsPanel'),
  ...(!profileSelfEditEnabled.value
    ? [routeAction(FilePenLine, profileChangeRequestsTooltip.value, 'ProfileChangeRequestsPanel')]
    : []),
  routeAction(Upload, tGlobal('admin.users.importTooltip'), 'ImportUsersPanel'),
])

const loadProfileChangeMeta = async () => {
  try {
    const settings = await fetchProfileSettings(true)
    profileSelfEditEnabled.value = settings.profile_self_edit_enabled !== false
    if (!profileSelfEditEnabled.value) {
      const data = await fetchAdminProfileChangeRequests({ page: 1, page_size: 1, status: 'pending' })
      pendingProfileChangeCount.value = data.pending_count ?? 0
    } else {
      pendingProfileChangeCount.value = 0
    }
  } catch (error) {
    logError('Ошибка загрузки настроек профиля:', error)
  }
}

function formatRoleGroupsTooltip(groups) {
  if (!groups?.length) return ''
  return groups.map((group) => group.name).join(', ')
}

const getItemKey = (item) => item.user_id
</script>

<template>
  <div v-if="isCheckingAccess" class="d-flex justify-content-center align-items-center loading-container">
      <SpinnerLoading color="primary" />
    </div>

    <div v-else-if="hasAdminAccess" class="admin-page">
      <div class="page-header">
        <h1 class="page-title">{{ tGlobal('admin.users.title') }}</h1>
        <p class="page-subtitle">{{ tGlobal('admin.users.subtitle') }}</p>
      </div>

      <div class="users-shell">
        <Breadcrumbs :items="breadcrumbItems" trailing-separator class="users-breadcrumbs" />

        <div class="content-card">
        <div class="table-header users-toolbar">
          <div class="filters-wrapper">
            <SearchInput id="users-search" :model-value="searchQuery" layout="grow" :placeholder="tGlobal('admin.users.search')" :show-icon="true" background="primary" focus-border="primary" @update:model-value="handleSearchQuery"/>
            <div class="users-filter-menu-wrap">
              <HoverTooltip :text="usersFiltersTooltip" wrap>
                <FilterMenu
                  v-model="usersFilters"
                  class="users-filter-menu"
                  :fields="usersFilterFields"
                  :trigger-label="tGlobal('components.filterMenu.trigger')"
                  apply-on-change
                />
              </HoverTooltip>
            </div>
          </div>
          <div class="actions-wrapper">
            <IconActionButton
              v-for="action in toolbarActions"
              :key="action.id"
              :icon="action.icon"
              :icon-size="20"
              :size="isMdUp ? 'md' : 'lg'"
              :text="action.text"
              @mouseenter="action.prefetch"
              @focusin="action.prefetch"
              @click="action.run"
            />
          </div>
        </div>

    <AlphabetFilter
      v-model="letterFilter"
      alphabet="all"
      class="users-alphabet-filter"
    />
    <LoadingContentArea :loading="isLoadingUsers">
    <DataTable :items="rows" :columns="columns" :items-per-page="rowsPerPage" :current-page="currentPage" :total-items="totalUsers" :get-item-key="getItemKey" :enable-pagination="true" @update:current-page="handlePageChange">
      <template #cell-user="{ item }">
        <div class="d-flex align-items-center gap-3">
          <UserAvatar :user-ref="item.public_id" :custom-avatar-url="item.avatar_url" :title="item.user" :size="32" :first-name="item.first_name" :last-name="item.last_name" show-online-status show-presence-tooltip />
          <div class="d-flex flex-column">
            <div class="d-flex align-items-center gap-2 flex-wrap">
              <span class="fw-semibold">{{ item.user }}</span>
              <span v-if="!item.is_active" class="user-status-badge user-status-badge--suspended">{{ tGlobal('admin.users.suspended') }}</span>
            </div>
            <small class="text-muted">{{ item.username }} · {{ item.email }}</small>
          </div>
        </div>
      </template>

      <template #cell-date_joined="{ item }">
        {{ item.date_joined ? formatDateShort(item.date_joined) : '—' }}
      </template>

      <template #cell-last_activity="{ item }">
        <span v-if="item.is_online" class="presence-online">{{ tGlobal('admin.users.presenceOnline') }}</span>
        <span v-else-if="item.last_seen">{{ formatDateTime(item.last_seen) }}</span>
        <span v-else class="text-muted">—</span>
      </template>

      <template #cell-role="{ item }">
        {{ item.role?.name || tGlobal('admin.users.roleUnassigned') }}
      </template>

      <template #cell-role_groups="{ item }">
        <span v-if="!item.role_groups?.length" class="text-muted">—</span>
        <HoverTooltip v-else wrap :text="formatRoleGroupsTooltip(item.role_groups)">
          <span class="role-groups-count" :aria-label="formatRoleGroupsTooltip(item.role_groups)">
            {{ item.role_groups.length }}
          </span>
        </HoverTooltip>
      </template>

      <template #cell-actions="{ item }">
        <div class="actions-cell">
          <IconActionButton
            :icon="Settings"
            :text="tGlobal('admin.users.settingsAria')"
            :aria-label="[tGlobal('admin.users.settingsAria'), item.user].join(' ')"
            :size="isSmUp ? 'sm' : 'lg'"
            @click="openUserSettings(item)"
          />
        </div>
      </template>
    </DataTable>
    </LoadingContentArea>

    <AdminUserSettingsModal v-if="showUserSettings" v-model:show="showUserSettings" :user-ref="selectedUserRef" :roles="roles" :role-groups="roleGroups" @saved="loadUsers()" @deleted="loadUsers()"/>
    <AdminUserCreateModal v-if="showUserCreate" v-model:show="showUserCreate" :roles="roles" :role-groups="roleGroups" @created="handleUserCreated"/>
        </div>
      </div>
  </div>
</template>

<style scoped lang="scss">
@import './admin-page.scss';

.loading-container {
  min-height: min(400px, 50dvh);
}

.users-shell {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.users-alphabet-filter {
  margin: 0.25rem 0 0.5rem;
}

:deep(.users-breadcrumbs) {
  margin-bottom: 0;
}

.role-groups-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.5rem;
  height: 1.5rem;
  padding: 0 0.25rem;
  border-radius: 50%;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1;
  background: var(--bs-secondary-bg-subtle, var(--color-secondary-background));
  color: var(--color-primary-text);
}

.presence-online {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  color: var(--bs-success, #198754);
  font-weight: 500;

  &::before {
    content: '';
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background-color: currentColor;
  }
}

.filters-wrapper {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 0.75rem;
  flex: 1 1 auto;
  min-width: 0;
}

.users-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 0.75rem;

  .filters-wrapper {
    display: flex;
    align-items: flex-end;
    flex-wrap: wrap;
    gap: 0.75rem;
    min-width: 0;
  }

  :deep(.search-input) {
    --search-input-font-size: 0.875rem;
  }

  @media (width < $ui-bp-md) {
    grid-template-columns: 1fr;

    .actions-wrapper {
      width: 100%;
      justify-content: flex-start;
    }
  }
}

.users-filter-menu-wrap {
  flex: 0 0 220px;
  width: 220px;
  max-width: 100%;

  :deep(.filter-menu) {
    width: 100%;
    min-width: 220px;
  }

  :deep(.hover-tooltip) {
    display: contents;
  }

  @media (width < $ui-bp-md) {
    flex: 1 1 auto;
    width: 100%;

    :deep(.filter-menu) {
      min-width: 0;
    }
  }
}

.users-filter-menu {
  width: 100%;
  min-width: 220px;

  --filter-menu-trigger-font-size: 0.875rem;
  --select-box-font-size: 0.875rem;
  --select-box-trigger-min-height: 38px;

  :deep(.filter-menu__trigger) {
    min-height: 38px;
    height: 38px;
    padding: 0 0.75rem;
  }
}

.users-toolbar .actions-wrapper {
  align-items: flex-end;
  flex-shrink: 0;

  :deep(.hover-tooltip) {
    flex: 0 0 auto;
  }
}

.user-status-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  line-height: 1.2;

  &--suspended {
    color: var(--bs-warning-text-emphasis, #997404);
    background: color-mix(in srgb, var(--bs-warning, #ffc107) 18%, transparent);
  }
}
</style>