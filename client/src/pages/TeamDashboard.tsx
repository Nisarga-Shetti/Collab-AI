
import { useEffect, useState } from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts'
import { useAuth } from '@clerk/react'
import {
  Activity,
  CheckCircle2,
  ListTodo,
  Users,
  RefreshCw,
  AlertCircle,
  TrendingUp,
  FolderKanban,
  Target,
  MessageSquare,
  Edit,
  Trash2
} from 'lucide-react'

const API = 'http://127.0.0.1:5000/api'

type Task = {
  id: number
  title: string
  assigned_to: string | null
  status: 'To Do' | 'In Progress' | 'Completed'
  priority: 'Low' | 'Medium' | 'High'
  due_date: string | null
}

type TeamMember = {
  id: number
  name: string
  role: string
}

type ActivityItem = {
  id: number
  action: string
  description: string
  project_name: string
  task_title: string | null
  created_at: string
}

export default function TeamDashboard() {
  const { getToken } = useAuth()

  const [tasks, setTasks] = useState<Task[]>([])
  const [members, setMembers] = useState<TeamMember[]>([])
  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  // LOAD DASHBOARD DATA
  const loadDashboard = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }

      setError('')

      const token = await getToken()

      if (!token) {
        throw new Error('Please sign in to access the team dashboard.')
      }

      const headers = {
        Authorization: `Bearer ${token}`
      }

      const [
        taskResponse,
        memberResponse,
        activityResponse
      ] = await Promise.all([
        fetch(`${API}/tasks`, { headers }),
        fetch(`${API}/team`, { headers }),
        fetch(`${API}/activity?limit=10`, { headers })
      ])

      const taskData = await taskResponse.json()
      const memberData = await memberResponse.json()
      const activityData = await activityResponse.json()

      if (!taskResponse.ok) {
        throw new Error(taskData.message || 'Could not load tasks')
      }

      if (!memberResponse.ok) {
        throw new Error(memberData.message || 'Could not load team members')
      }

      if (!activityResponse.ok) {
        throw new Error(activityData.message || 'Could not load activities')
      }

      if (taskData.role?.toLowerCase() !== 'admin') {
        setTasks([])
        setMembers([])
        setActivities([])
        throw new Error('Only Admins can access the Team Activity Dashboard.')
      }

      setTasks(taskData.tasks || [])
      setMembers(memberData.members || [])
      setActivities(activityData.activities || [])

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load team dashboard'
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [getToken])

  // TEAM STATISTICS
  const totalTasks = tasks.length

  const pendingTasks = tasks.filter(
    task => task.status === 'To Do'
  ).length

  const inProgressTasks = tasks.filter(
    task => task.status === 'In Progress'
  ).length

  const completedTasks = tasks.filter(
    task => task.status === 'Completed'
  ).length

  const completionPercentage = totalTasks > 0
    ? Math.round((completedTasks / totalTasks) * 100)
    : 0

  const totalMembers = members.length
  const totalActivities = activities.length

  // OVERDUE TASK STATISTICS
  const today = new Date()

  const todayString = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0')
  ].join('-')

  const overdueTasks = tasks.filter(task => {
    if (!task.due_date || task.status === 'Completed') {
      return false
    }

    return String(task.due_date).slice(0, 10) < todayString
  })

  const overdueCount = overdueTasks.length

  const overduePercentage = totalTasks > 0
    ? Math.round((overdueCount / totalTasks) * 100)
    : 0

  // MEMBER WORKLOAD
  const memberWorkload = members.map(member => {
    const assignedTasks = tasks.filter(
      task => task.assigned_to === member.name
    )

    const completed = assignedTasks.filter(
      task => task.status === 'Completed'
    ).length

    const inProgress = assignedTasks.filter(
      task => task.status === 'In Progress'
    ).length

    const pending = assignedTasks.filter(
      task => task.status === 'To Do'
    ).length

    const memberOverdue = assignedTasks.filter(task => {
      if (!task.due_date || task.status === 'Completed') {
        return false
      }

      return String(task.due_date).slice(0, 10) < todayString
    }).length

    return {
      ...member,
      total: assignedTasks.length,
      completed,
      inProgress,
      pending,
      overdue: memberOverdue
    }
  })

  // TEAM PERFORMANCE INSIGHTS
  const membersWithTasks = memberWorkload.filter(
    member => member.total > 0
  )

  const topPerformer = [...membersWithTasks].sort(
    (a, b) =>
      (b.completed / b.total) - (a.completed / a.total)
  )[0]

  const mostLoadedMember = [...memberWorkload].sort(
    (a, b) => b.total - a.total
  )[0]

  const membersWithPendingTasks = memberWorkload.filter(
    member => member.pending > 0
  ).length

  // TEAM PERFORMANCE ANALYTICS
  const memberCompletionData = memberWorkload.map(member => ({
    name: member.name,
    completed: member.completed,
    inProgress: member.inProgress,
    pending: member.pending,
    total: member.total,
    completion: member.total > 0
      ? Math.round((member.completed / member.total) * 100)
      : 0
  }))

  const workloadDistributionData = memberWorkload
    .filter(member => member.total > 0)
    .map(member => ({
      name: member.name,
      value: member.total
    }))

  const taskStatusData = [
    { name: 'Completed', value: completedTasks },
    { name: 'In Progress', value: inProgressTasks },
    { name: 'To Do', value: pendingTasks }
  ]

  const CHART_COLORS = [
    '#a855f7',
    '#3b82f6',
    '#22c55e',
    '#eab308',
    '#ec4899',
    '#06b6d4'
  ]

  // TASK PRIORITY STATISTICS
  const highPriority = tasks.filter(
    task => task.priority === 'High'
  ).length

  const mediumPriority = tasks.filter(
    task => task.priority === 'Medium'
  ).length

  const lowPriority = tasks.filter(
    task => task.priority === 'Low'
  ).length

  // ACTIVITY ICON
  const getActivityIcon = (action: string) => {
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
        return <Activity size={18} />
    }
  }

  const getActivityColor = (action: string) => {
    if (action.includes('created')) return 'text-green-400'
    if (action.includes('updated')) return 'text-blue-400'
    if (action.includes('deleted')) return 'text-red-400'
    if (action.includes('comment')) return 'text-purple-400'

    return 'text-gray-400'
  }

  const formatDate = (date: string) => {
    return new Date(date).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  // LOADING
  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <RefreshCw
            className="mx-auto mb-3 animate-spin text-purple-400"
            size={30}
          />
          <p className="text-sm text-gray-400">
            Loading team dashboard...
          </p>
        </div>
      </div>
    )
  }

  // ACCESS DENIED
  if (error && error.includes('Only Admins')) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="max-w-md rounded-xl border border-red-500/20 bg-[#171326] p-8 text-center">
          <AlertCircle
            className="mx-auto mb-4 text-red-400"
            size={42}
          />

          <h2 className="text-xl font-bold text-white">
            Access Restricted
          </h2>

          <p className="mt-3 text-sm text-gray-400">
            Only Admins can access the Team Activity Dashboard.
            Please contact your Admin if you need access.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">

      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Team Activity Dashboard
          </h1>
          <p className="mt-1 text-sm text-gray-400">
            Monitor team workload, task progress and recent activities.
          </p>
        </div>

        <button
          onClick={() => loadDashboard(true)}
          disabled={refreshing}
          className="flex items-center gap-2 rounded-lg border border-purple-500/30 bg-[#171326] px-4 py-2 text-sm text-purple-300 transition hover:bg-purple-600 hover:text-white disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={refreshing ? 'animate-spin' : ''}
          />
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {/* ERROR */}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">

        {/* TOTAL MEMBERS */}
        <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">Total Team Members</p>
            <Users className="text-purple-400" size={23} />
          </div>
          <h2 className="mt-3 text-3xl font-bold text-white">
            {totalMembers}
          </h2>
          <p className="mt-2 text-xs text-gray-500">
            Registered team profiles
          </p>
        </div>

        {/* TOTAL TASKS */}
        <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">Total Tasks</p>
            <ListTodo className="text-blue-400" size={23} />
          </div>
          <h2 className="mt-3 text-3xl font-bold text-white">
            {totalTasks}
          </h2>
          <p className="mt-2 text-xs text-gray-500">
            Tasks across your projects
          </p>
        </div>

        {/* COMPLETED TASKS */}
        <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">Completed Tasks</p>
            <CheckCircle2 className="text-green-400" size={23} />
          </div>
          <h2 className="mt-3 text-3xl font-bold text-white">
            {completedTasks}
          </h2>
          <p className="mt-2 text-xs text-gray-500">
            {completionPercentage}% overall completion
          </p>
        </div>

        {/* RECENT ACTIVITIES */}
        <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">Recent Activities</p>
            <Activity className="text-yellow-400" size={23} />
          </div>
          <h2 className="mt-3 text-3xl font-bold text-white">
            {totalActivities}
          </h2>
          <p className="mt-2 text-xs text-gray-500">
            Latest recorded actions
          </p>
        </div>

        {/* OVERDUE TASKS */}
        <div className="rounded-xl border border-red-500/20 bg-[#171326] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">Overdue Tasks</p>
            <AlertCircle className="text-red-400" size={23} />
          </div>
          <h2 className="mt-3 text-3xl font-bold text-red-400">
            {overdueCount}
          </h2>
          <p className="mt-2 text-xs text-gray-500">
            {overduePercentage}% of all tasks are overdue
          </p>
        </div>

      </div>

      {/* TEAM PERFORMANCE INSIGHTS */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-white">
          Team Performance Insights
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">

          {/* TOP PERFORMER */}
          <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-400">Top Performing Member</p>
              <CheckCircle2 className="text-green-400" size={23} />
            </div>
            <h3 className="mt-3 text-xl font-bold text-white">
              {topPerformer ? topPerformer.name : 'No data'}
            </h3>
            <p className="mt-2 text-xs text-gray-500">
              {topPerformer
                ? `${Math.round((topPerformer.completed / topPerformer.total) * 100)}% task completion`
                : 'No assigned tasks yet'}
            </p>
          </div>

          {/* MOST LOADED MEMBER */}
          <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-400">Most Loaded Member</p>
              <Users className="text-blue-400" size={23} />
            </div>
            <h3 className="mt-3 text-xl font-bold text-white">
              {mostLoadedMember && mostLoadedMember.total > 0
                ? mostLoadedMember.name
                : 'No data'}
            </h3>
            <p className="mt-2 text-xs text-gray-500">
              {mostLoadedMember && mostLoadedMember.total > 0
                ? `${mostLoadedMember.total} assigned tasks`
                : 'No assigned tasks yet'}
            </p>
          </div>

          {/* MEMBERS WITH PENDING TASKS */}
          <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-400">Members With Pending Tasks</p>
              <ListTodo className="text-yellow-400" size={23} />
            </div>
            <h3 className="mt-3 text-3xl font-bold text-white">
              {membersWithPendingTasks}
            </h3>
            <p className="mt-2 text-xs text-gray-500">
              Members with tasks yet to complete
            </p>
          </div>

        </div>
      </div>

      {/* OVERALL TEAM PROGRESS */}
      <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">

        <div className="mb-5 flex items-center gap-2">
          <Target size={20} className="text-purple-400" />
          <div>
            <h2 className="font-semibold text-white">
              Overall Team Progress
            </h2>
            <p className="text-xs text-gray-400">
              Current task completion status
            </p>
          </div>
        </div>

        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm text-gray-400">Completion</span>
          <span className="text-lg font-bold text-green-400">
            {completionPercentage}%
          </span>
        </div>

        <div className="h-3 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-green-500 transition-all duration-500"
            style={{ width: `${completionPercentage}%` }}
          />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">

          <div className="rounded-lg bg-yellow-500/10 p-4">
            <p className="text-xs text-gray-400">To Do</p>
            <p className="mt-1 text-2xl font-bold text-yellow-400">
              {pendingTasks}
            </p>
          </div>

          <div className="rounded-lg bg-blue-500/10 p-4">
            <p className="text-xs text-gray-400">In Progress</p>
            <p className="mt-1 text-2xl font-bold text-blue-400">
              {inProgressTasks}
            </p>
          </div>

          <div className="rounded-lg bg-green-500/10 p-4">
            <p className="text-xs text-gray-400">Completed</p>
            <p className="mt-1 text-2xl font-bold text-green-400">
              {completedTasks}
            </p>
          </div>

        </div>
      </div>

      {/* MEMBER WORKLOAD */}
      <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">

        <div className="mb-5 flex items-center gap-2">
          <Users size={20} className="text-purple-400" />
          <div>
            <h2 className="font-semibold text-white">Member Workload</h2>
            <p className="text-xs text-gray-400">
              Assigned tasks and progress for each team member
            </p>
          </div>
        </div>

        {memberWorkload.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-400">
            No assigned tasks available yet.
          </p>
        ) : (
          <div className="space-y-5">
            {memberWorkload.map(member => {
              const percentage = member.total > 0
                ? Math.round((member.completed / member.total) * 100)
                : 0

              return (
                <div key={member.id}>

                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium text-white">
                        {member.name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {member.role}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-sm font-semibold text-white">
                        {member.total} tasks
                      </p>
                      <p className="text-xs text-green-400">
                        {percentage}% completed
                      </p>
                    </div>
                  </div>

                  <div className="flex h-3 overflow-hidden rounded-full bg-white/10">
                    {member.completed > 0 && (
                      <div
                        className="bg-green-500"
                        style={{
                          width: `${(member.completed / member.total) * 100}%`
                        }}
                      />
                    )}

                    {member.inProgress > 0 && (
                      <div
                        className="bg-blue-500"
                        style={{
                          width: `${(member.inProgress / member.total) * 100}%`
                        }}
                      />
                    )}

                    {member.pending > 0 && (
                      <div
                        className="bg-yellow-500"
                        style={{
                          width: `${(member.pending / member.total) * 100}%`
                        }}
                      />
                    )}
                  </div>

                  <div className="mt-2 flex flex-wrap gap-4 text-xs text-gray-400">
                    <span className="text-green-400">
                      Completed: {member.completed}
                    </span>
                    <span className="text-blue-400">
                      In Progress: {member.inProgress}
                    </span>
                    <span className="text-yellow-400">
                      Pending: {member.pending}
                    </span>
                    <span className="text-red-400">
                      Overdue: {member.overdue}
                    </span>
                  </div>

                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* TEAM PERFORMANCE ANALYTICS */}
      <div className="space-y-5">

        <div>
          <h2 className="text-lg font-semibold text-white">
            Team Performance Analytics
          </h2>
          <p className="mt-1 text-xs text-gray-400">
            Visual insights into team productivity and task distribution
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">

          {/* MEMBER TASK COMPLETION */}
          <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
            <h3 className="mb-1 font-semibold text-white">
              Individual Task Progress
            </h3>
            <p className="mb-5 text-xs text-gray-400">
              Completed, in-progress and pending tasks per member
            </p>

            {memberCompletionData.length === 0 ? (
              <p className="py-10 text-center text-sm text-gray-400">
                No team data available.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={memberCompletionData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff15" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#9ca3af', fontSize: 11 }}
                    angle={-15}
                    textAnchor="end"
                    height={65}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#9ca3af', fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#171326',
                      border: '1px solid #6b21a8',
                      borderRadius: '8px',
                      color: '#fff'
                    }}
                  />
                  <Legend />
                  <Bar dataKey="completed" name="Completed" fill="#22c55e" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="inProgress" name="In Progress" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending" name="To Do" fill="#eab308" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* WORKLOAD DISTRIBUTION */}
          <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
            <h3 className="mb-1 font-semibold text-white">
              Workload Distribution
            </h3>
            <p className="mb-5 text-xs text-gray-400">
              Assigned task distribution across team members
            </p>

            {workloadDistributionData.length === 0 ? (
              <p className="py-10 text-center text-sm text-gray-400">
                No assigned tasks available.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={workloadDistributionData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    innerRadius={55}
                    paddingAngle={3}
                    label={({ name, percent }) =>
                      `${name} ${((percent ?? 0) * 100).toFixed(0)}%`
                    }
                  >
                    {workloadDistributionData.map((_, index) => (
                      <Cell
                        key={`workload-${index}`}
                        fill={CHART_COLORS[index % CHART_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#171326',
                      border: '1px solid #6b21a8',
                      borderRadius: '8px',
                      color: '#fff'
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* OVERALL TASK STATUS */}
          <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
            <h3 className="mb-1 font-semibold text-white">
              Overall Task Status
            </h3>
            <p className="mb-5 text-xs text-gray-400">
              Comparison of completed and outstanding tasks
            </p>

            {totalTasks === 0 ? (
              <p className="py-10 text-center text-sm text-gray-400">
                No tasks available.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={taskStatusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={105}
                    innerRadius={60}
                    paddingAngle={3}
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    <Cell fill="#22c55e" />
                    <Cell fill="#3b82f6" />
                    <Cell fill="#eab308" />
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#171326',
                      border: '1px solid #6b21a8',
                      borderRadius: '8px',
                      color: '#fff'
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* TEAM PRODUCTIVITY RANKING */}
          <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
            <h3 className="mb-1 font-semibold text-white">
              Team Productivity Ranking
            </h3>
            <p className="mb-5 text-xs text-gray-400">
              Members ranked by completed task percentage
            </p>

            <div className="space-y-5">
              {[...memberCompletionData]
                .sort((a, b) =>
                  b.completion - a.completion || b.total - a.total
                )
                .map((member, index) => (
                  <div key={member.name}>
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-purple-500/15 text-xs font-bold text-purple-300">
                          {index + 1}
                        </span>
                        <span className="text-sm font-medium text-white">
                          {member.name}
                        </span>
                      </div>
                      <span className="text-sm font-semibold text-green-400">
                        {member.completion}%
                      </span>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-purple-500 transition-all"
                        style={{ width: `${member.completion}%` }}
                      />
                    </div>

                    <p className="mt-1 text-xs text-gray-500">
                      {member.completed} completed out of {member.total} tasks
                    </p>
                  </div>
                ))}

              {memberCompletionData.length === 0 && (
                <p className="py-8 text-center text-sm text-gray-400">
                  No team members available.
                </p>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* TASK PRIORITY */}
      <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">

        <div className="mb-5 flex items-center gap-2">
          <TrendingUp size={20} className="text-purple-400" />
          <div>
            <h2 className="font-semibold text-white">
              Task Priority Overview
            </h2>
            <p className="text-xs text-gray-400">
              Distribution of tasks by priority
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

          <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-4">
            <p className="text-sm text-gray-400">High Priority</p>
            <p className="mt-2 text-2xl font-bold text-red-400">
              {highPriority}
            </p>
          </div>

          <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-4">
            <p className="text-sm text-gray-400">Medium Priority</p>
            <p className="mt-2 text-2xl font-bold text-yellow-400">
              {mediumPriority}
            </p>
          </div>

          <div className="rounded-lg border border-green-500/20 bg-green-500/5 p-4">
            <p className="text-sm text-gray-400">Low Priority</p>
            <p className="mt-2 text-2xl font-bold text-green-400">
              {lowPriority}
            </p>
          </div>

        </div>
      </div>

      {/* RECENT TEAM ACTIVITY */}
      <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">

        <div className="mb-5 flex items-center gap-2">
          <Activity size={20} className="text-purple-400" />
          <div>
            <h2 className="font-semibold text-white">
              Recent Team Activity
            </h2>
            <p className="text-xs text-gray-400">
              Latest recorded task and comment actions
            </p>
          </div>
        </div>

        {activities.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-400">
            No recent activity available.
          </p>
        ) : (
          <div className="space-y-4">
            {activities.map(item => (
              <div
                key={item.id}
                className="flex items-start gap-3 border-b border-white/5 pb-4 last:border-0 last:pb-0"
              >
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/5 ${getActivityColor(item.action)}`}>
                  {getActivityIcon(item.action)}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-sm text-white">
                    {item.description}
                  </p>

                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                    <span className="flex items-center gap-1">
                      <FolderKanban size={12} />
                      {item.project_name}
                    </span>
                    <span>•</span>
                    <span>{formatDate(item.created_at)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* FOOTER */}
      <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-4 text-center">
        <p className="text-xs text-gray-500">
          CollabAI Team Dashboard · Data updates when you refresh
        </p>
      </div>

    </div>
  )
}
