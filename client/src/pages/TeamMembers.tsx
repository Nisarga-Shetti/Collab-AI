
import { useEffect, useState } from 'react'
import { useAuth } from '@clerk/react'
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
  AlertCircle
} from 'lucide-react'

const API = 'http://127.0.0.1:5000/api'

type TeamMember = {
  id: number
  name: string
  email: string | null
  role: string
  user_id: string | null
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
    role: 'Member'
  })

  const loadMembers = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }

      setError('')

      const token = await getToken()

      const response = await fetch(`${API}/team`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not load team members')
      }

      setMembers(data.members || [])

      const taskResponse = await fetch(`${API}/tasks`, {
        headers: {
            Authorization: `Bearer ${token}`
        }
        })

        const taskData = await taskResponse.json()

        if (!taskResponse.ok) {
        throw new Error(taskData.message || 'Could not load task statistics')
        }

        setTasks(taskData.tasks || [])

    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Something went wrong'
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadMembers()
  }, [getToken])

  const resetForm = () => {
    setForm({
      name: '',
      email: '',
      role: 'Member'
    })
    setEditingId(null)
    setShowForm(false)
  }

  const openEditForm = (member: TeamMember) => {
    setForm({
      name: member.name,
      email: member.email || '',
      role: member.role || 'Member'
    })

    setEditingId(member.id)
    setShowForm(true)
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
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
            role: form.role
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not save team member')
      }

      resetForm()
      await loadMembers()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not save team member'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (member: TeamMember) => {
    if (member.role === 'Admin') {
      setError('The Admin account cannot be deleted from this page.')
      return
    }

    if (!window.confirm(`Delete ${member.name} from your team?`)) {
      return
    }

    try {
      setError('')

      const token = await getToken()

      const response = await fetch(`${API}/team/${member.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`
        }
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not delete team member')
      }

      await loadMembers()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not delete team member'
      )
    }
  }

  const filteredMembers = members.filter((member) =>
    `${member.name} ${member.email || ''} ${member.role}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )

  const connectedCount = members.filter(
    (member) => member.user_id
  ).length

  const getMemberTaskStats = (memberName: string) => {
    const memberTasks = tasks.filter(
        (task) => task.assigned_to === memberName
    )

    return {
        total: memberTasks.length,
        pending: memberTasks.filter(
        (task) => task.status === 'To Do'
        ).length,
        inProgress: memberTasks.filter(
        (task) => task.status === 'In Progress'
        ).length,
        completed: memberTasks.filter(
        (task) => task.status === 'Completed'
        ).length
    }
  }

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

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">Total Members</p>
            <Users className="text-purple-400" size={22} />
          </div>
          <h2 className="mt-3 text-3xl font-bold text-white">
            {members.length}
          </h2>
        </div>

        <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">Connected Accounts</p>
            <CheckCircle2 className="text-green-400" size={22} />
          </div>
          <h2 className="mt-3 text-3xl font-bold text-white">
            {connectedCount}
          </h2>
        </div>

        <div className="rounded-xl border border-purple-500/20 bg-[#171326] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">Pending Accounts</p>
            <Clock className="text-yellow-400" size={22} />
          </div>
          <h2 className="mt-3 text-3xl font-bold text-white">
            {members.length - connectedCount}
          </h2>
        </div>
      </div>

      {/* Error */}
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

      {/* Add / Edit form */}
      {showForm && (
        <div className="rounded-xl border border-purple-500/30 bg-[#171326] p-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">
              {editingId ? 'Edit Team Member' : 'Add Team Member'}
            </h2>

            <button
              onClick={resetForm}
              className="text-gray-400 hover:text-white"
            >
              <X size={20} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-2 block text-sm text-gray-300">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) =>
                  setForm({ ...form, name: e.target.value })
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
                  setForm({ ...form, email: e.target.value })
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
                  setForm({ ...form, role: e.target.value })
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
        <p className="text-gray-400">Loading team members...</p>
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
          {filteredMembers.map((member) => (
            <div
              key={member.id}
              className="rounded-xl border border-purple-500/20 bg-[#171326] p-5 transition hover:border-purple-500/50"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-purple-500/20 text-lg font-bold text-purple-300">
                  {member.name.charAt(0).toUpperCase()}
                </div>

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

              <h3 className="mt-4 text-lg font-semibold text-white">
                {member.name}
              </h3>

              <p className="mt-1 flex items-center gap-2 text-sm text-gray-400">
                <Mail size={14} />
                {member.email || 'No email added'}
              </p>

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
                ) : (
                  <span className="flex items-center gap-1 text-xs text-yellow-400">
                    <Clock size={14} />
                    Pending
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  )
}
