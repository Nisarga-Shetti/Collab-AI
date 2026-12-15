
import { useEffect, useState } from 'react'
import { useAuth } from '@clerk/react'
import {
  Activity as ActivityIcon,
  CheckCircle2,
  MessageSquare,
  Edit,
  Trash2,
  Clock,
  AlertCircle,
  RefreshCw
} from 'lucide-react'

const API = 'http://127.0.0.1:5000/api'

type ActivityItem = {
  id: number
  actor_name: string
  action: string
  description: string
  project_name: string
  task_title: string | null
  created_at: string
}

export default function Activity() {
  const { getToken } = useAuth()

  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [filter, setFilter] = useState('All')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  // Load activities from backend
  const loadActivities = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }

      setError('')

      const token = await getToken()

      const response = await fetch(`${API}/activity`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not load activities')
      }

      setActivities(data.activities || [])
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Something went wrong'
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  // Load activities when page opens
  useEffect(() => {
    loadActivities()
  }, [getToken])

  // Filter activities
  const filteredActivities = activities.filter((item) => {
    if (filter === 'All') return true

    if (filter === 'Tasks') {
      return item.action.startsWith('task_')
    }

    if (filter === 'Comments') {
      return item.action.startsWith('comment_')
    }

    return true
  })

  // Activity icons
  const getIcon = (action: string) => {
    switch (action) {
      case 'task_created':
        return <CheckCircle2 size={18} />

      case 'task_updated':
        return <Edit size={18} />

      case 'task_deleted':
        return <Trash2 size={18} />

      case 'comment_added':
      case 'comment_deleted':
        return <MessageSquare size={18} />

      default:
        return <ActivityIcon size={18} />
    }
  }

  return (
    <div className="space-y-6">

      {/* Page heading */}
      <div>
        <h1 className="text-2xl font-bold text-white">
          Activity Feed
        </h1>

        <p className="mt-1 text-sm text-gray-400">
          Track recent actions across your projects and tasks.
        </p>

        {/* Filter buttons and refresh */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">

          <div className="flex flex-wrap gap-3">
            {['All', 'Tasks', 'Comments'].map((item) => (
              <button
                key={item}
                onClick={() => setFilter(item)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                  filter === item
                    ? 'bg-purple-600 text-white'
                    : 'border border-purple-500/20 bg-[#171326] text-gray-400 hover:text-white'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <button
            onClick={() => loadActivities(true)}
            disabled={refreshing || loading}
            className="flex items-center gap-2 rounded-lg border border-purple-500/30 bg-[#171326] px-4 py-2 text-sm text-purple-300 transition hover:bg-purple-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? 'animate-spin' : ''}
            />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>

        </div>
      </div>

      {/* Loading */}
      {loading ? (
        <p className="text-gray-400">
          Loading activities...
        </p>

      ) : error ? (

        /* Error */
        <div className="flex items-center gap-2 text-red-400">
          <AlertCircle size={18} />
          {error}
        </div>

      ) : filteredActivities.length === 0 ? (

        /* Empty state */
        <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-8 text-center">
          <ActivityIcon
            className="mx-auto mb-3 text-purple-400"
            size={32}
          />

          <h2 className="text-lg font-semibold text-white">
            {activities.length === 0
              ? 'No activities yet'
              : `No ${filter.toLowerCase()} activities found`}
          </h2>

          <p className="mt-2 text-sm text-gray-400">
            {activities.length === 0
              ? 'Create, update, or delete a task to see activity here.'
              : 'Try selecting another filter to see more activities.'}
          </p>
        </div>

      ) : (

        /* Activity list */
        <div className="space-y-3">
          {filteredActivities.map((item) => (
            <div
              key={item.id}
              className="flex gap-4 rounded-xl border border-purple-500/20 bg-[#171326] p-4 transition hover:border-purple-500/50"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-purple-500/15 text-purple-400">
                {getIcon(item.action)}
              </div>

              <div className="min-w-0 flex-1">

                <p className="mb-1 text-xs font-semibold text-purple-400">
                  {item.actor_name || 'Team member'}
                </p>
                
                <p className="text-sm font-medium text-white">
                  {item.description}
                </p>

                <p className="mt-1 text-xs text-purple-300">
                  Project: {item.project_name}
                </p>

                <p className="mt-2 flex items-center gap-1 text-xs text-gray-500">
                  <Clock size={13} />
                  {new Date(item.created_at).toLocaleString()}
                </p>

              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  )
}
