'use client'

/**
 * Team Page Client Component - MVP Version
 *
 * Main client-side container for the team page.
 * Manages view state and renders appropriate components.
 */

import { useTeamStore } from '@/lib/stores/team-store'
import MemberSelector from './member-selector'
import TeamOverview from './team-overview'
import MemberDetail from './member-detail'

export default function TeamPageClient() {
  const { currentView } = useTeamStore()

  return (
    <div className="space-y-6">
      {/* Top bar - Member selector */}
      <MemberSelector />

      {/* Main content - Team overview or Member detail */}
      <div className="min-h-[600px]">
        {currentView === 'overview' ? (
          <TeamOverview />
        ) : (
          <MemberDetail />
        )}
      </div>
    </div>
  )
}
