import { useAuth } from '@clerk/react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Plus,
  Search,
  CheckCircle2,
  Clock,
  Circle,
  ListTodo,
  Pencil,
  Trash2,
  X,
  RefreshCw,
  CalendarDays,
  User,
  FolderKanban,
  Eye,
} from 'lucide-react'

const API = 'http://127.0.0.1:5000/api'

type Project = {
  id: number
  name: string
}

type TeamMember = {
  id: number
  name: string
  email: string | null
  role: string
  user_id: string | null
}

type Task = {
  id: number
  project_id: number
  project_name?: string
  title: string
  description: string
  assigned_to: string | null
  priority: 'Low' | 'Medium' | 'High'
  status: 'To Do' | 'In Progress' | 'Completed'
  due_date: string | null
}

type Comment = {
  id: number
  task_id: number
  author_name: string
  comment: string
  created_at: string
}

type TaskHistoryItem = {
  id: number
  actor_name: string
  action: string
  description: string
  created_at: string
}

const columns = [
  { name: 'To Do', icon: Circle },
  { name: 'In Progress', icon: Clock },
  { name: 'Completed', icon: CheckCircle2 },
] as const

function Tasks() {
  const { getToken } = useAuth()

  async function getAuthHeaders(includeJson = false) {
    const token = await getToken()

    if (!token) {
      throw new Error('Please sign in to continue.')
    }

    return {
      Authorization: `Bearer ${token}`,
      ...(includeJson ? { 'Content-Type': 'application/json' } : {}),
    }
  }

  const [tasks, setTasks] = useState<Task[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([])
  const [userRole, setUserRole] = useState('')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  
  const [sortBy, setSortBy] = useState('newest')
  const [columnPages, setColumnPages] = useState({
    'To Do': 1,
    'In Progress': 1,
    'Completed': 1,
  })

const tasksPerPage = 6

  useEffect(() => {
    setCurrentPage(1)
  }, [search, filter, sortBy])

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)

  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const [newComment, setNewComment] = useState('')
  const [commentsLoading, setCommentsLoading] = useState(false)

  const [taskHistory, setTaskHistory] = useState<TaskHistoryItem[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [commentSaving, setCommentSaving] = useState(false)

  const [projectId, setProjectId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [assignedTo, setAssignedTo] = useState('')
  const [priority, setPriority] = useState<Task['priority']>('Medium')
  const [status, setStatus] = useState<Task['status']>('To Do')
  const [dueDate, setDueDate] = useState('')

  const isAdmin = userRole.toLowerCase() === 'admin'

  async function loadData() {
    try {
      setLoading(true)
      setError('')

      const token = await getToken()

      if (!token) {
        throw new Error('Please sign in to continue.')
      }

      const headers = {
        Authorization: `Bearer ${token}`,
      }

      const [taskResponse, projectResponse, teamResponse] =
        await Promise.all([
          fetch(`${API}/tasks`, { headers }),
          fetch(`${API}/projects`, { headers }),
          fetch(`${API}/team`, { headers }),
        ])

      if (!taskResponse.ok || !projectResponse.ok || !teamResponse.ok) {
        throw new Error('Unable to load tasks, projects, or team members')
      }

      const taskData = await taskResponse.json()
      const projectData = await projectResponse.json()
      const teamData = await teamResponse.json()

      setTasks(taskData.tasks || [])
      setUserRole(taskData.role || '')
      setProjects(projectData.projects || [])
      setTeamMembers(teamData.members || [])
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Something went wrong'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const filteredTasks = useMemo(() => {
    return tasks
      .filter((task) => {
        const searchTerm = search.trim().toLowerCase()

        const matchesSearch =
          task.title.toLowerCase().includes(searchTerm) ||
          (task.project_name || '').toLowerCase().includes(searchTerm) ||
          (task.assigned_to || '').toLowerCase().includes(searchTerm) ||
          task.priority.toLowerCase().includes(searchTerm) ||
          task.status.toLowerCase().includes(searchTerm)

        const matchesFilter =
          filter === 'All' ||
          task.priority === filter ||
          (filter === 'Overdue' &&
            getOverdueDays(task.due_date, task.status) > 0)

        return matchesSearch && matchesFilter
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'oldest':
            return a.id - b.id

          case 'due_earliest':
            return (a.due_date || '9999-12-31').localeCompare(
              b.due_date || '9999-12-31'
            )

          case 'due_latest':
            return (b.due_date || '0000-01-01').localeCompare(
              a.due_date || '0000-01-01'
            )

          case 'priority':
            return (
              ['High', 'Medium', 'Low'].indexOf(a.priority) -
              ['High', 'Medium', 'Low'].indexOf(b.priority)
            )

          case 'newest':
          default:
            return b.id - a.id
        }
      })
  }, [tasks, search, filter, sortBy])

  const totalPages = Math.ceil(filteredTasks.length / tasksPerPage)

  const paginatedTasks = filteredTasks.slice(
    (currentPage - 1) * tasksPerPage,
    currentPage * tasksPerPage
  )

  const todoCount = tasks.filter(
    (task) => task.status === 'To Do'
  ).length

  const progressCount = tasks.filter(
    (task) => task.status === 'In Progress'
  ).length

  const completedCount = tasks.filter(
    (task) => task.status === 'Completed'
  ).length

  const overdueCount = tasks.filter(
    (task) => getOverdueDays(task.due_date, task.status) > 0
  ).length

  function resetForm() {
    setTitle('')
    setDescription('')
    setProjectId('')
    setAssignedTo('')
    setPriority('Medium')
    setStatus('To Do')
    setDueDate('')
    setEditingId(null)
    setShowForm(false)
  }

  function openTaskDetails(task: Task) {
    setSelectedTask(task)
    setComments([])
    setNewComment('')
    setTaskHistory([])
    setHistoryError('')
    loadComments(task.id)
    loadTaskHistory(task.id)
  }

  function closeTaskDetails() {
    setSelectedTask(null)
    setComments([])
    setNewComment('')
    setTaskHistory([])
    setHistoryError('')
  }

  async function loadComments(taskId: number) {
    try {
      setCommentsLoading(true)

      const headers = await getAuthHeaders()

      const response = await fetch(
        `${API}/activity?taskId=${taskId}&limit=100`,
        {
          headers,
          cache: 'no-store'
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Unable to load comments')
      }

      setComments(result.comments || [])
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load comments'
      )
    } finally {
      setCommentsLoading(false)
    }
  }

  async function loadTaskHistory(taskId: number) {
    try {
      setHistoryLoading(true)
      setHistoryError('')

      const headers = await getAuthHeaders()

      const response = await fetch(
        `${API}/activity?taskId=${taskId}&limit=100`,
        { headers }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Unable to load task history')
      }

      setTaskHistory(result.activities || [])
    } catch (err) {
      setHistoryError(
        err instanceof Error ? err.message : 'Unable to load task history'
      )
    } finally {
      setHistoryLoading(false)
    }
  }

  async function addComment() {
    if (!selectedTask || !newComment.trim()) {
      return
    }

    try {
      setCommentSaving(true)
      setError('')

      const response = await fetch(
        `${API}/tasks/${selectedTask.id}/comments`,
        {
          method: 'POST',
          headers: await getAuthHeaders(true),
          body: JSON.stringify({
            author_name: 'Nisarga',
            comment: newComment.trim(),
          }),
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Unable to add comment')
      }

      setNewComment('')
      await loadComments(selectedTask.id)
      await loadTaskHistory(selectedTask.id)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to add comment'
      )
    } finally {
      setCommentSaving(false)
    }
  }

  async function deleteComment(commentId: number) {
    if (!selectedTask || !isAdmin) {
      return
    }

    if (!window.confirm('Are you sure you want to delete this comment?')) {
      return
    }

    try {
      setError('')

      const response = await fetch(
        `${API}/tasks/${selectedTask.id}/comments/${commentId}`,
        {
          method: 'DELETE',
          headers: await getAuthHeaders(),
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Unable to delete comment')
      }

      await loadComments(selectedTask.id)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to delete comment'
      )
    }
  }

  function openEdit(task: Task) {
    if (!isAdmin) return

    setEditingId(task.id)
    setProjectId(String(task.project_id))
    setTitle(task.title)
    setDescription(task.description || '')
    setAssignedTo(task.assigned_to || '')
    setPriority(task.priority)
    setStatus(task.status)
    setDueDate(task.due_date ? task.due_date.slice(0, 10) : '')
    setShowForm(true)
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (!isAdmin) return

    if (!projectId || !title.trim()) {
      setError('Please select a project and enter a task title.')
      return
    }

    try {
      setSaving(true)
      setError('')

      const taskData = {
        project_id: Number(projectId),
        title: title.trim(),
        description,
        assigned_to: assignedTo || null,
        priority,
        status,
        due_date: dueDate || null,
      }

      const url = editingId
        ? `${API}/tasks/${editingId}`
        : `${API}/tasks`

      const response = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: await getAuthHeaders(true),
        body: JSON.stringify(taskData),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Unable to save task')
      }

      resetForm()
      await loadData()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save task'
      )
    } finally {
      setSaving(false)
    }
  }

  async function deleteTask(id: number) {
    if (!isAdmin) return

    if (!window.confirm('Are you sure you want to delete this task?')) {
      return
    }

    try {
      setError('')

      const response = await fetch(`${API}/tasks/${id}`, {
        method: 'DELETE',
        headers: await getAuthHeaders(),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Unable to delete task')
      }

      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed')
    }
  }

  async function updateStatus(
    task: Task,
    newStatus: Task['status']
  ) {
    try {
      setError('')

      const response = await fetch(`${API}/tasks/${task.id}`, {
        method: 'PUT',
        headers: await getAuthHeaders(true),
        body: JSON.stringify({
          status: newStatus,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(
          result.message || 'Unable to update task status'
        )
      }

      await loadData()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Update failed'
      )
    }
  }

  function getOverdueDays(dueDate: string | null, taskStatus: string) {
    if (!dueDate || taskStatus === 'Completed') return 0

    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const due = new Date(`${dueDate.slice(0, 10)}T00:00:00`)
    const difference = today.getTime() - due.getTime()

    return difference > 0
      ? Math.floor(difference / (1000 * 60 * 60 * 24))
      : 0
  }

  function priorityStyle(value: string) {
    if (value === 'High') return 'bg-red-500/15 text-red-400'
    if (value === 'Medium') return 'bg-amber-500/15 text-amber-400'
    return 'bg-emerald-500/15 text-emerald-400'
  }

  return (
    <div className="space-y-7">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Task Management</h1>
          <p className="text-gray-400 text-sm mt-2">
            Organize tasks and track your team's progress.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              resetForm()
              setShowForm(true)
            }}
            className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 transition"
          >
            <Plus size={18} />
            Create Task
          </button>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 flex justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Close error"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-5">
        {[
          { label: 'Total Tasks', value: tasks.length, icon: ListTodo },
          { label: 'To Do', value: todoCount, icon: Circle },
          { label: 'In Progress', value: progressCount, icon: Clock },
          { label: 'Completed', value: completedCount, icon: CheckCircle2 },
          { label: 'Overdue', value: overdueCount, icon: Clock },
        ].map((item) => {
          const Icon = item.icon

          return (
            <div
              key={item.label}
              className="p-5 rounded-2xl bg-[#171225] border border-white/10"
            >
              <div className="flex justify-between items-center text-gray-400">
                <span className="text-sm">{item.label}</span>
                <Icon
                  size={21}
                  className={item.label === 'Overdue' ? 'text-red-400' : 'text-violet-400'}
                />
              </div>

              <h2
                className={`text-3xl font-bold mt-4 ${
                  item.label === 'Overdue' && item.value > 0
                    ? 'text-red-400'
                    : 'text-white'
                }`}
              >
                {loading ? '...' : item.value}
              </h2>
            </div>
          )
        })}
      </div>

      {/* Search and Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex items-center gap-3 flex-1 px-4 py-3 rounded-xl bg-[#171225] border border-white/10">
          <Search size={18} className="text-gray-400" />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks or projects..."
            className="bg-transparent outline-none w-full text-sm"
          />
        </div>

        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="px-4 py-3 rounded-xl bg-[#171225] border border-white/10 text-sm"
        >
          <option value="All">All Priorities</option>
          <option value="High">High Priority</option>
          <option value="Medium">Medium Priority</option>
          <option value="Low">Low Priority</option>
          <option value="Overdue">Overdue Tasks</option>
        </select>

        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="px-4 py-3 rounded-xl bg-[#171225] border border-white/10 text-sm"
        >
          <option value="All">All Priorities</option>
          <option value="High">High Priority</option>
          <option value="Medium">Medium Priority</option>
          <option value="Low">Low Priority</option>
          <option value="Overdue">Overdue Tasks</option>
        </select>

        {/* Sorting Dropdown */}
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="px-4 py-3 rounded-xl bg-[#171225] border border-white/10 text-sm"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="due_earliest">Due Date (Earliest)</option>
          <option value="due_latest">Due Date (Latest)</option>
          <option value="priority">Priority (High to Low)</option>
        </select>
      </div>

      {/* Loading */}
      {loading && (
        <div className="text-center py-12 text-gray-400">
          <RefreshCw className="animate-spin mx-auto mb-3" size={28} />
          Loading tasks...
        </div>
      )}

      {/* Kanban Board */}
      {!loading && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {columns.map((column) => {
            const Icon = column.icon

            const allColumnTasks = filteredTasks.filter(
              (task) => task.status === column.name
            )

            const currentPage = columnPages[column.name]
            const totalPages = Math.ceil(allColumnTasks.length / tasksPerPage)

            const columnTasks = allColumnTasks.slice(
              (currentPage - 1) * tasksPerPage,
              currentPage * tasksPerPage
            )

            return (
              <div
                key={column.name}
                className="rounded-2xl bg-[#110d1d] border border-white/10 p-4 min-w-0"
              >
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2">
                    <Icon size={19} className="text-violet-400" />
                    <h3 className="font-semibold">{column.name}</h3>
                  </div>

                  <span className="px-3 py-1 rounded-full bg-white/10 text-xs">
                    {columnTasks.length}
                  </span>
                </div>

                <div className="space-y-4">
                  {columnTasks.map((task) => (
                    <div
                      key={task.id}
                      className="p-4 rounded-xl bg-[#171225] border border-white/10 hover:border-violet-500/40 transition"
                    >
                      <div className="flex justify-between items-start gap-2">
                        <span
                          className={`text-xs px-2 py-1 rounded-full ${priorityStyle(task.priority)}`}
                        >
                          {task.priority}
                        </span>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => openTaskDetails(task)}
                            title="View task details"
                            aria-label="View task details"
                            className="text-gray-400 hover:text-cyan-400"
                          >
                            <Eye size={16} />
                          </button>

                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(task)}
                                title="Edit task"
                                aria-label="Edit task"
                                className="text-gray-400 hover:text-violet-400"
                              >
                                <Pencil size={16} />
                              </button>

                              <button
                                type="button"
                                onClick={() => deleteTask(task.id)}
                                title="Delete task"
                                aria-label="Delete task"
                                className="text-gray-400 hover:text-red-400"
                              >
                                <Trash2 size={16} />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <h4 className="font-semibold mt-4 break-words">
                        {task.title}
                      </h4>

                      <p className="text-sm text-gray-400 mt-2 break-words">
                        {task.description || 'No description provided'}
                      </p>

                      <div className="space-y-3 mt-4 text-xs text-gray-400">
                        <div className="flex items-center gap-2">
                          <FolderKanban size={15} />
                          {task.project_name || 'Project'}
                        </div>

                        <div className="flex items-center gap-2">
                          <User size={15} />
                          {task.assigned_to || 'Unassigned'}
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <CalendarDays size={15} />
                          {task.due_date ? (
                            <>
                              {task.due_date.slice(0, 10)}

                              {getOverdueDays(task.due_date, task.status) > 0 && (
                                <span className="text-red-400 font-semibold">
                                  ({getOverdueDays(task.due_date, task.status)} days overdue)
                                </span>
                              )}
                            </>
                          ) : (
                            'No deadline'
                          )}
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-white/10">
                        <label className="text-xs text-gray-400 block mb-2">
                          Update Status
                        </label>

                        <select
                          value={task.status}
                          onChange={(e) =>
                            updateStatus(
                              task,
                              e.target.value as Task['status']
                            )
                          }
                          className="w-full px-3 py-2 rounded-lg bg-[#0b0814] border border-white/10 text-xs"
                        >
                          <option value="To Do">To Do</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </div>
                    </div>
                  ))}

                  {columnTasks.length === 0 && (
                    <div className="text-center py-10 text-gray-500 text-sm border border-dashed border-white/10 rounded-xl">
                      No tasks here yet
                    </div>
                  )}
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-between mt-4">
                    <button
                      type="button"
                      onClick={() =>
                        setColumnPages((prev) => ({
                          ...prev,
                          [column.name]: Math.max(1, currentPage - 1),
                        }))
                      }
                      disabled={currentPage === 1}
                      className="px-3 py-2 rounded-lg bg-white/10 text-xs disabled:opacity-40"
                    >
                      Previous
                    </button>

                    <span className="text-xs text-gray-400">
                      Page {currentPage} of {totalPages}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setColumnPages((prev) => ({
                          ...prev,
                          [column.name]: Math.min(totalPages, currentPage + 1),
                        }))
                      }
                      disabled={currentPage === totalPages}
                      className="px-3 py-2 rounded-lg bg-white/10 text-xs disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
            disabled={currentPage === 1}
            className="px-4 py-2 rounded-lg bg-[#171225] border border-white/10 text-sm disabled:opacity-40"
          >
            Previous
          </button>

          <span className="text-sm text-gray-400">
            Page {currentPage} of {totalPages}
          </span>

          <button
            type="button"
            onClick={() =>
              setCurrentPage((page) => Math.min(totalPages, page + 1))
            }
            disabled={currentPage === totalPages}
            className="px-4 py-2 rounded-lg bg-[#171225] border border-white/10 text-sm disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      {/* Task Detail Modal */}
      {selectedTask && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={closeTaskDetails}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-detail-title"
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 rounded-2xl bg-[#171225] border border-white/10 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-violet-400">Task Details</p>

                <h2
                  id="task-detail-title"
                  className="text-xl font-bold mt-1"
                >
                  {selectedTask.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeTaskDetails}
                title="Close task details"
                className="text-gray-400 hover:text-white"
              >
                <X size={22} />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <span
                className={`text-xs px-3 py-1.5 rounded-full ${priorityStyle(selectedTask.priority)}`}
              >
                {selectedTask.priority} Priority
              </span>

              <span className="text-xs px-3 py-1.5 rounded-full bg-violet-500/15 text-violet-300">
                {selectedTask.status}
              </span>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-xs text-gray-400 mb-1">Description</p>

                <p className="text-sm text-gray-200 whitespace-pre-wrap break-words">
                  {selectedTask.description || 'No description provided'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#0b0814] border border-white/10">
                  <div className="flex items-center gap-2 text-gray-400 text-xs mb-2">
                    <FolderKanban size={15} />
                    Project
                  </div>

                  <p className="text-sm text-white break-words">
                    {selectedTask.project_name || 'Project not available'}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#0b0814] border border-white/10">
                  <div className="flex items-center gap-2 text-gray-400 text-xs mb-2">
                    <User size={15} />
                    Assigned To
                  </div>

                  <p className="text-sm text-white break-words">
                    {selectedTask.assigned_to || 'Unassigned'}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#0b0814] border border-white/10 sm:col-span-2">
                  <div className="flex items-center gap-2 text-gray-400 text-xs mb-2">
                    <CalendarDays size={15} />
                    Due Date
                  </div>

                  <p className="text-sm text-white">
                    {selectedTask.due_date
                      ? selectedTask.due_date.slice(0, 10)
                      : 'No deadline'}
                  </p>
                </div>
              </div>
            </div>

            {/* Task Activity History */}
            <div className="border-t border-white/10 pt-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Activity History</h3>
                <span className="text-xs text-gray-500">
                  {taskHistory.length} events
                </span>
              </div>

              {historyLoading ? (
                <p className="text-sm text-gray-400">
                  Loading activity history...
                </p>
              ) : historyError ? (
                <p className="text-sm text-red-400">{historyError}</p>
              ) : taskHistory.length === 0 ? (
                <p className="text-sm text-gray-400">
                  No history recorded yet.
                </p>
              ) : (
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {taskHistory.map((item) => (
                    <div key={item.id} className="flex gap-3">
                      <div className="mt-1 h-2 w-2 rounded-full bg-violet-400 shrink-0" />

                      <div className="min-w-0 flex-1 rounded-xl bg-[#0b0814] border border-white/10 p-3">
                        <p className="text-xs text-violet-300">
                          {item.actor_name || 'Team member'}
                        </p>

                        <p className="text-sm text-gray-200 mt-1">
                          {item.description}
                        </p>

                        <p className="text-xs text-gray-500 mt-2">
                          {new Date(item.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Comments */}
            <div className="border-t border-white/10 pt-5 space-y-4">
              <h3 className="text-lg font-semibold">Task Comments</h3>

              {commentsLoading ? (
                <p className="text-sm text-gray-400">
                  Loading comments...
                </p>
              ) : comments.length === 0 ? (
                <p className="text-sm text-gray-500">
                  No comments yet. Add the first comment!
                </p>
              ) : (
                <div className="space-y-3 max-h-48 overflow-y-auto">
                  {comments.map((comment) => (
                    <div
                      key={comment.id}
                      className="p-3 rounded-xl bg-[#0b0814] border border-white/10"
                    >
                      <div className="flex justify-between items-start gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-violet-300">
                            {comment.author_name}
                          </p>

                          <p className="text-sm text-gray-300 mt-1 whitespace-pre-wrap break-words">
                            {comment.comment}
                          </p>

                          <p className="text-xs text-gray-500 mt-2">
                            {new Date(comment.created_at).toLocaleString()}
                          </p>
                        </div>

                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => deleteComment(comment.id)}
                            className="text-red-400 hover:text-red-300 text-xs shrink-0"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Write a comment..."
                rows={2}
                className="w-full p-3 rounded-xl bg-[#0b0814] border border-white/10 outline-none focus:border-violet-500 resize-none"
              />

              <button
                type="button"
                onClick={addComment}
                disabled={commentSaving || !newComment.trim()}
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-sm"
              >
                {commentSaving ? 'Adding...' : 'Add Comment'}
              </button>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    const taskToEdit = selectedTask
                    closeTaskDetails()
                    openEdit(taskToEdit)
                  }}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm"
                >
                  Edit Task
                </button>
              )}

              <button
                type="button"
                onClick={closeTaskDetails}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Modal - Admin Only */}
      {showForm && isAdmin && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-xl my-auto p-6 rounded-2xl bg-[#171225] border border-white/10 space-y-4"
          >
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-bold">
                {editingId ? 'Edit Task' : 'Create New Task'}
              </h2>

              <button
                type="button"
                onClick={resetForm}
                aria-label="Close task form"
              >
                <X />
              </button>
            </div>

            <div>
              <label className="text-sm text-gray-300">
                Task Title *
              </label>

              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter task title"
                className="w-full mt-2 p-3 rounded-xl bg-[#0b0814] border border-white/10 outline-none"
              />
            </div>

            <div>
              <label className="text-sm text-gray-300">
                Project *
              </label>

              <select
                required
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full mt-2 p-3 rounded-xl bg-[#0b0814] border border-white/10"
              >
                <option value="">Select Project</option>

                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>

              {projects.length === 0 && (
                <p className="text-xs text-amber-400 mt-2">
                  Create a project before adding tasks.
                </p>
              )}
            </div>

            <div>
              <label className="text-sm text-gray-300">
                Description
              </label>

              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the task..."
                rows={3}
                className="w-full mt-2 p-3 rounded-xl bg-[#0b0814] border border-white/10 outline-none resize-none"
              />
            </div>

            <div>
              <label className="text-sm text-gray-300">
                Assign To
              </label>

              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="w-full mt-2 p-3 rounded-xl bg-[#0b0814] border border-white/10 outline-none"
              >
                <option value="">Unassigned</option>

                {teamMembers.map((member) => (
                  <option key={member.id} value={member.name}>
                    {member.name} ({member.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm text-gray-300">
                  Priority
                </label>

                <select
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as Task['priority'])
                  }
                  className="w-full mt-2 p-3 rounded-xl bg-[#0b0814] border border-white/10"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>

              <div>
                <label className="text-sm text-gray-300">
                  Status
                </label>

                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as Task['status'])
                  }
                  className="w-full mt-2 p-3 rounded-xl bg-[#0b0814] border border-white/10"
                >
                  <option value="To Do">To Do</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-sm text-gray-300">
                Due Date
              </label>

              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full mt-2 p-3 rounded-xl bg-[#0b0814] border border-white/10"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={resetForm}
                className="flex-1 p-3 rounded-xl bg-white/10 hover:bg-white/15"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving || projects.length === 0}
                className="flex-1 p-3 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : editingId
                    ? 'Update Task'
                    : 'Create Task'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default Tasks
