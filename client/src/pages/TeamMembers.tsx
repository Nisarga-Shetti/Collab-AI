import { useEffect, useState } from 'react'
import { useAuth } from '@clerk/react'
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

import {
  Users,
  UserPlus,
  Search,
  RefreshCw,
  Edit,
  Trash2,
  X,
  Mail,
  Shield,
  CheckCircle2,
  Clock,
  AlertCircle,
  Trophy,
  Target,
  BarChart3,
  PieChart as PieChartIcon
} from 'lucide-react'

const API = 'http://127.0.0.1:5000/api'

type TeamMember = {
  id: number
  name: string
  email: string | null
  role: string
  user_id: string | null
  invitation_id?: string | null
  invitation_status?: 'not_invited' | 'pending' | 'accepted' | 'revoked' | 'expired'
  invited_at?: string | null
  joined_at?: string | null
  department: string | null
  designation: string | null
  phone: string | null
  joining_date: string | null
  employment_status: 'Active' | 'Inactive'
  profile_image: string | null
  created_at?: string
}

type Task = {
  id: number
  title: string
  assigned_to: string | null
  status: 'To Do' | 'In Progress' | 'Completed'
}

export default function TeamMembers() {
  const { getToken } = useAuth()

  const [members, setMembers] = useState<TeamMember[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState({
    name: '',
    email: '',
    role: 'Member',
    department: '',
    designation: '',
    phone: '',
    joining_date: '',
    employment_status: 'Active',
    profile_image: ''
  })

  // ==========================================
  // LOAD TEAM MEMBERS AND TASKS
  // ==========================================

  const loadMembers = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }

      setError('')

      const token = await getToken()

      const headers = {
        Authorization: `Bearer ${token}`
      }

      const [memberResponse, taskResponse] = await Promise.all([
        fetch(`${API}/team`, { headers }),
        fetch(`${API}/tasks`, { headers })
      ])

      const memberData = await memberResponse.json()
      const taskData = await taskResponse.json()

      if (!memberResponse.ok) {
        throw new Error(
          memberData.message || 'Could not load team members'
        )
      }

      if (!taskResponse.ok) {
        throw new Error(
          taskData.message || 'Could not load task statistics'
        )
      }

      setMembers(memberData.members || [])
      setTasks(taskData.tasks || [])
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong'
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  // ==========================================
  // SEND TEAM MEMBER INVITATION
  // ==========================================

  const handleInvite = async (member: TeamMember) => {
    if (!member.email) {
      setError('Please add an email address before inviting this member.')
      return
    }

    try {
      setSaving(true)
      setError('')

      const token = await getToken()

      const response = await fetch(
        `${API}/team/${member.id}/invite`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not send invitation')
      }

      await loadMembers(true)
      alert(`Invitation sent to ${member.email}`)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not send invitation'
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================
  // REVOKE TEAM MEMBER INVITATION
  // ==========================================

  const handleRevokeInvitation = async (member: TeamMember) => {
    if (!confirm(`Revoke the invitation sent to ${member.email}?`)) {
      return
    }

    try {
      setSaving(true)
      setError('')

      const token = await getToken()

      const response = await fetch(
        `${API}/team/${member.id}/revoke-invitation`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not revoke invitation')
      }

      await loadMembers(true)
      alert('Invitation revoked successfully.')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not revoke invitation'
      )
    } finally {
      setSaving(false)
    }
  }

  useEffect(() => {
    loadMembers()
  }, [getToken])

  // ==========================================
  // RESET FORM
  // ==========================================

  const resetForm = () => {
    setForm({
      name: '',
      email: '',
      role: 'Member',
      department: '',
      designation: '',
      phone: '',
      joining_date: '',
      employment_status: 'Active',
      profile_image: ''
    })

    setEditingId(null)
    setShowForm(false)
  }

  // ==========================================
  // EDIT MEMBER
  // ==========================================

  const openEditForm = (member: TeamMember) => {
    setForm({
      name: member.name,
      email: member.email || '',
      role: member.role || 'Member',
      department: member.department || '',
      designation: member.designation || '',
      phone: member.phone || '',
      joining_date: member.joining_date
        ? member.joining_date.slice(0, 10)
        : '',
      employment_status: member.employment_status || 'Active',
      profile_image: member.profile_image || ''
    })

    setEditingId(member.id)
    setShowForm(true)
  }

  // ==========================================
  // ADD / UPDATE MEMBER
  // ==========================================

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault()

    if (!form.name.trim()) {
      setError('Member name is required')
      return
    }

    try {
      setSaving(true)
      setError('')

      const token = await getToken()

      const response = await fetch(
        editingId
          ? `${API}/team/${editingId}`
          : `${API}/team`,
        {
          method: editingId ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            name: form.name.trim(),
            email: form.email.trim() || null,
            role: form.role,
            department: form.department.trim() || null,
            designation: form.designation.trim() || null,
            phone: form.phone.trim() || null,
            joining_date: form.joining_date || null,
            employment_status: form.employment_status,
            profile_image: form.profile_image.trim() || null
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message || 'Could not save team member'
        )
      }

      resetForm()
      await loadMembers()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not save team member'
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================
  // DELETE MEMBER
  // ==========================================

  const handleDelete = async (member: TeamMember) => {
    if (member.role === 'Admin') {
      setError(
        'The Admin account cannot be deleted from this page.'
      )
      return
    }

    if (
      !window.confirm(
        `Delete ${member.name} from your team?`
      )
    ) {
      return
    }

    try {
      setError('')

      const token = await getToken()

      const response = await fetch(
        `${API}/team/${member.id}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message || 'Could not delete team member'
        )
      }

      await loadMembers()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not delete team member'
      )
    }
  }

  // ==========================================
  // FILTER MEMBERS
  // ==========================================

  const filteredMembers = members.filter((member) =>
    `${member.name} ${member.email || ''} ${member.role}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )

  // ==========================================
  // ACCOUNT STATISTICS
  // ==========================================

  const connectedCount = members.filter(
    (member) => member.user_id
  ).length

  const pendingCount = members.filter(
    (member) => !member.user_id
  ).length

  // ==========================================
  // MEMBER TASK STATISTICS
  // ==========================================

  const getMemberTaskStats = (memberName: string) => {
    const memberTasks = tasks.filter(
      (task) => task.assigned_to === memberName
    )

    const total = memberTasks.length

    const pending = memberTasks.filter(
      (task) => task.status === 'To Do'
    ).length

    const inProgress = memberTasks.filter(
      (task) => task.status === 'In Progress'
    ).length

    const completed = memberTasks.filter(
      (task) => task.status === 'Completed'
    ).length

    const completionPercentage =
      total > 0
        ? Math.round((completed / total) * 100)
        : 0

    return {
      total,
      pending,
      inProgress,
      completed,
      completionPercentage
    }
  }

  // ==========================================
  // OVERALL TEAM PERFORMANCE
  // ==========================================

  const totalTasks = tasks.length

  const completedTasks = tasks.filter(
    (task) => task.status === 'Completed'
  ).length

  const overallCompletion =
    totalTasks > 0
      ? Math.round((completedTasks / totalTasks) * 100)
      : 0

  // ==========================================
  // HIGHEST-PERFORMING MEMBER
  // ==========================================

  const memberPerformance = members.map((member) => ({
    ...member,
    stats: getMemberTaskStats(member.name)
  }))

  const membersWithTasks = memberPerformance.filter(
    (member) => member.stats.total > 0
  )

  const highestCompletionPercentage =
    membersWithTasks.length > 0
      ? Math.max(
          ...membersWithTasks.map(
            (member) => member.stats.completionPercentage
          )
        )
      : -1

  const topPerformers = membersWithTasks.filter(
    (member) =>
      member.stats.completionPercentage === highestCompletionPercentage
  )

  // ==========================================
  // TEAM ANALYTICS DATA
  // ==========================================

  const taskDistribution = [
    {
      name: 'To Do',
      value: tasks.filter(
        (task) => task.status === 'To Do'
      ).length
    },
    {
      name: 'In Progress',
      value: tasks.filter(
        (task) => task.status === 'In Progress'
      ).length
    },
    {
      name: 'Completed',
      value: tasks.filter(
        (task) => task.status === 'Completed'
      ).length
    }
  ]

  const memberProductivity = memberPerformance
    .filter((member) => member.stats.total > 0)
    .map((member) => ({
      name: member.name,
      completed: member.stats.completed,
      pending: member.stats.pending,
      inProgress: member.stats.inProgress
    }))

  const chartColors = [
    '#a78bfa',
    '#38bdf8',
    '#34d399'
  ]

  // ==========================================
  // UI
  // ==========================================

  return (
    <div className="space-y-6">

      {/* Heading */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Team Members
          </h1>

          <p className="mt-1 text-sm text-gray-400">
            Manage your team and member assignments.
          </p>
        </div>

        <div className="flex gap-3">

          <button
            onClick={() => loadMembers(true)}
            disabled={refreshing || loading}
            className="flex items-center gap-2 rounded-lg border border-purple-500/30 bg-[#171326] px-4 py-2 text-sm text-purple-300 hover:bg-purple-600 hover:text-white disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? 'animate-spin' : ''}
            />
            Refresh
          </button>

          <button
            onClick={() => {
              resetForm()
              setShowForm(true)
            }}
            className="flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700"
          >
            <UserPlus size={17} />
            Add Member
          </button>

        </div>
      </div>

      {/* Summary Cards */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">
              Total Members
            </p>
            <Users className="text-purple-400" size={22} />
          </div>

          <h2 className="mt-3 text-3xl font-bold text-white">
            {members.length}
          </h2>
        </div>

        <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">
              Connected Accounts
            </p>
            <CheckCircle2 className="text-green-400" size={22} />
          </div>

          <h2 className="mt-3 text-3xl font-bold text-white">
            {connectedCount}
          </h2>
        </div>

        <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">
              Pending Accounts
            </p>
            <Clock className="text-yellow-400" size={22} />
          </div>

          <h2 className="mt-3 text-3xl font-bold text-white">
            {pendingCount}
          </h2>
        </div>

        <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">
              Team Completion
            </p>
            <Target className="text-green-400" size={22} />
          </div>

          <h2 className="mt-3 text-3xl font-bold text-white">
            {overallCompletion}%
          </h2>

          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-green-500 transition-all duration-500"
              style={{ width: `${overallCompletion}%` }}
            />
          </div>

          <p className="mt-2 text-xs text-gray-400">
            {completedTasks} of {totalTasks} tasks completed
          </p>
        </div>

      </div>

      {/* Top Performer */}

      {topPerformers.length > 0 && (
        <div className="rounded-xl border border-yellow-500/20 bg-[#171326] p-5">

          <div className="flex items-center gap-3">

            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-yellow-500/10">
              <Trophy className="text-yellow-400" size={23} />
            </div>

            <div>
              <p className="text-sm font-semibold text-white">
                Highest Performing Member
              </p>

              <p className="mt-1 text-sm text-gray-400">
                {topPerformers.map((member) => member.name).join(', ')}
                {' '} · {highestCompletionPercentage}% task completion
              </p>
            </div>

          </div>

        </div>
      )}

      {/* TEAM PERFORMANCE ANALYTICS */}

      <div className="space-y-4">

        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-white">
            <BarChart3 size={22} className="text-purple-400" />
            Team Performance Analytics
          </h2>

          <p className="mt-1 text-sm text-gray-400">
            Visual insights into task distribution and team productivity.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">

          {/* Task Distribution Pie Chart */}

          <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">

            <div className="mb-4 flex items-center gap-2">
              <PieChartIcon size={19} className="text-purple-400" />

              <div>
                <h3 className="font-semibold text-white">
                  Task Distribution
                </h3>

                <p className="text-xs text-gray-400">
                  Breakdown of all team tasks by status
                </p>
              </div>
            </div>

            {totalTasks === 0 ? (

              <div className="flex h-[280px] items-center justify-center text-sm text-gray-400">
                No task data available yet.
              </div>

            ) : (

              <ResponsiveContainer width="100%" height={280}>
                <PieChart>

                  <Pie
                    data={taskDistribution.filter(
                      (item) => item.value > 0
                    )}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    outerRadius={90}
                    innerRadius={55}
                    paddingAngle={4}
                    label={({ name, percent }) =>
                      `${name} ${((percent || 0) * 100).toFixed(0)}%`
                    }
                  >
                    {taskDistribution
                      .filter((item) => item.value > 0)
                      .map((item) => (
                        <Cell
                          key={item.name}
                          fill={
                            item.name === 'To Do'
                              ? chartColors[0]
                              : item.name === 'In Progress'
                                ? chartColors[1]
                                : chartColors[2]
                          }
                        />
                      ))}
                  </Pie>

                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#171326',
                      border: '1px solid rgba(168,85,247,0.3)',
                      borderRadius: '10px',
                      color: '#fff'
                    }}
                    itemStyle={{ color: '#fff' }}
                  />

                  <Legend
                    verticalAlign="bottom"
                    formatter={(value) => (
                      <span className="text-xs text-gray-300">
                        {value}
                      </span>
                    )}
                  />

                </PieChart>
              </ResponsiveContainer>

            )}

            <div className="mt-2 grid grid-cols-3 gap-2">

              {taskDistribution.map((item, index) => (
                <div
                  key={item.name}
                  className="rounded-lg bg-white/5 p-3 text-center"
                >
                  <div
                    className="mx-auto mb-2 h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: chartColors[index]
                    }}
                  />

                  <p className="text-xs text-gray-400">
                    {item.name}
                  </p>

                  <p className="mt-1 text-lg font-bold text-white">
                    {item.value}
                  </p>
                </div>
              ))}

            </div>

          </div>

          {/* Member Productivity Bar Chart */}

          <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">

            <div className="mb-4 flex items-center gap-2">
              <BarChart3 size={19} className="text-purple-400" />

              <div>
                <h3 className="font-semibold text-white">
                  Member Productivity
                </h3>

                <p className="text-xs text-gray-400">
                  Task status comparison for each assigned member
                </p>
              </div>
            </div>

            {memberProductivity.length === 0 ? (

              <div className="flex h-[280px] items-center justify-center text-sm text-gray-400">
                No assigned task data available yet.
              </div>

            ) : (

              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={memberProductivity}
                  margin={{
                    top: 10,
                    right: 10,
                    left: -15,
                    bottom: 35
                  }}
                >

                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#ffffff15"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="name"
                    tick={{
                      fill: '#9ca3af',
                      fontSize: 11
                    }}
                    angle={-25}
                    textAnchor="end"
                    interval={0}
                  />

                  <YAxis
                    allowDecimals={false}
                    tick={{
                      fill: '#9ca3af',
                      fontSize: 11
                    }}
                  />

                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#171326',
                      border: '1px solid rgba(168,85,247,0.3)',
                      borderRadius: '10px',
                      color: '#fff'
                    }}
                    labelStyle={{
                      color: '#fff'
                    }}
                    itemStyle={{
                      color: '#fff'
                    }}
                  />

                  <Legend
                    verticalAlign="top"
                    formatter={(value) => (
                      <span className="text-xs text-gray-300">
                        {value}
                      </span>
                    )}
                  />

                  <Bar
                    dataKey="completed"
                    name="Completed"
                    stackId="tasks"
                    fill="#34d399"
                    radius={[0, 0, 0, 0]}
                  />

                  <Bar
                    dataKey="inProgress"
                    name="In Progress"
                    stackId="tasks"
                    fill="#38bdf8"
                  />

                  <Bar
                    dataKey="pending"
                    name="Pending"
                    stackId="tasks"
                    fill="#a78bfa"
                    radius={[4, 4, 0, 0]}
                  />

                </BarChart>
              </ResponsiveContainer>

            )}

          </div>

        </div>

      </div>

      {/* Error Message */}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
          <AlertCircle size={18} />

          {error}

          <button
            onClick={() => setError('')}
            className="ml-auto"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Search */}

      <div className="relative">
        <Search
          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
          size={18}
        />

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search team members..."
          className="w-full rounded-xl border border-purple-500/20 bg-[#171326] py-3 pl-10 pr-4 text-sm text-white outline-none placeholder:text-gray-500 focus:border-purple-500"
        />
      </div>

      {/* Add / Edit Form */}

      {showForm && (
        <div className="rounded-xl border border-purple-500/30 bg-[#171326] p-6">

          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">
              {editingId
                ? 'Edit Team Member'
                : 'Add Team Member'}
            </h2>

            <button
              onClick={resetForm}
              className="text-gray-400 hover:text-white"
            >
              <X size={20} />
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-4"
          >

            <div>
              <label className="mb-2 block text-sm text-gray-300">
                Full Name *
              </label>

              <input
                type="text"
                required
                value={form.name}
                onChange={(e) =>
                  setForm({
                    ...form,
                    name: e.target.value
                  })
                }
                placeholder="Enter member name"
                className="w-full rounded-lg border border-purple-500/20 bg-[#0f0b1a] px-4 py-3 text-sm text-white outline-none focus:border-purple-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-gray-300">
                Email Address (Optional)
              </label>

              <input
                type="email"
                value={form.email}
                onChange={(e) =>
                  setForm({
                    ...form,
                    email: e.target.value
                  })
                }
                placeholder="member@example.com"
                className="w-full rounded-lg border border-purple-500/20 bg-[#0f0b1a] px-4 py-3 text-sm text-white outline-none focus:border-purple-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-gray-300">
                Role
              </label>

              <select
                value={form.role}
                onChange={(e) =>
                  setForm({
                    ...form,
                    role: e.target.value
                  })
                }
                className="w-full rounded-lg border border-purple-500/20 bg-[#0f0b1a] px-4 py-3 text-sm text-white outline-none focus:border-purple-500"
              >
                <option value="Member">Member</option>
                <option value="Admin">Admin</option>
                <option value="Manager">Manager</option>
                <option value="Developer">Developer</option>
                <option value="Designer">Designer</option>
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm mb-2">Department</label>
                <input
                  type="text"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  placeholder="e.g. Engineering"
                  className="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-sm mb-2">Designation / Job Title</label>
                <input
                  type="text"
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  placeholder="e.g. Software Developer"
                  className="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-sm mb-2">Phone</label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Enter phone number"
                  className="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-sm mb-2">Joining Date</label>
                <input
                  type="date"
                  value={form.joining_date}
                  onChange={(e) => setForm({ ...form, joining_date: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-sm mb-2">Employment Status</label>
                <select
                  value={form.employment_status}
                  onChange={(e) => setForm({ ...form, employment_status: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div>
                <label className="block text-sm mb-2">Profile Image URL</label>
                <input
                  type="url"
                  value={form.profile_image}
                  onChange={(e) => setForm({ ...form, profile_image: e.target.value })}
                  placeholder="https://example.com/photo.jpg"
                  className="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">

              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-purple-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-purple-700 disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : editingId
                    ? 'Save Changes'
                    : 'Add Member'}
              </button>

              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-purple-500/20 px-5 py-2.5 text-sm text-gray-300 hover:bg-white/5"
              >
                Cancel
              </button>

            </div>

          </form>
        </div>
      )}

      {/* Members */}

      {loading ? (

        <p className="text-gray-400">
          Loading team members...
        </p>

      ) : filteredMembers.length === 0 ? (

        <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-8 text-center">

          <Users
            size={34}
            className="mx-auto mb-3 text-purple-400"
          />

          <h2 className="text-lg font-semibold text-white">
            {members.length === 0
              ? 'No team members yet'
              : 'No matching members'}
          </h2>

          <p className="mt-2 text-sm text-gray-400">
            {members.length === 0
              ? 'Add your first team member to get started.'
              : 'Try another search term.'}
          </p>

        </div>

      ) : (

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">

          {filteredMembers.map((member) => {
            const stats = getMemberTaskStats(member.name)

            const isTopPerformer =
              stats.total > 0 &&
              stats.completionPercentage === highestCompletionPercentage

            return (
              <div
                key={member.id}
                className="rounded-xl border border-purple-500/20 bg-[#171326] p-5 transition hover:border-purple-500/50"
              >

                {/* Profile Header */}

                <div className="flex items-start justify-between">

                  {member.profile_image ? (
                    <img
                      src={member.profile_image}
                      alt={member.name}
                      className="h-12 w-12 rounded-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                      }}
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-purple-500/20 text-lg font-bold text-purple-300">
                      {member.name.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div className="flex gap-2">

                    <button
                      onClick={() => openEditForm(member)}
                      title="Edit member"
                      className="rounded-lg p-2 text-gray-400 hover:bg-purple-500/20 hover:text-purple-300"
                    >
                      <Edit size={17} />
                    </button>

                    {member.role !== 'Admin' && (
                      <button
                        onClick={() => handleDelete(member)}
                        title="Delete member"
                        className="rounded-lg p-2 text-gray-400 hover:bg-red-500/10 hover:text-red-400"
                      >
                        <Trash2 size={17} />
                      </button>
                    )}

                  </div>
                </div>

                {/* Member Details */}

                <div className="mt-4 flex flex-wrap items-center gap-2">

                  <h3 className="text-lg font-semibold text-white">
                    {member.name}
                  </h3>

                  {isTopPerformer && (
                    <span className="flex items-center gap-1 rounded-full bg-yellow-500/10 px-2 py-1 text-xs text-yellow-400">
                      <Trophy size={12} />
                      Top Performer
                    </span>
                  )}

                </div>

                <p className="mt-1 flex items-center gap-2 text-sm text-gray-400">
                  <Mail size={14} />
                  {member.email || 'No email added'}
                </p>

                <div className="mt-3 space-y-2">
                  {member.designation && (
                    <p className="text-sm text-gray-300">
                      <span className="text-gray-500">Designation:</span>{' '}
                      {member.designation}
                    </p>
                  )}

                  {member.department && (
                    <p className="text-sm text-gray-300">
                      <span className="text-gray-500">Department:</span>{' '}
                      {member.department}
                    </p>
                  )}
                </div>

                {(member.phone || member.joining_date) && (
                  <div className="mt-3 space-y-2">
                    {member.phone && (
                      <p className="text-sm text-gray-400">
                        Phone: <span className="text-gray-300">{member.phone}</span>
                      </p>
                    )}

                    {member.joining_date && (
                      <p className="text-sm text-gray-400">
                        Joined:{' '}
                        <span className="text-gray-300">
                          {new Date(member.joining_date).toLocaleDateString()}
                        </span>
                      </p>
                    )}
                  </div>
                )}

                {/* Role and Account Status */}

                <div className="mt-4 flex items-center justify-between">

                  <span className="flex items-center gap-1.5 rounded-full bg-purple-500/15 px-3 py-1 text-xs text-purple-300">
                    <Shield size={13} />
                    {member.role}
                  </span>

                  {member.user_id ? (

                    <span className="flex items-center gap-1 text-xs text-green-400">
                      <CheckCircle2 size={14} />
                      Connected
                    </span>

                  ) : member.invitation_status === 'pending' ? (

                    <span className="flex items-center gap-1 text-xs text-yellow-400">
                      <Clock size={14} />
                      Invitation Sent
                    </span>

                  ) : member.invitation_status === 'expired' ? (

                    <span className="flex items-center gap-1 text-xs text-red-400">
                      <AlertCircle size={14} />
                      Invitation Expired
                    </span>

                  ) : (

                    <span className="flex items-center gap-1 text-xs text-gray-400">
                      <Clock size={14} />
                      Not Connected
                    </span>

                  )}

                </div>

                <div className="mt-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      member.employment_status === 'Active'
                        ? 'bg-green-500/10 text-green-400'
                        : 'bg-red-500/10 text-red-400'
                    }`}
                  >
                    {member.employment_status || 'Active'}
                  </span>
                </div>

                {/* Invitation Actions */}

                {!member.user_id && (
                  <div className="mt-4 flex flex-wrap gap-2">

                    {member.invitation_status === 'pending' ? (

                      <button
                        onClick={() => handleRevokeInvitation(member)}
                        disabled={saving}
                        className="rounded-lg border border-red-500/30 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                      >
                        Revoke Invitation
                      </button>

                    ) : member.email ? (

                      <button
                        onClick={() => handleInvite(member)}
                        disabled={saving}
                        className="flex items-center gap-2 rounded-lg bg-purple-600 px-3 py-2 text-xs font-medium text-white hover:bg-purple-700 disabled:opacity-50"
                      >
                        <Mail size={14} />
                        {member.invitation_status === 'revoked'
                          ? 'Send Invitation Again'
                          : 'Invite Member'}
                      </button>

                    ) : (

                      <p className="text-xs text-gray-500">
                        Add an email address to invite this member.
                      </p>

                    )}

                  </div>
                )}

                {/* Member Task Statistics */}

                <div className="mt-5 border-t border-white/10 pt-4">

                  <h4 className="mb-3 text-sm font-medium text-gray-300">
                    Task Statistics
                  </h4>

                  <div className="grid grid-cols-2 gap-3">

                    <div className="rounded-lg bg-purple-500/10 p-3">
                      <p className="text-xs text-gray-400">
                        Total Tasks
                      </p>

                      <p className="mt-1 text-xl font-bold text-white">
                        {stats.total}
                      </p>
                    </div>

                    <div className="rounded-lg bg-yellow-500/10 p-3">
                      <p className="text-xs text-gray-400">
                        Pending
                      </p>

                      <p className="mt-1 text-xl font-bold text-yellow-400">
                        {stats.pending}
                      </p>
                    </div>

                    <div className="rounded-lg bg-blue-500/10 p-3">
                      <p className="text-xs text-gray-400">
                        In Progress
                      </p>

                      <p className="mt-1 text-xl font-bold text-blue-400">
                        {stats.inProgress}
                      </p>
                    </div>

                    <div className="rounded-lg bg-green-500/10 p-3">
                      <p className="text-xs text-gray-400">
                        Completed
                      </p>

                      <p className="mt-1 text-xl font-bold text-green-400">
                        {stats.completed}
                      </p>
                    </div>

                  </div>

                  {/* Completion Progress */}

                  <div className="mt-5">

                    <div className="mb-2 flex items-center justify-between">

                      <span className="text-sm text-gray-400">
                        Task Completion
                      </span>

                      <span className="text-sm font-semibold text-green-400">
                        {stats.completionPercentage}%
                      </span>

                    </div>

                    <div className="h-2.5 overflow-hidden rounded-full bg-white/10">

                      <div
                        className="h-full rounded-full bg-green-500 transition-all duration-500"
                        style={{
                          width: `${stats.completionPercentage}%`
                        }}
                      />

                    </div>

                    <p className="mt-2 text-xs text-gray-500">
                      {stats.completed} of {stats.total} tasks completed
                    </p>

                  </div>

                </div>

              </div>
            )
          })}

        </div>
      )}

    </div>
  )
}
