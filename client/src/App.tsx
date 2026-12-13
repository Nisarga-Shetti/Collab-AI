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
  ArrowRight,
  Sparkles,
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

const menuGroups = [
  {
    title: 'WORKSPACE',
    items: [
      { name: 'Overview', icon: LayoutDashboard },
      { name: 'Messages', icon: MessageSquare },
      { name: 'Projects', icon: FolderKanban },
      { name: 'Tasks', icon: ClipboardList },
      { name: 'Meetings', icon: CalendarDays }
    ]
  },
  {
    title: 'PEOPLE & ACTIVITY',
    items: [
      { name: 'Team Members', icon: Users },
      { name: 'Activity Feed', icon: ActivityIcon },
      { name: 'Team Activity Dashboard', icon: ActivityIcon }
    ]
  },
  {
    title: 'AI & PREFERENCES',
    items: [
      { name: 'AI Assistant', icon: Bot },
      { name: 'Settings', icon: Settings }
    ]
  }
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

  const [completionTrends, setCompletionTrends] =
    useState<CompletionTrend[]>([])
  const [trendsLoading, setTrendsLoading] = useState(true)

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

  const completionPercentage = tasks.length > 0
    ? Math.round((completedCount / tasks.length) * 100)
    : 0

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
      icon: FolderKanban,
      accent: 'text-violet-400',
      background: 'bg-violet-500/10'
    },
    {
      title: 'Completed Projects',
      value: completedProjects,
      icon: CheckCircle2,
      accent: 'text-emerald-400',
      background: 'bg-emerald-500/10'
    },
    {
      title: 'In Progress Projects',
      value: inProgressProjects,
      icon: Clock,
      accent: 'text-blue-400',
      background: 'bg-blue-500/10'
    },
    {
      title: 'Planning Projects',
      value: planningProjects,
      icon: Users,
      accent: 'text-amber-400',
      background: 'bg-amber-500/10'
    }
  ]

  const taskStats = [
    {
      title: 'Total Tasks',
      value: tasks.length,
      icon: ListTodo,
      accent: 'text-violet-400',
      background: 'bg-violet-500/10'
    },
    {
      title: 'Completed Tasks',
      value: completedCount,
      icon: CheckCircle2,
      accent: 'text-emerald-400',
      background: 'bg-emerald-500/10'
    },
    {
      title: 'Pending Tasks',
      value: pendingCount,
      icon: Clock,
      accent: 'text-blue-400',
      background: 'bg-blue-500/10'
    },
    {
      title: 'Overdue Tasks',
      value: overdueCount,
      icon: Circle,
      accent: 'text-red-400',
      background: 'bg-red-500/10'
    }
  ]

  const recentTasks = tasks.slice(0, 5)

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

  const statCard = (item: typeof projectStats[number]) => {
    const Icon = item.icon

    return (
      <div
        key={item.title}
        className="group relative overflow-hidden rounded-2xl
        bg-gradient-to-br from-[#191d2b] to-[#111521]
        border border-white/[0.07]
        p-5 transition-all duration-300
        hover:-translate-y-1 hover:border-violet-500/40
        hover:shadow-xl hover:shadow-violet-950/20"
      >
        {/* Decorative background */}
        <div className="absolute -right-8 -top-8 w-28 h-28
          rounded-full bg-violet-500/[0.06] blur-2xl
          group-hover:bg-violet-500/[0.12] transition" />

        <div className="relative flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-400">
              {item.title}
            </p>

            <h3 className="text-3xl font-bold text-white mt-5 tracking-tight">
              {loading ? '...' : item.value}
            </h3>

            <p className="text-xs text-gray-500 mt-2">
              Workspace statistics
            </p>
          </div>

          <div className={`w-12 h-12 rounded-xl ${item.background}
            flex items-center justify-center
            ring-1 ring-white/[0.05]
            group-hover:scale-110 transition-transform duration-300`}>
            <Icon size={22} className={item.accent} />
          </div>
        </div>

        <div className="absolute bottom-0 left-0 h-[2px] w-0
          bg-gradient-to-r from-violet-500 to-purple-400
          group-hover:w-full transition-all duration-500" />
      </div>
    )
  }

  return (
    <div className="space-y-8">

      {/* Welcome */}
      <div className="relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-5 p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-[#17152b] via-[#111827] to-[#101522] border border-violet-400/15 shadow-[0_20px_60px_rgba(0,0,0,0.22)]">
        <div className="absolute -top-24 -right-16 w-72 h-72 rounded-full bg-violet-600/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-28 right-1/3 w-64 h-64 rounded-full bg-indigo-500/[0.07] blur-3xl pointer-events-none" />
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Sparkles size={17} className="text-violet-400" />
            <span className="text-xs font-semibold uppercase tracking-widest text-violet-400">
              Workspace Overview
            </span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Welcome to CollabAI
          </h2>

          <p className="text-gray-400 mt-2 text-sm">
            Your team's workspace for smarter collaboration.
          </p>
        </div>

        <div className="relative text-xs text-gray-400 bg-black/20 border border-white/[0.08] rounded-2xl px-5 py-4 min-w-40">
          <span className="text-gray-400">Workspace status</span>
          <div className="flex items-center gap-2 mt-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="text-emerald-400 font-medium">Active</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Project Overview */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">Project Overview</h3>
            <p className="text-xs text-gray-500 mt-1">
              Track your team's project performance
            </p>
          </div>

          <button
            onClick={() => onNavigate('Projects')}
            className="text-sm text-violet-400 hover:text-violet-300 flex items-center gap-1"
          >
            View projects <ArrowRight size={15} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {projectStats.map(item => statCard(item))}
        </div>
      </div>
      
      {/* Project Progress */}
      <div className="relative overflow-hidden p-6 sm:p-7 rounded-2xl
        bg-gradient-to-br from-[#191d2b] to-[#111521]
        border border-white/[0.07]">

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-7">
          <div>
            <h3 className="text-lg font-semibold text-white">
              Project Progress
            </h3>
            <p className="text-sm text-gray-500 mt-1">
              Current distribution of your projects
            </p>
          </div>

          <div className="px-3 py-1.5 rounded-lg bg-violet-500/10 border border-violet-500/20">
            <span className="text-xs font-medium text-violet-300">
              {loading ? 'Loading...' : `${totalProjects} Total Projects`}
            </span>
          </div>
        </div>

        {loading ? (
          <p className="text-gray-400 text-sm">Loading project progress...</p>
        ) : totalProjects === 0 ? (
          <p className="text-gray-400 text-sm">
            No projects available yet.
          </p>
        ) : (
          <div className="space-y-7">
            {[
              {
                title: 'Planning',
                count: planningProjects,
                color: 'bg-amber-400',
                textColor: 'text-amber-400',
                dot: 'bg-amber-400'
              },
              {
                title: 'In Progress',
                count: inProgressProjects,
                color: 'bg-blue-500',
                textColor: 'text-blue-400',
                dot: 'bg-blue-400'
              },
              {
                title: 'Completed',
                count: completedProjects,
                color: 'bg-emerald-500',
                textColor: 'text-emerald-400',
                dot: 'bg-emerald-400'
              }
            ].map(item => {
              const percentage = getProjectPercentage(item.count)

              return (
                <div key={item.title}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2.5">
                      <span className={`w-2.5 h-2.5 rounded-full ${item.dot}`} />
                      <span className="text-sm font-medium text-gray-200">
                        {item.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-sm text-gray-400">
                        {item.count} projects
                      </span>
                      <span className={`text-sm font-semibold ${item.textColor}`}>
                        {percentage}%
                      </span>
                    </div>
                  </div>

                  <div className="w-full h-3 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className={`h-full ${item.color} rounded-full transition-all duration-700`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <div className="mt-7 pt-5 border-t border-white/[0.07] flex items-center justify-between">
          <span className="text-xs text-gray-500">
            Project distribution
          </span>
          <span className="text-xs font-medium text-gray-300">
            {loading ? '...' : `${totalProjects} projects tracked`}
          </span>
        </div>
      </div>

      {/* Task Overview */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">Task Overview</h3>
            <p className="text-xs text-gray-500 mt-1">
              Monitor task progress and deadlines
            </p>
          </div>

          <button
            onClick={() => onNavigate('Tasks')}
            className="text-sm text-violet-400 hover:text-violet-300 flex items-center gap-1"
          >
            View tasks <ArrowRight size={15} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {taskStats.map(item => statCard(item))}
        </div>
      </div>

      {/* Task Completion Progress */}
      <div className="relative overflow-hidden p-6 sm:p-7 rounded-2xl
        bg-gradient-to-br from-[#191d2b] to-[#111521]
        border border-white/[0.07]">

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7">
          <div>
            <h3 className="text-lg font-semibold text-white">
              Task Completion
            </h3>
            <p className="text-sm text-gray-500 mt-1">
              Overall team task completion rate
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-violet-500/10 flex items-center justify-center">
              <CheckCircle2 size={21} className="text-violet-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-violet-300 tabular-nums">
                {loading ? '...' : `${completionPercentage}%`}
              </p>
              <p className="text-xs text-gray-500">Completed</p>
            </div>
          </div>
        </div>

        <div className="w-full h-3 rounded-full bg-white/[0.06] overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-violet-600 via-purple-500 to-fuchsia-400 rounded-full transition-all duration-700"
            style={{ width: `${completionPercentage}%` }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-7">
          <div className="p-4 rounded-xl bg-white/[0.025] border border-white/[0.05]">
            <p className="text-xs text-gray-500">Total Tasks</p>
            <p className="text-xl font-semibold text-white mt-2">
              {loading ? '...' : tasks.length}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-emerald-500/[0.04] border border-emerald-500/10">
            <p className="text-xs text-gray-500">Completed</p>
            <p className="text-xl font-semibold text-emerald-400 mt-2">
              {loading ? '...' : completedCount}
            </p>
          </div>

          <div className="col-span-2 sm:col-span-1 p-4 rounded-xl bg-blue-500/[0.04] border border-blue-500/10">
            <p className="text-xs text-gray-500">Remaining</p>
            <p className="text-xl font-semibold text-blue-400 mt-2">
              {loading ? '...' : pendingCount}
            </p>
          </div>
        </div>

        <p className="text-xs text-gray-500 mt-5">
          {loading
            ? 'Loading task progress...'
            : `${completedCount} of ${tasks.length} tasks completed`}
        </p>
      </div>

      {/* Completion Trends */}
      <div className="relative overflow-hidden p-6 sm:p-7 rounded-2xl
        bg-gradient-to-br from-[#191d2b] to-[#111521]
        border border-white/[0.07]">

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-7">
          <div>
            <h3 className="text-lg font-semibold text-white">
              Task Completion Trends
            </h3>
            <p className="text-sm text-gray-500 mt-1">
              Daily completed tasks over the last 30 days
            </p>
          </div>

          <div className="flex items-center gap-2 px-3 py-2 rounded-lg
            bg-violet-500/[0.08] border border-violet-500/20">
            <span className="w-2 h-2 rounded-full bg-violet-400" />
            <span className="text-xs font-medium text-violet-300">
              Completed Tasks
            </span>
          </div>
        </div>

        {trendsLoading ? (
          <div className="h-72 flex items-center justify-center">
            <p className="text-gray-400 text-sm">Loading analytics...</p>
          </div>
        ) : chartData.length === 0 ? (
          <div className="h-72 flex items-center justify-center">
            <p className="text-gray-400 text-sm">
              No completed task trends available yet.
            </p>
          </div>
        ) : (
          <div className="w-full h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 10, right: 12, left: -15, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 5"
                  stroke="#ffffff10"
                  vertical={false}
                />

                <XAxis
                  dataKey="date"
                  stroke="#6b7280"
                  tick={{ fill: '#9ca3af', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickMargin={12}
                />

                <YAxis
                  allowDecimals={false}
                  stroke="#6b7280"
                  tick={{ fill: '#9ca3af', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickMargin={10}
                />

                <Tooltip
                  contentStyle={{
                    backgroundColor: '#151a29',
                    border: '1px solid rgba(167,139,250,0.3)',
                    borderRadius: '12px',
                    color: '#ffffff',
                    padding: '12px 14px',
                    boxShadow: '0 10px 30px rgba(0,0,0,0.25)'
                  }}
                  labelStyle={{
                    color: '#c4b5fd',
                    marginBottom: '5px'
                  }}
                  itemStyle={{
                    color: '#e5e7eb',
                    fontSize: '12px'
                  }}
                  cursor={{
                    stroke: '#a78bfa',
                    strokeDasharray: '4 4'
                  }}
                />

                <Line
                  type="monotone"
                  dataKey="completed"
                  name="Completed Tasks"
                  stroke="#a78bfa"
                  strokeWidth={3}
                  dot={{
                    fill: '#a78bfa',
                    stroke: '#191d2b',
                    strokeWidth: 2,
                    r: 4
                  }}
                  activeDot={{
                    fill: '#c4b5fd',
                    stroke: '#ffffff',
                    strokeWidth: 2,
                    r: 7
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-white/[0.07]">
          <p className="text-xs text-gray-500">
            Daily task completion activity
          </p>
        </div>
      </div>
      
      {/* Recent Tasks */}
      <div className="relative overflow-hidden p-6 sm:p-7 rounded-2xl
        bg-gradient-to-br from-[#191d2b] to-[#111521]
        border border-white/[0.07]
        shadow-[0_12px_40px_rgba(0,0,0,0.15)]">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center
          justify-between gap-3 mb-6">

          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-violet-500/10
                flex items-center justify-center">
                <ListTodo size={17} className="text-violet-400" />
              </div>
              <h3 className="text-lg font-semibold text-white">
                Recent Tasks
              </h3>
            </div>

            <p className="text-xs text-gray-500 mt-2">
              Keep track of the latest workspace activities
            </p>
          </div>

          <button
            onClick={() => onNavigate('Tasks')}
            className="group flex items-center gap-2 text-sm
              font-medium text-violet-400 hover:text-violet-300
              transition-colors"
          >
            View all
            <ArrowRight size={15}
              className="group-hover:translate-x-1 transition-transform" />
          </button>
        </div>

        {/* Task Content */}
        {loading ? (
          <div className="py-10 flex flex-col items-center justify-center">
            <div className="w-7 h-7 border-2 border-violet-500/30
              border-t-violet-400 rounded-full animate-spin" />
            <p className="text-gray-500 text-sm mt-3">
              Loading tasks...
            </p>
          </div>
        ) : recentTasks.length === 0 ? (
          <div className="py-10 text-center rounded-xl
            bg-white/[0.02] border border-dashed border-white/[0.08]">
            <div className="w-11 h-11 mx-auto rounded-xl
              bg-violet-500/10 flex items-center justify-center">
              <ListTodo size={20} className="text-violet-400" />
            </div>
            <p className="text-gray-300 text-sm font-medium mt-3">
              No tasks available
            </p>
            <p className="text-gray-500 text-xs mt-1">
              Create your first task to get started.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {recentTasks.map(task => (
              <div
                key={task.id}
                className="group flex flex-col sm:flex-row
                  sm:items-center justify-between gap-4
                  p-4 rounded-xl bg-[#ffffff04]
                  border border-white/[0.06]
                  hover:bg-violet-500/[0.04]
                  hover:border-violet-500/25
                  transition-all duration-200"
              >
                {/* Task Details */}
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`mt-0.5 w-8 h-8 shrink-0 rounded-lg
                    flex items-center justify-center ${
                      task.status === 'Completed'
                        ? 'bg-emerald-500/10'
                        : task.status === 'In Progress'
                        ? 'bg-blue-500/10'
                        : 'bg-white/[0.05]'
                    }`}>
                    {task.status === 'Completed' ? (
                      <CheckCircle2 size={16} className="text-emerald-400" />
                    ) : task.status === 'In Progress' ? (
                      <Clock size={16} className="text-blue-400" />
                    ) : (
                      <Circle size={16} className="text-gray-500" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <h4 className="font-medium text-sm text-gray-200
                      group-hover:text-white transition-colors truncate">
                      {task.title}
                    </h4>
                    <p className="text-xs text-gray-500 mt-1 truncate">
                      {task.project_name || 'Project'}
                    </p>
                  </div>
                </div>

                {/* Task Labels */}
                <div className="flex items-center gap-2 flex-wrap sm:justify-end">
                  <span
                    className={`text-[11px] font-medium px-3 py-1.5
                      rounded-lg border ${
                        task.priority === 'High'
                          ? 'bg-red-500/10 text-red-400 border-red-500/10'
                          : task.priority === 'Medium'
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/10'
                          : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/10'
                      }`}
                  >
                    {task.priority}
                  </span>

                  <span
                    className={`text-[11px] font-medium px-3 py-1.5
                      rounded-lg border ${
                        task.status === 'Completed'
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/10'
                          : task.status === 'In Progress'
                          ? 'bg-blue-500/10 text-blue-400 border-blue-500/10'
                          : 'bg-white/[0.04] text-gray-400 border-white/[0.06]'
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
      <div className="relative overflow-hidden p-6 sm:p-7 rounded-2xl
        bg-gradient-to-br from-[#191d2b] to-[#111521]
        border border-white/[0.07]
        shadow-[0_12px_40px_rgba(0,0,0,0.15)]">

        {/* Header */}
        <div className="flex items-center gap-3 mb-1">
          <div className="w-8 h-8 rounded-lg bg-violet-500/10
            flex items-center justify-center">
            <Sparkles size={17} className="text-violet-400" />
          </div>

          <h3 className="text-lg font-semibold text-white">
            Quick Access
          </h3>
        </div>

        <p className="text-xs text-gray-500 mb-6 ml-11">
          Jump directly to your workspace tools
        </p>

        {/* Navigation Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            {
              name: 'Projects',
              icon: FolderKanban,
              description: 'Manage your projects',
              color: 'text-violet-400',
              background: 'bg-violet-500/10'
            },
            {
              name: 'Messages',
              icon: MessageSquare,
              description: 'Connect with your team',
              color: 'text-blue-400',
              background: 'bg-blue-500/10'
            },
            {
              name: 'Meetings',
              icon: CalendarDays,
              description: 'Schedule team meetings',
              color: 'text-emerald-400',
              background: 'bg-emerald-500/10'
            },
            {
              name: 'AI Assistant',
              icon: Bot,
              description: 'Get help from AI',
              color: 'text-fuchsia-400',
              background: 'bg-fuchsia-500/10'
            },
            {
              name: 'Tasks',
              icon: ClipboardList,
              description: 'Track your work',
              color: 'text-amber-400',
              background: 'bg-amber-500/10'
            }
          ].map(item => {
            const Icon = item.icon

            return (
              <button
                key={item.name}
                onClick={() => onNavigate(item.name)}
                className="group relative overflow-hidden p-4
                  text-left rounded-xl
                  bg-white/[0.025]
                  border border-white/[0.06]
                  hover:bg-violet-500/[0.06]
                  hover:border-violet-500/30
                  hover:-translate-y-0.5
                  transition-all duration-300"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 shrink-0 rounded-xl
                      ${item.background}
                      flex items-center justify-center
                      group-hover:scale-110 transition-transform duration-300`}>
                      <Icon size={19} className={item.color} />
                    </div>

                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-200
                        group-hover:text-white transition-colors">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-gray-500 mt-1">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <ArrowRight
                    size={16}
                    className="shrink-0 text-gray-600
                      group-hover:text-violet-400
                      group-hover:translate-x-1
                      transition-all duration-300"
                  />
                </div>
              </button>
            )
          })}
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

  // Load notifications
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

      if (knownNotificationIdsRef.current === null) {
        knownNotificationIdsRef.current = newNotifications.map(
          item => item.id
        )
      } else {
        const knownIds = new Set(knownNotificationIdsRef.current)

        const addedNotifications = newNotifications.filter(
          item => !knownIds.has(item.id)
        )

        knownNotificationIdsRef.current = newNotifications.map(
          item => item.id
        )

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
    if (!isLoaded || !isSignedIn) return

    loadNotifications()

    const interval = window.setInterval(() => {
      loadNotifications()
    }, 30000)

    return () => {
      window.clearInterval(interval)
    }
  }, [getToken, isLoaded, isSignedIn])

  // Automatically link accepted team invitation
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

        if (!token) return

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

  // Mark one notification as read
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

  // Mark all notifications as read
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
      <div className="min-h-screen bg-[#090c14] text-white flex selection:bg-violet-500/30">

        {/* Mobile Sidebar Overlay */}
        {sidebarOpen && (
          <button
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 lg:hidden"
            aria-label="Close menu"
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed lg:sticky top-0 inset-y-0 left-0 z-50 w-[270px] h-screen shrink-0 bg-[#0c101a] border-r border-white/[0.07] px-4 py-6 flex flex-col transition-transform duration-300 ${
            sidebarOpen
              ? 'translate-x-0'
              : '-translate-x-full lg:translate-x-0'
          }`}
        >

          {/* Brand Header */}
          <div className="flex items-center justify-between mb-9 px-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-700 flex items-center justify-center shadow-lg shadow-violet-900/30 ring-1 ring-white/10">
                <Bot size={23} className="text-white" />
              </div>

              <div>
                <h1 className="text-xl font-bold tracking-tight text-white">
                  Collab<span className="text-violet-400">AI</span>
                </h1>

                <p className="text-[10px] text-gray-500 tracking-widest uppercase mt-0.5">
                  Team Workspace
                </p>
              </div>
            </div>

            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-2 rounded-lg text-gray-400 hover:bg-white/10"
              aria-label="Close sidebar"
            >
              <X size={20} />
            </button>
          </div>

          {/* Navigation Groups */}
          <nav className="flex-1 min-h-0 space-y-7 overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {menuGroups.map(group => (
              <div key={group.title}>
                <p className="text-[10px] font-bold tracking-[0.18em] text-slate-500 mb-3 px-3">
                  {group.title}
                </p>

                <div className="space-y-1">
                  {group.items.map(item => {
                    const Icon = item.icon
                    const isActive = activeMenu === item.name

                    return (
                      <button
                        key={item.name}
                        onClick={() => {
                          setActiveMenu(item.name)
                          setSidebarOpen(false)
                        }}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                          isActive
                            ? 'bg-gradient-to-r from-violet-600/20 to-indigo-500/10 text-violet-200 border border-violet-400/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]'
                            : 'text-slate-400 border border-transparent hover:bg-white/[0.045] hover:text-slate-100'
                        }`}
                      >
                        <Icon
                          size={18}
                          className={
                            isActive
                              ? 'text-violet-400'
                              : 'text-gray-500'
                          }
                        />

                        <span>{item.name}</span>

                        {isActive && (
                          <span className="ml-auto w-1.5 h-1.5 rounded-full bg-violet-400" />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Sidebar Footer */}
          <div className="mt-auto pt-5 border-t border-white/10">
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-violet-600/15 flex items-center justify-center">
                  <Sparkles size={19} className="text-violet-400" />
                </div>

                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-200">
                    CollabAI Workspace
                  </p>

                  <p className="text-xs text-gray-500 mt-0.5">
                    Work better together.
                  </p>
                </div>
              </div>
            </div>

            <p className="text-[10px] text-gray-600 text-center mt-4 tracking-wider">
              COLLABAI © 2026
            </p>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0">

          {/* Header */}
          <header className="sticky top-0 z-30 min-h-[84px] px-5 lg:px-9 bg-[#090c14]/90 backdrop-blur-2xl border-b border-white/[0.06] flex items-center justify-between gap-4">

            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg text-gray-300 hover:bg-white/10"
                aria-label="Open menu"
              >
                <Menu size={21} />
              </button>

              <div>
                <h2 className="text-lg font-semibold tracking-tight">
                  {activeMenu}
                </h2>

                <p className="text-xs text-gray-500 mt-1">
                  Your collaboration workspace
                </p>
              </div>
            </div>

            {/* Header Actions */}
            <div className="flex items-center gap-3">

              {/* Search */}
              <div className="hidden sm:flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#111827]/80 border border-white/[0.07] focus-within:border-violet-400/40 focus-within:bg-[#151b2a] transition-all">
                <Search size={17} className="text-gray-500" />

                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  onFocus={() => setActiveMenu('Projects')}
                  placeholder="Search projects..."
                  className="bg-transparent outline-none text-sm w-36 lg:w-48 text-gray-200 placeholder:text-gray-600"
                />

                <span className="hidden lg:block text-[10px] text-gray-600 border border-white/10 rounded px-1.5 py-0.5">
                  Search
                </span>
              </div>

              {/* Notifications */}
              <div className="relative">
                <button
                  onClick={() => setShowNotifications(!showNotifications)}
                  className="relative p-2.5 rounded-xl text-gray-300 hover:bg-white/[0.06] transition"
                  aria-label="Notifications"
                >
                  <Bell size={20} />

                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-violet-600 text-white text-[10px] font-semibold flex items-center justify-center border-2 border-[#0b0e17]">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <div className="absolute right-0 top-14 w-80 sm:w-96 bg-[#111827] border border-white/10 rounded-2xl shadow-2xl z-50 overflow-hidden">

                    {/* Notification Header */}
                    <div className="p-4 border-b border-white/[0.07]">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-semibold text-sm">
                            Notifications
                          </h3>

                          <p className="text-xs text-gray-500 mt-1">
                            Stay updated with your workspace
                          </p>
                        </div>

                        <span className="text-xs text-violet-400 bg-violet-500/10 px-2.5 py-1 rounded-full">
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
                        <p className="p-8 text-center text-sm text-gray-500">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map(notification => (
                          <div
                            key={notification.id}
                            className={`p-4 border-b border-white/[0.04] transition ${
                              notification.is_read
                                ? 'hover:bg-white/[0.02]'
                                : 'bg-violet-500/[0.06]'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div className="w-8 h-8 shrink-0 rounded-lg bg-violet-500/10 flex items-center justify-center">
                                <Bell
                                  size={15}
                                  className="text-violet-400"
                                />
                              </div>

                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-gray-200">
                                  {notification.title}
                                </p>

                                <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                                  {notification.message}
                                </p>

                                <p className="text-[10px] text-gray-600 mt-2">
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
                                <span className="w-2 h-2 shrink-0 rounded-full bg-violet-400 mt-1" />
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Close */}
                    <div className="p-3 border-t border-white/[0.07]">
                      <button
                        onClick={() => setShowNotifications(false)}
                        className="w-full py-2 text-sm text-gray-400 hover:text-white hover:bg-white/[0.04] rounded-lg transition"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Profile Avatar */}
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 via-violet-600 to-indigo-700 flex items-center justify-center text-sm font-semibold shadow-lg shadow-violet-900/30 ring-1 ring-white/10">
                N
              </div>
            </div>
          </header>

          {/* Page Content */}
          <section className="p-5 sm:p-6 lg:p-9 max-w-[1700px] mx-auto">
            <Suspense
              fallback={
                <div className="flex items-center justify-center min-h-64 text-violet-400">
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-8 h-8 border-2 border-violet-500/30 border-t-violet-400 rounded-full animate-spin" />
                    <span className="text-sm text-gray-400">
                      Loading page...
                    </span>
                  </div>
                </div>
              }
            >
              {renderPage()}
            </Suspense>
          </section>
        </main>
      </div>
    </VideoCallProvider>
  )
}

export default App