import { useEffect, useState, lazy, Suspense } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '@clerk/react'
import { useVideoCall } from '../context/VideoCallContext'

import {
  Video,
  Plus,
  CalendarDays,
  Clock,
  Users,
  Search,
  X,
  ArrowUpRight,
  Phone,
  Copy,
  Download,
  LogOut,
  Pencil,
  Trash2,
} from 'lucide-react'

const StreamCall = lazy(() =>
  import('@stream-io/video-react-sdk').then((m) => ({
    default: m.StreamCall,
  }))
)

const StreamTheme = lazy(() =>
  import('@stream-io/video-react-sdk').then((m) => ({
    default: m.StreamTheme,
  }))
)

const SpeakerLayout = lazy(() =>
  import('@stream-io/video-react-sdk').then((m) => ({
    default: m.SpeakerLayout,
  }))
)

const CallControls = lazy(() =>
  import('@stream-io/video-react-sdk').then((m) => ({
    default: m.CallControls,
  }))
)

const API = 'http://127.0.0.1:5000/api'

type Meeting = {
  id: number
  title: string
  date: string
  time: string
  participants: string
  status: 'Upcoming' | 'Scheduled' | 'Live' | 'Completed' | 'Cancelled'
  room_id: string
  scheduled_at?: string
  description?: string | null
}

type TeamMember = {
  id: number
  name: string
  email: string
  user_id: string | null
  invitation_status: string
}

type MeetingInvitation = {
  invitation_id: number
  meeting_id: number
  invitation_status: 'Pending' | 'Accepted' | 'Declined'
  title: string
  description: string | null
  scheduled_at: string
  room_id: string
  meeting_status: string
  organizer_name: string
}

type Project = {
  id: number
  name: string
}

type AttendanceRecord = {
  participant_id: number
  team_member_id: number
  user_id: string
  invited_email: string
  invitation_status: 'Pending' | 'Accepted' | 'Declined'
  attendance_status: 'Present' | 'Absent' | 'Late' | null
  checked_in_at: string | null
  participant_name: string | null
}

function Meetings() {
  const { getToken, userId } = useAuth()

  // SHARED VIDEO CALL CONTEXT
  const {
    activeCall,
    loadingVideo,
    videoError,
    clearVideoError,
    joinRoom,
    leaveCall: leaveSharedCall,
  } = useVideoCall()

  // VIDEO CALL STATES
  const [roomId, setRoomId] = useState('')
  const [localVideoError, setLocalVideoError] = useState('')

  // MEETING STATES
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [loadingMeetings, setLoadingMeetings] = useState(true)
  const [meetingError, setMeetingError] = useState('')
  const [savingMeeting, setSavingMeeting] = useState(false)

  // INVITATION STATES
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([])
  const [selectedMembers, setSelectedMembers] = useState<number[]>([])
  const [invitations, setInvitations] = useState<MeetingInvitation[]>([])
  const [loadingInvitations, setLoadingInvitations] = useState(false)
  const [invitationError, setInvitationError] = useState('')
  const [invitationMessage, setInvitationMessage] = useState('')
  const [sendingInvitations, setSendingInvitations] = useState(false)
  const [inviteMeetingId, setInviteMeetingId] = useState<number | null>(null)

  // FORM STATES
  const [showForm, setShowForm] = useState(false)
  const [editingMeetingId, setEditingMeetingId] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [participants, setParticipants] = useState('')
  const [search, setSearch] = useState('')

  // AI MEETING MINUTES STATES
  const [transcript, setTranscript] = useState('')
  const [meetingMinutes, setMeetingMinutes] = useState('')
  const [generatingMinutes, setGeneratingMinutes] = useState(false)
  const [minutesError, setMinutesError] = useState('')

  // SAVE AND LOAD MEETING MINUTES
  const [selectedMinutesMeeting, setSelectedMinutesMeeting] = useState('')
  const [savingMinutes, setSavingMinutes] = useState(false)
  const [loadingSavedMinutes, setLoadingSavedMinutes] = useState(false)
  const [minutesSaveMessage, setMinutesSaveMessage] = useState('')

  // AI ACTION ITEM EXTRACTION STATES
  const [actionItems, setActionItems] = useState<any[]>([])
  const [extractingActions, setExtractingActions] = useState(false)
  const [actionItemsError, setActionItemsError] = useState('')

  // ADD EXTRACTED ACTION ITEMS TO TASKS
  const [projects, setProjects] = useState<Project[]>([])
  const [selectedActionProject, setSelectedActionProject] = useState('')
  const [savingActionIndex, setSavingActionIndex] = useState<number | null>(null)
  const [savedActionItems, setSavedActionItems] = useState<number[]>([])
  const [actionSaveMessage, setActionSaveMessage] = useState('')

  // ATTENDANCE STATES
  const [attendanceMeetingId, setAttendanceMeetingId] = useState<number | null>(null)
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([])
  const [loadingAttendance, setLoadingAttendance] = useState(false)
  const [attendanceError, setAttendanceError] = useState('')
  const [attendanceMessage, setAttendanceMessage] = useState('')
  const [updatingAttendanceId, setUpdatingAttendanceId] = useState<number | null>(null)

  // ==========================================
  // FORMAT DATABASE MEETING
  // ==========================================

  const formatMeeting = (meeting: any): Meeting => {
    const scheduledDate = new Date(meeting.scheduled_at)

    return {
      id: meeting.id,
      title: meeting.title,
      date: scheduledDate.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      time: scheduledDate.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      }),
      participants: `${meeting.participant_count} members`,
      status: (
        ['Scheduled', 'Live', 'Completed', 'Cancelled'].includes(meeting.status)
          ? meeting.status
          : 'Upcoming'
      ) as Meeting['status'],
      room_id: meeting.room_id,
      scheduled_at: meeting.scheduled_at,
      description: meeting.description || null,
    }
  }

  // ==========================================
  // LOAD MEETINGS
  // ==========================================

  const loadMeetings = async () => {
    setLoadingMeetings(true)
    setMeetingError('')

    try {
      const token = await getToken()

      if (!token) {
        throw new Error('Please sign in to view meetings.')
      }

      const response = await fetch(`${API}/meetings`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Could not load meetings.')
      }

      setMeetings((data.meetings || []).map(formatMeeting))
    } catch (error) {
      setMeetingError(
        error instanceof Error
          ? error.message
          : 'Unable to load meetings.'
      )
    } finally {
      setLoadingMeetings(false)
    }
  }

  // ==========================================
  // LOAD MEETING INVITATIONS
  // ==========================================

  const loadInvitations = async () => {
    try {
      setLoadingInvitations(true)
      setInvitationError('')

      const token = await getToken()

      if (!token) {
        throw new Error('Please sign in to view invitations.')
      }

      const response = await fetch(`${API}/meetings/invitations`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || 'Failed to load meeting invitations.'
        )
      }

      setInvitations(data.invitations || [])
    } catch (error) {
      setInvitationError(
        error instanceof Error
          ? error.message
          : 'Failed to load meeting invitations.'
      )
    } finally {
      setLoadingInvitations(false)
    }
  }

  const loadAttendance = async (meetingId: number) => {
  setAttendanceMeetingId(meetingId)
  setLoadingAttendance(true)
  setAttendanceError('')
  setAttendanceMessage('')

  try {
    const token = await getToken()

    const response = await fetch(
      `${API}/meetings/${meetingId}/attendance`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Failed to load attendance')
    }

    setAttendanceRecords(data.attendance || [])
  } catch (error) {
    setAttendanceError(
      error instanceof Error
        ? error.message
        : 'Failed to load attendance'
    )
  } finally {
    setLoadingAttendance(false)
  }
}

const updateAttendance = async (
  meetingId: number,
  participantId: number,
  status: 'Present' | 'Absent' | 'Late'
) => {
  setUpdatingAttendanceId(participantId)
  setAttendanceError('')
  setAttendanceMessage('')

  try {
    const token = await getToken()

    const response = await fetch(
      `${API}/meetings/${meetingId}/attendance/${participantId}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          attendance_status: status,
        }),
      }
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Failed to update attendance')
    }

    await loadAttendance(meetingId)
    setAttendanceMessage('Attendance updated successfully!')
  } catch (error) {
    setAttendanceError(
      error instanceof Error
        ? error.message
        : 'Failed to update attendance'
    )
  } finally {
    setUpdatingAttendanceId(null)
  }
}

  // ==========================================
  // LOAD ACCEPTED TEAM MEMBERS
  // ==========================================

  const loadTeamMembers = async () => {
    try {
      const token = await getToken()

      if (!token) {
        throw new Error('Please sign in to load team members.')
      }

      const response = await fetch(`${API}/team`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to load team members.')
      }

      setTeamMembers(
        (data.members || []).filter(
          (member: TeamMember) =>
            member.user_id !== null &&
            member.user_id !== userId &&
            member.invitation_status === 'accepted'
        )
      )
    } catch (error) {
      setInvitationError(
        error instanceof Error
          ? error.message
          : 'Unable to load team members.'
      )
    }
  }

  // LOAD PROJECTS FOR AI ACTION ITEMS
  const loadProjects = async () => {
    try {
      const token = await getToken()

      if (!token) {
        throw new Error('Please sign in to load projects.')
      }

      const response = await fetch(`${API}/projects`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to load projects.')
      }

      setProjects(data.projects || [])
    } catch (error) {
      setActionItemsError(
        error instanceof Error
          ? error.message
          : 'Unable to load projects.'
      )
    }
  }

  // ==========================================
  // SEND MEETING INVITATIONS
  // ==========================================

  const sendInvitations = async () => {
    if (inviteMeetingId === null) {
      setInvitationError('Please select a meeting.')
      return
    }

    if (selectedMembers.length === 0) {
      setInvitationError('Please select at least one team member.')
      return
    }

    try {
      setSendingInvitations(true)
      setInvitationError('')
      setInvitationMessage('')

      const token = await getToken()

      if (!token) {
        throw new Error('Please sign in to send invitations.')
      }

      const response = await fetch(
        `${API}/meetings/${inviteMeetingId}/invitations`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            team_member_ids: selectedMembers,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to send invitations.')
      }

      setInvitationMessage(
        `${data.invited_count} team member(s) invited successfully.`
      )

      setSelectedMembers([])
      setInviteMeetingId(null)

      await loadInvitations()
    } catch (error) {
      setInvitationError(
        error instanceof Error
          ? error.message
          : 'Unable to send invitations.'
      )
    } finally {
      setSendingInvitations(false)
    }
  }

  // ==========================================
  // ACCEPT OR DECLINE MEETING INVITATION
  // ==========================================

  const respondToInvitation = async (
    invitationId: number,
    status: 'Accepted' | 'Declined'
  ) => {
    try {
      setInvitationError('')
      setInvitationMessage('')

      const token = await getToken()

      if (!token) {
        throw new Error('Please sign in to respond to this invitation.')
      }

      const response = await fetch(
        `${API}/meetings/invitations/${invitationId}/respond`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status }),
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Could not update invitation.')
      }

      setInvitationMessage(
        status === 'Accepted'
          ? 'Meeting invitation accepted.'
          : 'Meeting invitation declined.'
      )

      await loadInvitations()
    } catch (error) {
      setInvitationError(
        error instanceof Error
          ? error.message
          : 'Unable to respond to invitation.'
      )
    }
  }

  // ==========================================
  // LOAD DATA WHEN PAGE OPENS
  // ==========================================

  useEffect(() => {
    loadMeetings()
  }, [getToken])

  useEffect(() => {
    loadInvitations()
  }, [getToken])

  useEffect(() => {
    loadTeamMembers()
  }, [getToken, userId])

  useEffect(() => {
    loadProjects()
  }, [getToken])

  // ==========================================
  // START OR JOIN SHARED STREAM VIDEO CALL
  // ==========================================

  const startOrJoinCall = async (id: string) => {
    const cleanRoomId = id.trim()

    if (!cleanRoomId) {
      setLocalVideoError('Please enter a meeting room ID.')
      return
    }

    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(cleanRoomId)) {
      setLocalVideoError(
        'Room ID can only contain letters, numbers, hyphens and underscores.'
      )
      return
    }

    if (activeCall) {
      setLocalVideoError(
        'Please leave your current call before joining another room.'
      )
      return
    }

    setLocalVideoError('')
    clearVideoError()

    try {
      setRoomId(cleanRoomId)
      await joinRoom(cleanRoomId)
    } catch (error) {
      setLocalVideoError(
        error instanceof Error
          ? error.message
          : 'Unable to join video call.'
      )
    }
  }

  // ==========================================
  // LEAVE SHARED VIDEO CALL
  // ==========================================

  const leaveCall = async () => {
    try {
      await leaveSharedCall()
    } catch (error) {
      console.error('Error leaving video call:', error)
    } finally {
      setRoomId('')
      setLocalVideoError('')
    }
  }

  // ==========================================
  // COPY ROOM ID
  // ==========================================

  const copyRoomId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id)
    } catch (error) {
      console.error('Unable to copy room ID:', error)
      setLocalVideoError('Could not copy the room ID.')
    }
  }

  // ==========================================
  // RESET AND OPEN MEETING FORM
  // ==========================================

  const resetMeetingForm = () => {
    setTitle('')
    setDescription('')
    setDate('')
    setTime('')
    setParticipants('')
    setEditingMeetingId(null)
    setShowForm(false)
  }

  const openEditMeeting = (meeting: Meeting) => {
    if (!meeting.scheduled_at) {
      setMeetingError('Meeting date is unavailable. Refresh and try again.')
      return
    }

    const scheduledDate = new Date(meeting.scheduled_at)
    const localDate = new Date(
      scheduledDate.getTime() - scheduledDate.getTimezoneOffset() * 60000
    )

    setEditingMeetingId(meeting.id)
    setTitle(meeting.title)
    setDescription(meeting.description || '')
    setDate(localDate.toISOString().slice(0, 10))
    setTime(localDate.toISOString().slice(11, 16))
    setParticipants(meeting.participants.match(/\d+/)?.[0] || '1')
    setMeetingError('')
    setShowForm(true)
  }

  // ==========================================
  // CREATE OR UPDATE MEETING
  // ==========================================

  const saveMeeting = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (!title.trim() || !date || !time || !participants) {
      setMeetingError('Please complete all required meeting details.')
      return
    }

    if (!Number.isInteger(Number(participants)) || Number(participants) < 1) {
      setMeetingError('Participant count must be a whole number greater than zero.')
      return
    }

    setSavingMeeting(true)
    setMeetingError('')

    try {
      const token = await getToken()
      if (!token) throw new Error('Please sign in to manage meetings.')

      const isEditing = editingMeetingId !== null
      const response = await fetch(
        isEditing ? `${API}/meetings/${editingMeetingId}` : `${API}/meetings`,
        {
          method: isEditing ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim() || null,
            scheduled_at: `${date}T${time}:00`,
            participant_count: Number(participants),
          }),
        }
      )

      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.message || `Could not ${isEditing ? 'update' : 'create'} meeting.`)
      }

      await loadMeetings()
      resetMeetingForm()
      setInvitationMessage(
        isEditing
          ? 'Meeting updated successfully.'
          : 'Meeting created successfully.'
      )
    } catch (error) {
      setMeetingError(
        error instanceof Error
          ? error.message
          : 'Unable to save meeting.'
      )
    } finally {
      setSavingMeeting(false)
    }
  }

  // ==========================================
  // UPDATE MEETING STATUS
  // ==========================================

  const updateMeetingStatus = async (
    meetingId: number,
    status: 'Scheduled' | 'Live' | 'Completed' | 'Cancelled'
  ) => {
    try {
      setMeetingError('')
      const token = await getToken()
      if (!token) throw new Error('Please sign in to update meeting status.')

      const response = await fetch(`${API}/meetings/${meetingId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      })

      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Could not update meeting status.')
      }

      await loadMeetings()
      setInvitationMessage(`Meeting status changed to ${status}.`)
    } catch (error) {
      setMeetingError(
        error instanceof Error
          ? error.message
          : 'Unable to update meeting status.'
      )
    }
  }

  // ==========================================
  // DELETE MEETING
  // ==========================================

  const deleteMeeting = async (meeting: Meeting) => {
    const confirmed = window.confirm(
      `Delete "${meeting.title}"? This action cannot be undone.`
    )
    if (!confirmed) return

    try {
      setMeetingError('')
      const token = await getToken()
      if (!token) throw new Error('Please sign in to delete meetings.')

      const response = await fetch(`${API}/meetings/${meeting.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Could not delete meeting.')
      }

      if (inviteMeetingId === meeting.id) {
        setInviteMeetingId(null)
        setSelectedMembers([])
      }

      if (editingMeetingId === meeting.id) resetMeetingForm()

      await loadMeetings()
      setInvitationMessage('Meeting deleted successfully.')
    } catch (error) {
      setMeetingError(
        error instanceof Error
          ? error.message
          : 'Unable to delete meeting.'
      )
    }
  }

  // GENERATE AI MEETING MINUTES
  const generateMeetingMinutes = async () => {
    if (!transcript.trim()) {
      setMinutesError('Please enter meeting notes or a transcript.')
      return
    }

    try {
      setGeneratingMinutes(true)
      setMinutesError('')
      setMeetingMinutes('')

      const token = await getToken()

      if (!token) {
        throw new Error('Please sign in to generate meeting minutes.')
      }

      const response = await fetch(`${API}/ai/meeting-minutes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          transcript: transcript.trim(),
        }),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to generate meeting minutes.')
      }

      setMeetingMinutes(data.minutes || 'No meeting minutes were returned.')
    } catch (error) {
      setMinutesError(
        error instanceof Error
          ? error.message
          : 'Unable to generate meeting minutes.'
      )
    } finally {
      setGeneratingMinutes(false)
    }
  }

  // SAVE MEETING MINUTES TO DATABASE
  const saveMeetingMinutes = async () => {
    if (!selectedMinutesMeeting) {
      setMinutesError('Please select a meeting first.')
      return
    }

    if (!meetingMinutes.trim()) {
      setMinutesError('Please generate meeting minutes first.')
      return
    }

    try {
      setSavingMinutes(true)
      setMinutesError('')
      setMinutesSaveMessage('')

      const token = await getToken()

      if (!token) {
        throw new Error('Please sign in to save meeting minutes.')
      }

      const response = await fetch(
        `${API}/meetings/${selectedMinutesMeeting}/minutes`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            meeting_minutes: meetingMinutes,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to save meeting minutes.')
      }

      setMinutesSaveMessage('Meeting minutes saved successfully!')
    } catch (error) {
      setMinutesError(
        error instanceof Error
          ? error.message
          : 'Unable to save meeting minutes.'
      )
    } finally {
      setSavingMinutes(false)
    }
  }

  // LOAD SAVED MEETING MINUTES FROM DATABASE
  const loadSavedMeetingMinutes = async () => {
    if (!selectedMinutesMeeting) {
      setMinutesError('Please select a meeting first.')
      return
    }

    try {
      setLoadingSavedMinutes(true)
      setMinutesError('')
      setMinutesSaveMessage('')

      const token = await getToken()

      if (!token) {
        throw new Error('Please sign in to view saved minutes.')
      }

      const response = await fetch(
        `${API}/meetings/${selectedMinutesMeeting}/minutes`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to load saved minutes.')
      }

      const savedMinutes = data.meeting?.meeting_minutes

      if (!savedMinutes) {
        setMeetingMinutes('')
        setMinutesSaveMessage('No saved minutes found for this meeting.')
        return
      }

      setMeetingMinutes(savedMinutes)
      setMinutesSaveMessage('Saved meeting minutes loaded successfully!')
    } catch (error) {
      setMinutesError(
        error instanceof Error
          ? error.message
          : 'Unable to load saved meeting minutes.'
      )
    } finally {
      setLoadingSavedMinutes(false)
    }
  }

  // EXTRACT AI ACTION ITEMS
  const extractActionItems = async () => {
    if (!transcript.trim()) {
      setActionItemsError('Please enter meeting notes or a transcript.')
      return
    }

    try {
      setExtractingActions(true)
      setActionItemsError('')
      setActionItems([])

      const token = await getToken()

      if (!token) {
        throw new Error('Please sign in to extract action items.')
      }

      const response = await fetch(`${API}/ai/extract-action-items`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          transcript: transcript.trim(),
        }),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to extract action items.')
      }

      setActionItems(data.actionItems || [])
    } catch (error) {
      setActionItemsError(
        error instanceof Error
          ? error.message
          : 'Unable to extract action items.'
      )
    } finally {
      setExtractingActions(false)
    }
  }

  // SAVE EXTRACTED ACTION ITEM AS A TASK
  const addActionItemToTasks = async (item: any, index: number) => {
    if (!selectedActionProject) {
      setActionItemsError('Please select a project first.')
      return
    }

    try {
      setSavingActionIndex(index)
      setActionItemsError('')
      setActionSaveMessage('')

      const token = await getToken()

      if (!token) {
        throw new Error('Please sign in to create tasks.')
      }

      // Match the extracted assignee with an accepted team member.
      const extractedAssignee = String(item.assignee || '').trim()

      const matchedMember = teamMembers.find(
        (member) =>
          extractedAssignee.toLowerCase() === member.name.trim().toLowerCase()
      )

      const validPriorities = ['Low', 'Medium', 'High']
      const priority = validPriorities.includes(item.priority)
        ? item.priority
        : 'Medium'

      const deadline =
        typeof item.deadline === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(item.deadline) &&
        !Number.isNaN(Date.parse(`${item.deadline}T00:00:00`))
          ? item.deadline
          : null

      const response = await fetch(`${API}/tasks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          project_id: Number(selectedActionProject),
          title: String(item.title || '').trim(),
          description: String(item.description || '').trim(),
          assigned_to: matchedMember?.name || null,
          priority,
          status: 'To Do',
          due_date: deadline,
        }),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to add task.')
      }

      setSavedActionItems((current) =>
        current.includes(index) ? current : [...current, index]
      )

      setActionSaveMessage(`"${item.title}" added to Tasks successfully.`)
    } catch (error) {
      setActionItemsError(
        error instanceof Error
          ? error.message
          : 'Unable to add action item to Tasks.'
      )
    } finally {
      setSavingActionIndex(null)
    }
  }

  // COPY GENERATED MEETING MINUTES
  const copyMeetingMinutes = async () => {
    try {
      await navigator.clipboard.writeText(meetingMinutes)
      setInvitationMessage('Meeting minutes copied successfully.')
    } catch {
      setMinutesError('Unable to copy meeting minutes.')
    }
  }

  // DOWNLOAD GENERATED MEETING MINUTES
  const downloadMeetingMinutes = () => {
    const blob = new Blob([meetingMinutes], {
      type: 'text/plain;charset=utf-8',
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = 'CollabAI-Meeting-Minutes.txt'

    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    URL.revokeObjectURL(url)
  }

  // ==========================================
  // FILTER AND STATISTICS
  // ==========================================

  const filteredMeetings = meetings.filter((meeting) =>
    meeting.title.toLowerCase().includes(search.toLowerCase())
  )

  const upcomingCount = meetings.filter(
    (meeting) =>
      meeting.status === 'Upcoming' ||
      meeting.status === 'Scheduled'
  ).length

  const completedCount = meetings.filter(
    (meeting) =>
      meeting.status === 'Completed' ||
      meeting.status === 'Cancelled'
  ).length

  // ==========================================
  // UI
  // ==========================================

  return (
    <div className="space-y-6">

      {/* HEADER */}

      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <div>
          <h3 className="text-xl font-semibold">
            Meetings & Calls
          </h3>
          <p className="text-sm text-gray-400 mt-1">
            Organize meetings and stay connected with your team.
          </p>
        </div>

        <button
          onClick={() => {
            resetMeetingForm()
            setMeetingError('')
            setShowForm(true)
          }}
          className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 transition"
        >
          <Plus size={18} />
          Schedule Meeting
        </button>
      </div>

      {/* MEETING ERROR */}

      {meetingError && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {meetingError}
        </div>
      )}

      {/* VIDEO ERROR */}

      {(localVideoError || videoError) && !activeCall && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {localVideoError || videoError}
        </div>
      )}

      {/* INSTANT VIDEO CALL */}

      {!activeCall && (
        <div className="p-6 rounded-2xl bg-[#171225] border border-violet-500/30 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-violet-600/20 flex items-center justify-center text-violet-300">
              <Video size={24} />
            </div>

            <div>
              <h3 className="text-lg font-semibold">
                Instant Video Meeting
              </h3>
              <p className="text-sm text-gray-400">
                Create a room or join your team's existing room.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              placeholder="Enter meeting room ID"
              className="flex-1 p-3 rounded-xl bg-[#0b0814] border border-white/10 outline-none focus:border-violet-500"
            />

            <button
              type="button"
              disabled={loadingVideo}
              onClick={() => startOrJoinCall(roomId)}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50"
            >
              <Phone size={18} />
              {loadingVideo ? 'Connecting...' : 'Join Room'}
            </button>

            <button
              type="button"
              disabled={loadingVideo}
              onClick={() => {
                const newRoomId = `collabai-${Date.now().toString(36)}`
                setRoomId(newRoomId)
                startOrJoinCall(newRoomId)
              }}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50"
            >
              <Video size={18} />
              Create Room
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE VIDEO CALL */}

      {activeCall && (
        <div className="rounded-2xl overflow-hidden border border-violet-500/30 bg-[#171225]">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 p-4 border-b border-white/10">
            <div>
              <h3 className="font-semibold text-lg">
                Live Video Meeting
              </h3>
              <p className="text-sm text-gray-400">
                Room ID: {roomId}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => copyRoomId(roomId)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-sm"
              >
                <Copy size={16} />
                Copy Room ID
              </button>

              <button
                type="button"
                onClick={leaveCall}
                className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-sm"
              >
                <LogOut size={16} />
                Leave
              </button>
            </div>
          </div>

          <div className="p-3 sm:p-5">
            <Suspense
              fallback={
                <div className="min-h-[350px] flex items-center justify-center text-violet-400">
                  Loading video call...
                </div>
              }
            >
              <StreamCall call={activeCall}>
                <StreamTheme>
                  <div className="min-h-[350px]">
                    <SpeakerLayout />
                  </div>
                  <CallControls />
                </StreamTheme>
              </StreamCall>
            </Suspense>
          </div>
        </div>
      )}

      {/* STATISTICS */}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="p-5 rounded-2xl bg-[#171225] border border-white/10">
          <CalendarDays className="text-violet-400" size={23} />
          <h3 className="text-3xl font-bold mt-4">
            {meetings.length}
          </h3>
          <p className="text-sm text-gray-400 mt-1">
            Total Meetings
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#171225] border border-white/10">
          <Video className="text-emerald-400" size={23} />
          <h3 className="text-3xl font-bold mt-4">
            {upcomingCount}
          </h3>
          <p className="text-sm text-gray-400 mt-1">
            Upcoming Meetings
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#171225] border border-white/10">
          <Clock className="text-fuchsia-400" size={23} />
          <h3 className="text-3xl font-bold mt-4">
            {completedCount}
          </h3>
          <p className="text-sm text-gray-400 mt-1">
            Completed / Cancelled
          </p>
        </div>
      </div>

      {/* AI MEETING MINUTES */}
      <div className="rounded-2xl border border-purple-500/20 bg-[#171225] p-6 space-y-5">
        <div>
          <h2 className="text-xl font-semibold text-white">
            ✨ AI Meeting Minutes
          </h2>
          <p className="text-sm text-gray-400 mt-1">
            Paste meeting notes or a transcript to generate structured meeting minutes.
          </p>

          {/* SELECT MEETING FOR SAVING OR VIEWING MINUTES */}
          <div>
            <label className="block text-sm text-gray-300 mb-2">
              Select Meeting
            </label>

            <select
              value={selectedMinutesMeeting}
              onChange={(e) => {
                setSelectedMinutesMeeting(e.target.value)
                setMinutesSaveMessage('')
                setMinutesError('')
              }}
              className="w-full rounded-xl border border-purple-500/20 bg-[#0b0814] p-3 text-sm text-white outline-none focus:border-purple-500"
            >
              <option value="">Choose a meeting</option>

              {meetings.map((meeting) => (
                <option key={meeting.id} value={meeting.id}>
                  {meeting.title} — {meeting.date}
                </option>
              ))}
            </select>

            <p className="text-xs text-gray-500 mt-2">
              Select a meeting to save or view its minutes.
            </p>

            <button
              type="button"
              onClick={loadSavedMeetingMinutes}
              disabled={!selectedMinutesMeeting || loadingSavedMinutes}
              className="mt-3 rounded-lg bg-white/10 px-4 py-2 text-sm text-violet-300 hover:bg-white/20 disabled:opacity-50"
            >
              {loadingSavedMinutes ? 'Loading Saved Minutes...' : 'View Saved Minutes'}
            </button>
          </div>
        </div>

        <textarea
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="Paste your meeting transcript here..."
          rows={6}
          className="w-full rounded-xl border border-purple-500/20 bg-[#0b0814] p-4 text-sm text-white placeholder-gray-500 outline-none focus:border-purple-500 resize-y"
        />

        <button
          type="button"
          onClick={generateMeetingMinutes}
          disabled={generatingMinutes || !transcript.trim()}
          className="rounded-xl bg-violet-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {generatingMinutes ? 'Generating Minutes...' : '✨ Generate Meeting Minutes'}
        </button>

        <button
          type="button"
          onClick={saveMeetingMinutes}
          disabled={
            savingMinutes ||
            !selectedMinutesMeeting ||
            !meetingMinutes.trim()
          }
          className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {savingMinutes ? 'Saving Minutes...' : 'Save Minutes to Meeting'}
        </button>

        <button
          type="button"
          onClick={extractActionItems}
          disabled={extractingActions || !transcript.trim()}
          className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {extractingActions ? 'Extracting Action Items...' : '✨ Extract Action Items'}
        </button>

        {minutesError && (
          <p className="text-sm text-red-400">{minutesError}</p>
        )}

        {minutesSaveMessage && (
          <p className="text-sm text-emerald-400">
            {minutesSaveMessage}
          </p>
        )}

        {actionItemsError && (
          <p className="text-sm text-red-400">{actionItemsError}</p>
        )}

        {actionItems.length > 0 && (
          <div className="rounded-xl border border-purple-500/20 bg-[#0b0814] p-5 space-y-4">
            <h3 className="text-lg font-semibold text-white">
              Extracted Action Items ({actionItems.length})
            </h3>

            <div className="space-y-2">
              <label className="block text-sm text-gray-300">
                Select Project
              </label>

              <select
                value={selectedActionProject}
                onChange={(e) => setSelectedActionProject(e.target.value)}
                className="w-full rounded-lg border border-purple-500/20 bg-[#171225] p-3 text-sm text-white outline-none focus:border-purple-500"
              >
                <option value="">Choose a project</option>

                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>

              {projects.length === 0 && (
                <p className="text-xs text-amber-400">
                  No projects found. Create a project before adding tasks.
                </p>
              )}
            </div>

            {actionSaveMessage && (
              <p className="text-sm text-emerald-400">
                {actionSaveMessage}
              </p>
            )}

            {actionItems.map((item, index) => (
              <div
                key={index}
                className="rounded-lg border border-purple-500/20 bg-[#171225] p-4 space-y-2"
              >
                <h4 className="font-semibold text-white">
                  {index + 1}. {item.title}
                </h4>

                <p className="text-sm text-gray-400">
                  {item.description}
                </p>

                <div className="flex flex-wrap gap-3 text-xs text-gray-300">
                  <span>👤 {item.assignee}</span>
                  <span>📅 {item.deadline || 'No deadline'}</span>
                  <span>⚡ {item.priority}</span>
                </div>

                <button
                  type="button"
                  onClick={() => addActionItemToTasks(item, index)}
                  disabled={
                    !selectedActionProject ||
                    savingActionIndex !== null ||
                    savedActionItems.includes(index)
                  }
                  className="mt-2 rounded-lg bg-violet-600 px-4 py-2 text-sm text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savedActionItems.includes(index)
                    ? '✓ Added to Tasks'
                    : savingActionIndex === index
                      ? 'Adding...'
                      : '+ Add to Tasks'}
                </button>
              </div>
            ))}
          </div>
        )}

        {meetingMinutes && (
          <div className="rounded-xl border border-purple-500/20 bg-[#0b0814] p-5">
            <h3 className="text-lg font-semibold text-white mb-4">
              Generated Meeting Minutes
            </h3>

            <div className="flex flex-wrap gap-3 mb-4">
              <button
                type="button"
                onClick={copyMeetingMinutes}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-sm text-white"
              >
                <Copy size={16} />
                Copy Minutes
              </button>

              <button
                type="button"
                onClick={downloadMeetingMinutes}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm text-white"
              >
                <Download size={16} />
                Download Minutes
              </button>
            </div>

            <div className="whitespace-pre-wrap text-sm leading-7 text-gray-300">
              {meetingMinutes}
            </div>
          </div>
        )}
      </div>

      {/* INVITATION FEEDBACK */}

      {invitationError && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {invitationError}
        </div>
      )}

      {invitationMessage && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">
          {invitationMessage}
        </div>
      )}

      {/* RECEIVED MEETING INVITATIONS */}

      <div className="p-6 rounded-2xl bg-[#171225] border border-white/10 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold">
              Meeting Invitations
            </h3>
            <p className="text-sm text-gray-400 mt-1">
              Meetings your teammates have invited you to.
            </p>
          </div>

          <button
            type="button"
            onClick={loadInvitations}
            disabled={loadingInvitations}
            className="text-sm text-violet-300 hover:text-violet-200 disabled:opacity-50"
          >
            {loadingInvitations ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {loadingInvitations ? (
          <p className="text-sm text-gray-400">
            Loading invitations...
          </p>
        ) : invitations.length === 0 ? (
          <p className="text-sm text-gray-400">
            You have no meeting invitations yet.
          </p>
        ) : (
          <div className="space-y-3">
            {invitations.map((invitation) => (
              <div
                key={invitation.invitation_id}
                className="p-4 rounded-xl bg-[#0b0814] border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div>
                  <h4 className="font-semibold">
                    {invitation.title}
                  </h4>

                  <p className="text-sm text-gray-400 mt-1">
                    Organized by {invitation.organizer_name || 'Team member'}
                  </p>

                  <p className="text-xs text-gray-500 mt-2">
                    {new Date(invitation.scheduled_at).toLocaleString()}
                  </p>

                  <span
                    className={`inline-block mt-2 text-xs px-2.5 py-1 rounded-full ${
                      invitation.invitation_status === 'Accepted'
                        ? 'bg-emerald-500/10 text-emerald-400'
                        : invitation.invitation_status === 'Declined'
                          ? 'bg-red-500/10 text-red-400'
                          : 'bg-amber-500/10 text-amber-300'
                    }`}
                  >
                    {invitation.invitation_status}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {invitation.invitation_status === 'Pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          respondToInvitation(
                            invitation.invitation_id,
                            'Accepted'
                          )
                        }
                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm"
                      >
                        Accept
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          respondToInvitation(
                            invitation.invitation_id,
                            'Declined'
                          )
                        }
                        className="px-4 py-2 rounded-lg bg-red-600/80 hover:bg-red-500 text-sm"
                      >
                        Decline
                      </button>
                    </>
                  )}

                  {invitation.invitation_status === 'Accepted' &&
                    invitation.meeting_status !== 'Cancelled' && (
                      <button
                        type="button"
                        onClick={() => {
                          setRoomId(invitation.room_id)
                          startOrJoinCall(invitation.room_id)
                        }}
                        disabled={loadingVideo || Boolean(activeCall)}
                        className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-sm"
                      >
                        {loadingVideo ? 'Connecting...' : 'Join Meeting'}
                      </button>
                    )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* CREATE / EDIT MEETING FORM */}

      {showForm && (
        <div className="p-6 rounded-2xl bg-[#171225] border border-violet-500/30">
          <div className="flex justify-between items-center mb-5">
            <div>
              <h3 className="text-xl font-semibold">
                {editingMeetingId !== null ? 'Edit Meeting' : 'Schedule New Meeting'}
              </h3>
              <p className="text-sm text-gray-400 mt-1">
                {editingMeetingId !== null
                  ? 'Update the meeting details below.'
                  : 'Add your meeting details.'}
              </p>
            </div>

            <button
              onClick={resetMeetingForm}
              className="p-2 rounded-lg hover:bg-white/10"
              aria-label="Close form"
            >
              <X size={20} />
            </button>
          </div>

          <form onSubmit={saveMeeting} className="space-y-4">
            <div>
              <label className="block text-sm text-gray-300 mb-2">
                Meeting Title
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter meeting title"
                required
                className="w-full p-3 rounded-xl bg-[#0b0814] border border-white/10 outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-300 mb-2">
                Description (optional)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add meeting agenda or details"
                rows={3}
                className="w-full p-3 rounded-xl bg-[#0b0814] border border-white/10 outline-none focus:border-violet-500 resize-y"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm text-gray-300 mb-2">
                  Date
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="w-full p-3 rounded-xl bg-[#0b0814] border border-white/10 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-300 mb-2">
                  Time
                </label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  required
                  className="w-full p-3 rounded-xl bg-[#0b0814] border border-white/10 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-300 mb-2">
                  Participants
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={participants}
                  onChange={(e) => setParticipants(e.target.value)}
                  placeholder="Number of members"
                  required
                  className="w-full p-3 rounded-xl bg-[#0b0814] border border-white/10 outline-none"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={savingMeeting}
                className="px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50"
              >
                {savingMeeting
                  ? 'Saving...'
                  : editingMeetingId !== null
                    ? 'Save Changes'
                    : 'Create Meeting'}
              </button>

              <button
                type="button"
                onClick={resetMeetingForm}
                className="px-6 py-3 rounded-xl bg-white/10"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SEARCH */}

      <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-[#171225] border border-white/10">
        <Search size={18} className="text-gray-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search meetings..."
          className="bg-transparent outline-none text-sm w-full"
        />
      </div>

      {/* MEETING LIST */}

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">
            All Meetings
          </h3>

          <button
            type="button"
            onClick={loadMeetings}
            disabled={loadingMeetings}
            className="text-sm text-violet-300 hover:text-violet-200 disabled:opacity-50"
          >
            {loadingMeetings ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {loadingMeetings && (
          <p className="text-center text-gray-400 py-8">
            Loading meetings...
          </p>
        )}

        {!loadingMeetings &&
          filteredMeetings.map((meeting) => (
            <div key={meeting.id} className="space-y-3">
              <div className="p-5 rounded-2xl bg-[#171225] border border-white/10 hover:border-violet-500/40 transition">
                <div className="flex flex-col sm:flex-row justify-between gap-4">
                  <div className="flex gap-4">
                    <div className="w-12 h-12 shrink-0 rounded-xl bg-violet-600/15 flex items-center justify-center text-violet-300">
                      <Video size={23} />
                    </div>

                    <div>
                      <h4 className="font-semibold">
                        {meeting.title}
                      </h4>

                      <div className="flex flex-wrap gap-4 mt-3 text-xs text-gray-400">
                        <span className="flex items-center gap-2">
                          <CalendarDays size={14} />
                          {meeting.date}
                        </span>

                        <span className="flex items-center gap-2">
                          <Clock size={14} />
                          {meeting.time}
                        </span>

                        <span className="flex items-center gap-2">
                          <Users size={14} />
                          {meeting.participants}
                        </span>
                      </div>

                      <p className="text-xs text-gray-500 mt-2">
                        Room ID: {meeting.room_id}
                      </p>

                      <button
                        type="button"
                        onClick={() => copyRoomId(meeting.room_id)}
                        className="text-xs text-violet-300 hover:text-violet-200 mt-2"
                      >
                        <Copy size={12} className="inline mr-1" />
                        Copy Room ID
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 flex-wrap">
                    {(meeting.status === 'Upcoming' ||
                      meeting.status === 'Scheduled') && (
                      <button
                        type="button"
                        onClick={() => {
                          setInvitationError('')
                          setInvitationMessage('')
                          setSelectedMembers([])
                          setInviteMeetingId(
                            inviteMeetingId === meeting.id
                              ? null
                              : meeting.id
                          )
                        }}
                        className="px-3 py-2 rounded-lg bg-violet-600/20 text-violet-300 hover:bg-violet-600/30 text-xs"
                      >
                        {inviteMeetingId === meeting.id
                          ? 'Close Invites'
                          : 'Invite Team'}
                      </button>
                    )}

                    <span
                      className={`text-xs px-3 py-2 rounded-full ${
                        meeting.status === 'Completed'
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : meeting.status === 'Cancelled'
                            ? 'bg-red-500/10 text-red-400'
                            : meeting.status === 'Live'
                              ? 'bg-red-500/10 text-red-300'
                              : 'bg-violet-500/10 text-violet-300'
                      }`}
                    >
                      {meeting.status}
                    </span>

                    <select
                      aria-label={`Change status for ${meeting.title}`}
                      value={
                        meeting.status === 'Upcoming'
                          ? 'Scheduled'
                          : meeting.status
                      }
                      onChange={(e) =>
                        updateMeetingStatus(
                          meeting.id,
                          e.target.value as
                            | 'Scheduled'
                            | 'Live'
                            | 'Completed'
                            | 'Cancelled'
                        )
                      }
                      className="px-2 py-2 rounded-lg bg-[#0b0814] border border-white/10 text-xs text-gray-200 outline-none focus:border-violet-500"
                    >
                      <option value="Scheduled">Scheduled</option>
                      <option value="Live">Live</option>
                      <option value="Completed">Completed</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>

                    <button
                      type="button"
                      title="Edit meeting"
                      onClick={() => openEditMeeting(meeting)}
                      className="p-2 rounded-lg bg-white/10 text-gray-200 hover:bg-violet-600/30 hover:text-violet-200"
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      type="button"
                      title="Delete meeting"
                      onClick={() => deleteMeeting(meeting)}
                      className="p-2 rounded-lg bg-red-500/10 text-red-300 hover:bg-red-500/20"
                    >
                      <Trash2 size={16} />
                    </button>

                    {(meeting.status === 'Upcoming' ||
                      meeting.status === 'Scheduled' ||
                      meeting.status === 'Live') && (
                      <button
                        type="button"
                        title="Start or join this meeting's video room"
                        onClick={() => startOrJoinCall(meeting.room_id)}
                        disabled={loadingVideo || Boolean(activeCall)}
                        className="p-2 rounded-lg bg-violet-600/20 text-violet-300 hover:bg-violet-600/40 disabled:opacity-50"
                      >
                        <ArrowUpRight size={18} />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* SELECT TEAM MEMBERS TO INVITE */}

              {inviteMeetingId === meeting.id && (
                <div className="p-4 rounded-xl bg-[#0b0814] border border-violet-500/20 space-y-4">
                  <div>
                    <h4 className="font-semibold">
                      Invite Accepted Team Members
                    </h4>
                    <p className="text-xs text-gray-400 mt-1">
                      Select teammates who have already accepted your team invitation.
                    </p>
                  </div>

                  {teamMembers.length === 0 ? (
                    <p className="text-sm text-gray-400">
                      No accepted team members are available to invite yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {teamMembers.map((member) => (
                        <label
                          key={member.id}
                          className="flex items-center gap-3 p-3 rounded-lg bg-white/5 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={selectedMembers.includes(member.id)}
                            onChange={(e) => {
                              setSelectedMembers((current) =>
                                e.target.checked
                                  ? [...current, member.id]
                                  : current.filter(
                                      (id) => id !== member.id
                                    )
                              )
                            }}
                            className="accent-violet-500"
                          />

                          <span className="min-w-0">
                            <span className="block text-sm">
                              {member.name}
                            </span>
                            <span className="block text-xs text-gray-400 break-all">
                              {member.email}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={sendInvitations}
                    disabled={
                      sendingInvitations ||
                      selectedMembers.length === 0
                    }
                    className="px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-sm"
                  >
                    {sendingInvitations
                      ? 'Sending...'
                      : `Send Invitations (${selectedMembers.length})`}
                  </button>
                </div>
              )}
            </div>
          ))}

        {!loadingMeetings && filteredMeetings.length === 0 && (
          <p className="text-center text-gray-400 py-10">
            {search
              ? 'No meetings match your search.'
              : 'No scheduled meetings yet. Click Schedule Meeting to create your first meeting.'}
          </p>
        )}
      </div>
    </div>
  )
}

export default Meetings