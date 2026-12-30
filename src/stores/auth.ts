import { defineStore } from 'pinia'

import { api, apiMessage } from '@/api/client'
import type { components } from '@/api/schema'

type OwnerUser = components['schemas']['User']

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null as OwnerUser | null,
    loading: false,
  }),
  actions: {
    async login(email: string, password: string) {
      const { data, error } = await api.POST('/api/v1/admin/auth/login', {
        body: { email, password },
      })
      if (error) throw new Error(apiMessage(error))
      this.user = (data?.data ?? null) as OwnerUser | null
    },
    async fetchMe() {
      this.loading = true
      try {
        const { data, error } = await api.GET('/api/v1/admin/auth/me')
        if (error) throw new Error(apiMessage(error))
        this.user = (data?.data ?? null) as OwnerUser | null
      } finally {
        this.loading = false
      }
    },
    async logout() {
      await api.POST('/api/v1/admin/auth/logout')
      this.user = null
    },
  },
})
