import { useEffect, useRef, useState, lazy, Suspense } from 'react'
import { useAuth } from '@clerk/react'
import { VideoCallProvider } from './context/VideoCallContext'
import {
  LayoutDashboard,
  MessageSquare,
  FolderKanban,
  CalendarDays,
  Bot,
  Settings,
  Search,
  Bell,
  Users,
  Menu,
  X,
  ClipboardList,
  Activity as ActivityIcon,
  CheckCircle2,
  Clock,
  Circle,
  ListTodo,
  ArrowRight
} from 'lucide-react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts'

const TeamDashboard = lazy(() => import('./pages/TeamDashboard'))
const Messages = lazy(() => import('./pages/Messages'))
const Projects = lazy(() => import('./pages/Projects'))
const Meetings = lazy(() => import('./pages/Meetings'))
const AIAssistant = lazy(() => import('./pages/AIAssistant'))
const SettingsPage = lazy(() => import('./pages/Settings'))
const Tasks = lazy(() => import('./pages/Tasks'))
const Activity = lazy(() => import('./pages/Activity'))
const TeamMembers = lazy(() => import('./pages/TeamMembers'))

const menuItems = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Messages', icon: MessageSquare },
  { name: 'Projects', icon: FolderKanban },
  { name: 'Meetings', icon: CalendarDays },
  { name: 'AI Assistant', icon: Bot },
  { name: 'Settings', icon: Settings },
  { name: 'Tasks', icon: ClipboardList },
  { name: 'Activity Feed', icon: ActivityIcon },
  { name: 'Team Members', icon: Users },
  { name: 'Team Activity Dashboard', icon: ActivityIcon }
]

type Project = {
  id: number
  status: string
}

type Task = {
  id: number
  title: string
  description?: string
  status: 'To Do' | 'In Progress' | 'Completed'
  priority: 'Low' | 'Medium' | 'High'
  project_name?: string
  due_date: string | null
}

type Notification = {
  id: number
  user_id: string
  project_id: number | null
  task_id: number | null
  title: string
  message: string
  type: string
  is_read: number
  created_at: string
}

type CompletionTrend = {
  completion_date: string
  completed_tasks: number
}

function Overview({
  onNavigate
}: {
  onNavigate: (page: string) => void
}) {
  const { getToken } = useAuth()

  const [projects, setProjects] = useState<Project[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Analytics state
  const [completionTrends, setCompletionTrends] =
    useState<CompletionTrend[]>([])
  const [trendsLoading, setTrendsLoading] = useState(true)

  // Load dashboard projects and tasks
  useEffect(() => {
    let isMounted = true

    async function fetchDashboardData() {
      try {
        const token = await getToken()

        const headers: Record<string, string> = token
          ? { Authorization: `Bearer ${token}` }
          : {}

        const [projectResponse, taskResponse] = await Promise.all([
          fetch('http://127.0.0.1:5000/api/projects', { headers }),
          fetch('http://127.0.0.1:5000/api/tasks', { headers })
        ])

        if (!projectResponse.ok) {
          throw new Error('Failed to load projects')
        }

        if (!taskResponse.ok) {
          throw new Error('Failed to load tasks')
        }

        const projectData = await projectResponse.json()
        const taskData = await taskResponse.json()

        if (!Array.isArray(projectData.projects)) {
          throw new Error('Invalid projects response')
        }

        if (!Array.isArray(taskData.tasks)) {
          throw new Error('Invalid tasks response')
        }

        if (isMounted) {
          setProjects(projectData.projects)
          setTasks(taskData.tasks)
          setError('')
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load dashboard data'
          )
        }
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    fetchDashboardData()

    return () => {
      isMounted = false
    }
  }, [getToken])

  // Load task completion analytics
  useEffect(() => {
    let isMounted = true

    async function fetchCompletionTrends() {
      try {
        const token = await getToken()

        const response = await fetch(
          'http://127.0.0.1:5000/api/analytics/completion-trends',
          {
            headers: token
              ? { Authorization: `Bearer ${token}` }
              : {}
          }
        )

        if (!response.ok) {
          throw new Error('Failed to load completion trends')
        }

        const data = await response.json()

        if (isMounted && Array.isArray(data.trends)) {
          setCompletionTrends(data.trends)
        }
      } catch (error) {
        console.error('Analytics loading error:', error)
      } finally {
        if (isMounted) {
          setTrendsLoading(false)
        }
      }
    }

    fetchCompletionTrends()

    return () => {
      isMounted = false
    }
  }, [getToken])

  // Task Statistics
  const pendingCount = tasks.filter(
    task => task.status !== 'Completed'
  ).length

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const overdueCount = tasks.filter(task => {
    if (!task.due_date || task.status === 'Completed') {
      return false
    }

    const dueDate = new Date(task.due_date)
    dueDate.setHours(0, 0, 0, 0)

    return dueDate < today
  }).length

  const completedCount = tasks.filter(
    task => task.status === 'Completed'
  ).length

  // Task Completion Percentage
  const completionPercentage = tasks.length > 0
    ? Math.round((completedCount / tasks.length) * 100)
    : 0

  // Project Statistics
  const planningProjects = projects.filter(
    project => project.status?.toLowerCase() === 'planning'
  ).length

  const inProgressProjects = projects.filter(
    project => project.status?.toLowerCase() === 'in progress'
  ).length

  const completedProjects = projects.filter(
    project => project.status?.toLowerCase() === 'completed'
  ).length

  const totalProjects = projects.length

  const getProjectPercentage = (count: number) =>
    totalProjects > 0
      ? Math.round((count / totalProjects) * 100)
      : 0

  const projectStats = [
    {
      title: 'Total Projects',
      value: projects.length,
      icon: FolderKanban
    },
    {
      title: 'Completed Projects',
      value: completedProjects,
      icon: CheckCircle2
    },
    {
      title: 'In Progress Projects',
      value: inProgressProjects,
      icon: Clock
    },
    {
      title: 'Planning Projects',
      value: planningProjects,
      icon: Users
    }
  ]

  // Task Statistics Cards
  const taskStats = [
    {
      title: 'Total Tasks',
      value: tasks.length,
      icon: ListTodo
    },
    {
      title: 'Completed Tasks',
      value: completedCount,
      icon: CheckCircle2
    },
    {
      title: 'Pending Tasks',
      value: pendingCount,
      icon: Clock
    },
    {
      title: 'Overdue Tasks',
      value: overdueCount,
      icon: Circle
    }
  ]

  const recentTasks = tasks.slice(0, 5)

  // Prepare chart data
  const chartData = completionTrends.map(item => {
    const date = String(item.completion_date).slice(0, 10)
    const [year, month, day] = date.split('-').map(Number)

    return {
      date: new Date(year, month - 1, day).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short'
      }),
      completed: Number(item.completed_tasks)
    }
  })

  return (
    <div className="space-y-6">

      {/* Welcome Section */}
      <div>
        <h2 className="text-2xl font-bold">
          Welcome to CollabAI 👋
        </h2>

        <p className="text-gray-400 mt-2">
          Your team's workspace for smarter collaboration.
        </p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Project Overview */}
      <div>
        <h3 className="text-lg font-semibold mb-4">
          Project Overview
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {projectStats.map(item => {
            const Icon = item.icon

            return (
              <div
                key={item.title}
                className="p-5 rounded-2xl bg-[#171225] border border-white/10"
              >
                <div className="flex justify-between text-gray-400 gap-2">
                  <span>{item.title}</span>

                  <Icon
                    size={20}
                    className="text-violet-400"
                  />
                </div>

                <h3 className="text-3xl font-bold mt-4">
                  {loading ? '...' : item.value}
                </h3>
              </div>
            )
          })}
        </div>
      </div>

      {/* Project Progress Overview */}
      <div className="p-6 rounded-2xl bg-[#171225] border border-white/10">
        <h3 className="text-lg font-semibold mb-5">
          Project Progress Overview
        </h3>

        {loading ? (
          <p className="text-gray-400">
            Loading project progress...
          </p>
        ) : totalProjects === 0 ? (
          <p className="text-gray-400">
            No projects available yet.
          </p>
        ) : (
          <div className="space-y-5">
            {[
              {
                title: 'Planning',
                count: planningProjects,
                color: 'bg-yellow-400'
              },
              {
                title: 'In Progress',
                count: inProgressProjects,
                color: 'bg-blue-500'
              },
              {
                title: 'Completed',
                count: completedProjects,
                color: 'bg-green-500'
              }
            ].map(item => (
              <div key={item.title}>
                <div className="flex justify-between mb-2 text-sm">
                  <span className="text-gray-300">
                    {item.title}
                  </span>

                  <span className="text-gray-400">
                    {item.count} ({getProjectPercentage(item.count)}%)
                  </span>
                </div>

                <div className="w-full h-3 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full ${item.color} rounded-full transition-all duration-500`}
                    style={{
                      width: `${getProjectPercentage(item.count)}%`
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <p className="text-sm text-gray-400 mt-5">
          Total: {loading ? '...' : totalProjects} projects
        </p>
      </div>

      {/* Task Overview */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">
            Task Overview
          </h3>

          <button
            onClick={() => onNavigate('Tasks')}
            className="text-violet-400 text-sm hover:text-violet-300"
          >
            View All Tasks →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {taskStats.map(item => {
            const Icon = item.icon

            return (
              <div
                key={item.title}
                className="p-5 rounded-2xl bg-[#171225] border border-white/10"
              >
                <div className="flex justify-between text-gray-400 gap-2">
                  <span>{item.title}</span>

                  <Icon
                    size={20}
                    className="text-violet-400"
                  />
                </div>

                <h3 className="text-3xl font-bold mt-4">
                  {loading ? '...' : item.value}
                </h3>
              </div>
            )
          })}
        </div>
      </div>

      {/* Task Completion Progress */}
      <div className="p-6 rounded-2xl bg-[#171225] border border-white/10">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">
            Task Completion Progress
          </h3>

          <span className="text-violet-400 font-semibold">
            {loading ? '...' : `${completionPercentage}%`}
          </span>
        </div>

        <div className="w-full h-3 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-violet-600 rounded-full transition-all duration-500"
            style={{
              width: `${completionPercentage}%`
            }}
          />
        </div>

        <p className="text-sm text-gray-400 mt-3">
          {loading
            ? 'Loading progress...'
            : `${completedCount} of ${tasks.length} tasks completed`}
        </p>
      </div>

      {/* Task Completion Trends */}
      <div className="p-6 rounded-2xl bg-[#171225] border border-white/10">
        <div className="mb-5">
          <h3 className="text-lg font-semibold">
            Task Completion Trends
          </h3>

          <p className="text-sm text-gray-400 mt-1">
            Daily completed tasks over the last 30 days
          </p>
        </div>

        {trendsLoading ? (
          <p className="text-gray-400">
            Loading analytics...
          </p>
        ) : chartData.length === 0 ? (
          <p className="text-gray-400 py-10 text-center">
            No completed task trends available yet.
          </p>
        ) : (
          <div className="w-full h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#ffffff15"
                />

                <XAxis
                  dataKey="date"
                  stroke="#9ca3af"
                  tick={{ fill: '#9ca3af', fontSize: 12 }}
                />

                <YAxis
                  allowDecimals={false}
                  stroke="#9ca3af"
                  tick={{ fill: '#9ca3af', fontSize: 12 }}
                />

                <Tooltip
                  contentStyle={{
                    backgroundColor: '#171225',
                    border: '1px solid #7c3aed',
                    borderRadius: '12px',
                    color: '#ffffff'
                  }}
                />

                <Line
                  type="monotone"
                  dataKey="completed"
                  name="Completed Tasks"
                  stroke="#a78bfa"
                  strokeWidth={3}
                  dot={{ fill: '#a78bfa', r: 4 }}
                  activeDot={{ r: 7 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Recent Tasks */}
      <div className="p-6 rounded-2xl bg-[#171225] border border-white/10">
        <div className="flex justify-between items-center mb-5">
          <h3 className="text-lg font-semibold">
            Recent Tasks
          </h3>

          <button
            onClick={() => onNavigate('Tasks')}
            className="text-violet-400 text-sm hover:text-violet-300"
          >
            View All →
          </button>
        </div>

        {loading ? (
          <p className="text-gray-400">
            Loading tasks...
          </p>
        ) : recentTasks.length === 0 ? (
          <p className="text-gray-400">
            No tasks available. Create your first task.
          </p>
        ) : (
          <div className="space-y-3">
            {recentTasks.map(task => (
              <div
                key={task.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-white/5 border border-white/10"
              >
                <div>
                  <h4 className="font-medium">
                    {task.title}
                  </h4>

                  <p className="text-sm text-gray-400 mt-1">
                    {task.project_name || 'Project'}
                  </p>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  <span
                    className={`text-xs px-3 py-1 rounded-full ${
                      task.priority === 'High'
                        ? 'bg-red-500/10 text-red-400'
                        : task.priority === 'Medium'
                        ? 'bg-yellow-500/10 text-yellow-400'
                        : 'bg-green-500/10 text-green-400'
                    }`}
                  >
                    {task.priority}
                  </span>

                  <span
                    className={`text-xs px-3 py-1 rounded-full ${
                      task.status === 'Completed'
                        ? 'bg-green-500/10 text-green-400'
                        : task.status === 'In Progress'
                        ? 'bg-blue-500/10 text-blue-400'
                        : 'bg-white/10 text-gray-300'
                    }`}
                  >
                    {task.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Access */}
      <div className="p-6 rounded-2xl bg-[#171225] border border-white/10">
        <h3 className="text-lg font-semibold mb-4">
          Quick Access
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            'Projects',
            'Messages',
            'Meetings',
            'AI Assistant',
            'Tasks'
          ].map(page => (
            <button
              key={page}
              onClick={() => onNavigate(page)}
              className="p-4 text-left rounded-xl bg-white/5 hover:bg-violet-600/20 border border-white/10 flex justify-between items-center"
            >
              {page}

              <ArrowRight size={18} />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function App() {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth()
  const invitationCheckRef = useRef<string | null>(null)

  const [activeMenu, setActiveMenu] = useState('Overview')
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [showNotifications, setShowNotifications] = useState(false)
  const knownNotificationIdsRef = useRef<number[] | null>(null)

  // Load Notifications
  async function loadNotifications() {
    try {
      const token = await getToken()

      const headers: Record<string, string> = token
        ? { Authorization: `Bearer ${token}` }
        : {}

      const response = await fetch(
        'http://127.0.0.1:5000/api/notifications',
        { headers }
      )

      if (!response.ok) {
        throw new Error('Failed to load notifications')
      }

      const data = await response.json()

      const newNotifications: Notification[] = data.notifications || []

      // First load establishes the baseline without showing old notifications.
      if (knownNotificationIdsRef.current === null) {
        knownNotificationIdsRef.current = newNotifications.map(item => item.id)
      } else {
        const knownIds = new Set(knownNotificationIdsRef.current)

        const addedNotifications = newNotifications.filter(
          item => !knownIds.has(item.id)
        )

        knownNotificationIdsRef.current = newNotifications.map(
          item => item.id
        )

        // Check the saved browser notification preference.
        let notificationsEnabled = false

        try {
          const saved = JSON.parse(
            localStorage.getItem('collabai-settings') || '{}'
          )

          notificationsEnabled = saved.notifications === true
        } catch {
          notificationsEnabled = false
        }

        if (
          notificationsEnabled &&
          'Notification' in window &&
          window.Notification.permission === 'granted'
        ) {
          addedNotifications.forEach(item => {
            new window.Notification(item.title, {
              body: item.message,
              tag: `collabai-notification-${item.id}`
            })
          })
        }
      }

      setNotifications(newNotifications)
      setUnreadCount(data.unreadCount || 0)
    } catch (error) {
      console.error('Notification loading error:', error)
    }
  }

  useEffect(() => {
    loadNotifications()

    const interval = window.setInterval(() => {
      loadNotifications()
    }, 30000)

    return () => {
      window.clearInterval(interval)
    }
  }, [getToken])

  // Automatically link an accepted team invitation
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !userId) {
      return
    }

    if (invitationCheckRef.current === userId) {
      return
    }

    invitationCheckRef.current = userId

    async function acceptInvitation() {
      try {
        const token = await getToken()

        if (!token) {
          return
        }

        const response = await fetch(
          'http://127.0.0.1:5000/api/team/accept-invitation',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          }
        )

        const data = await response.json()

        if (response.ok && data.linked) {
          console.log('Team invitation accepted and account linked!')
        }
      } catch (error) {
        console.error('Invitation acceptance error:', error)
      }
    }

    acceptInvitation()
  }, [isLoaded, isSignedIn, userId, getToken])

  // Mark One Notification as Read
  async function markNotificationAsRead(id: number) {
    try {
      const token = await getToken()

      const response = await fetch(
        `http://127.0.0.1:5000/api/notifications/${id}/read`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      if (!response.ok) {
        throw new Error('Failed to mark notification as read')
      }

      await loadNotifications()
    } catch (error) {
      console.error('Mark notification as read error:', error)
    }
  }

  // Mark All Notifications as Read
  async function markAllNotificationsAsRead() {
    try {
      const token = await getToken()

      const response = await fetch(
        'http://127.0.0.1:5000/api/notifications/read-all',
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      if (!response.ok) {
        throw new Error('Failed to mark all notifications as read')
      }

      await loadNotifications()
    } catch (error) {
      console.error('Mark all notifications as read error:', error)
    }
  }

  function renderPage() {
    switch (activeMenu) {
      case 'Messages':
        return <Messages />

      case 'Projects':
        return <Projects initialSearch={search} />

      case 'Tasks':
        return <Tasks />

      case 'Activity Feed':
        return <Activity />

      case 'Team Members':
        return <TeamMembers />

      case 'Team Activity Dashboard':
        return <TeamDashboard />

      case 'Meetings':
        return <Meetings />

      case 'AI Assistant':
        return <AIAssistant />

      case 'Settings':
        return <SettingsPage />

      default:
        return <Overview onNavigate={setActiveMenu} />
    }
  }

  return (
    <VideoCallProvider>
      <div className="min-h-screen bg-[#0b0814] text-white flex">

        {/* Mobile Sidebar Overlay */}
        {sidebarOpen && (
          <button
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-black/60 z-40 lg:hidden"
            aria-label="Close menu"
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-[#110d1d] border-r border-white/10 p-5 flex flex-col transition-transform ${
            sidebarOpen
              ? 'translate-x-0'
              : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <div className="flex items-center justify-between mb-10">
            <h1 className="text-2xl font-bold text-violet-400">
              CollabAI
            </h1>

            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden"
            >
              <X />
            </button>
          </div>

          <p className="text-xs uppercase text-gray-500 mb-4">
            Workspace
          </p>

          {/* Navigation */}
          <nav className="space-y-2">
            {menuItems.map(item => {
              const Icon = item.icon

              return (
                <button
                  key={item.name}
                  onClick={() => {
                    setActiveMenu(item.name)
                    setSidebarOpen(false)
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition ${
                    activeMenu === item.name
                      ? 'bg-violet-600 text-white'
                      : 'text-gray-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon size={19} />

                  {item.name}
                </button>
              )
            })}
          </nav>

          {/* Sidebar Footer */}
          <div className="mt-auto p-4 rounded-xl bg-violet-600/10 border border-violet-500/20">
            <Bot className="text-violet-400 mb-2" />

            <p className="font-medium">
              CollabAI Workspace
            </p>

            <p className="text-xs text-gray-400 mt-1">
              Work better together.
            </p>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0">

          {/* Header */}
          <header className="min-h-20 px-5 lg:px-8 border-b border-white/10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden"
              >
                <Menu />
              </button>

              <div>
                <h2 className="text-lg font-semibold">
                  {activeMenu}
                </h2>

                <p className="text-xs text-gray-500">
                  Your collaboration workspace
                </p>
              </div>
            </div>

            {/* Header Search */}
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl bg-[#171225] border border-white/10">
                <Search
                  size={17}
                  className="text-gray-400"
                />

                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  onFocus={() => setActiveMenu('Projects')}
                  placeholder="Search projects..."
                  className="bg-transparent outline-none text-sm w-40"
                />
              </div>

              {/* Notification Button */}
              <div className="relative">
                <button
                  onClick={() => setShowNotifications(!showNotifications)}
                  className="relative p-2 rounded-xl hover:bg-white/10 transition"
                  aria-label="Notifications"
                >
                  <Bell size={20} className="text-gray-300" />

                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-red-500 text-white text-xs flex items-center justify-center">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <div className="absolute right-0 top-12 w-80 sm:w-96 bg-[#171225] border border-white/10 rounded-xl shadow-2xl z-50">

                    {/* Notification Header */}
                    <div className="p-4 border-b border-white/10">
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold">
                          Notifications
                        </h3>

                        <span className="text-xs text-gray-400">
                          {unreadCount} unread
                        </span>
                      </div>

                      {unreadCount > 0 && (
                        <button
                          onClick={markAllNotificationsAsRead}
                          className="text-xs text-violet-400 hover:text-violet-300 mt-3"
                        >
                          Mark all as read
                        </button>
                      )}
                    </div>

                    {/* Notification List */}
                    <div className="max-h-80 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="p-6 text-center text-sm text-gray-400">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map(notification => (
                          <div
                            key={notification.id}
                            className={`p-4 border-b border-white/5 ${
                              notification.is_read
                                ? ''
                                : 'bg-violet-500/10'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div className="mt-1">
                                <Bell
                                  size={16}
                                  className="text-violet-400"
                                />
                              </div>

                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium">
                                  {notification.title}
                                </p>

                                <p className="text-xs text-gray-400 mt-1">
                                  {notification.message}
                                </p>

                                <p className="text-xs text-gray-500 mt-2">
                                  {new Date(notification.created_at).toLocaleString()}
                                </p>

                                {!notification.is_read && (
                                  <button
                                    onClick={() =>
                                      markNotificationAsRead(notification.id)
                                    }
                                    className="text-xs text-violet-400 hover:text-violet-300 mt-2"
                                  >
                                    Mark as read
                                  </button>
                                )}
                              </div>

                              {!notification.is_read && (
                                <span className="w-2 h-2 rounded-full bg-violet-400 mt-1" />
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Close Button */}
                    <div className="p-3 border-t border-white/10">
                      <button
                        onClick={() => setShowNotifications(false)}
                        className="w-full text-sm text-violet-400 hover:text-violet-300"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="w-9 h-9 rounded-full bg-violet-600 flex items-center justify-center">
                N
              </div>
            </div>
          </header>

          {/* Page Content */}
          <section className="p-5 lg:p-8">
            <Suspense
              fallback={
                <div className="flex items-center justify-center min-h-64 text-violet-400">
                  Loading page...
                </div>
              }
            >
              {renderPage()}
            </Suspense>
          </section>
        </main>

{/* Animated CollabAI Mechanical Robot */}
<button
  type="button"
  onClick={() => {
    setActiveMenu('AI Assistant')
    setSidebarOpen(false)
  }}
  aria-label="Open AI Assistant"
  title="Ask AI"
  className="robot-float fixed bottom-2 left-3 z-[60] w-[165px] h-[195px] p-0 border-0 bg-transparent cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 rounded-2xl"
>
  <img
    src="/ai-robot-reference.png"
    alt="CollabAI Mechanical Robot"
    draggable={false}
    className="w-full h-full object-contain pointer-events-none"
  />
</button>

      </div>
    </VideoCallProvider>
  )
}

export default App
