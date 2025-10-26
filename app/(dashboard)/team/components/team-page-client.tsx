'use client'

/**
 * Team Page Client Component - MVP Version
 *
 * Main client-side container for the team page.
 * Manages view state and renders appropriate components.
 */

import { useTeamStore } from '@/lib/stores/team-store'
import MemberList from './member-list'
import TeamOverview from './team-overview'
import MemberDetail from './member-detail'

export default function TeamPageClient() {
  const { currentView } = useTeamStore()

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
      {/* Left sidebar - Member list */}
      <MemberList />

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
