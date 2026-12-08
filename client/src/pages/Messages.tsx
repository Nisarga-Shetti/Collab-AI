import EmojiPicker from 'emoji-picker-react'
import { useEffect, useRef, useState, lazy, Suspense } from 'react'
import { useAuth } from '@clerk/react'
import { StreamChat, type Channel } from 'stream-chat'
import { useVideoCall } from '../context/VideoCallContext'
import {
  Search,
  Send,
  Paperclip,
  MoreVertical,
  Phone,
  Video,
  Smile,
  Plus,
  PhoneOff,
  Loader2,
  Trash2,
  Mic,
  Square,
  X,
  AudioLines,
} from 'lucide-react'

const StreamCall = lazy(() =>
  import('@stream-io/video-react-sdk').then((module) => ({
    default: module.StreamCall,
  }))
)

const StreamTheme = lazy(() =>
  import('@stream-io/video-react-sdk').then((module) => ({
    default: module.StreamTheme,
  }))
)

const SpeakerLayout = lazy(() =>
  import('@stream-io/video-react-sdk').then((module) => ({
    default: module.SpeakerLayout,
  }))
)

const CallControls = lazy(() =>
  import('@stream-io/video-react-sdk').then((module) => ({
    default: module.CallControls,
  }))
)

const API = 'http://127.0.0.1:5000/api'

type Contact = {
  id: string
  name: string
  image?: string
}

type ChatAttachment = {
  type: 'image' | 'file' | 'audio'
  url: string
  name: string
  mimeType?: string
}

type ChatMessage = {
  id: string
  text: string
  time: string
  own: boolean
  seen: boolean
  createdAt?: Date | string | number
  attachments: ChatAttachment[]
}

type Chat = {
  id: string
  name: string
  initials: string
  color: string
  image?: string
  online: boolean
  lastSeen: string
  preview: string
  time: string
  messages: ChatMessage[]
  unreadCount: number
}

type CallMode = 'voice' | 'video'

type AudioAttachment = {
  mime_type?: string
}

const avatarColors = [
  'bg-pink-600',
  'bg-blue-600',
  'bg-emerald-600',
  'bg-violet-600',
  'bg-orange-600',
]

function getAttachmentMimeType(attachment: unknown): string | undefined {
  return (attachment as AudioAttachment | null)?.mime_type
}

function toTimestampMs(value: unknown): number {
  if (value === undefined || value === null || value === '') {
    return NaN
  }

  if (value instanceof Date) {
    return value.getTime()
  }

  const numericValue = Number(value)

  if (Number.isFinite(numericValue)) {
    if (numericValue > 100000000000000) {
      return numericValue / 1000000
    }

    if (numericValue < 100000000000) {
      return numericValue * 1000
    }

    return numericValue
  }

  return new Date(String(value)).getTime()
}

function formatTime(value?: Date | string | number) {
  const milliseconds = toTimestampMs(value)

  if (!Number.isFinite(milliseconds)) return ''

  return new Date(milliseconds).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatLastSeen(value?: Date | string | number) {
  const milliseconds = toTimestampMs(value)

  if (!Number.isFinite(milliseconds)) {
    return 'Last seen unavailable'
  }

  const date = new Date(milliseconds)
  const now = new Date()

  const time = date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })

  if (date.toDateString() === now.toDateString()) {
    return `Last seen today at ${time}`
  }

  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)

  if (date.toDateString() === yesterday.toDateString()) {
    return `Last seen yesterday at ${time}`
  }

  return `Last seen ${date.toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
  })} at ${time}`
}

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60

  return `${String(minutes).padStart(2, '0')}:${String(
    remainingSeconds
  ).padStart(2, '0')}`
}

function mapMessages(
  messages: NonNullable<Channel['messagePaginator']['items']>,
  currentUserId: string,
  otherUserReadTime: number
): ChatMessage[] {
  return messages.map((msg) => {
    const own = msg.user?.id === currentUserId
    const createdAt = msg.created_at
    const messageTime = toTimestampMs(createdAt)

    return {
      id: msg.id || String(createdAt),
      text: msg.text || '',
      time: formatTime(createdAt),
      own,
      seen:
        own &&
        Number.isFinite(messageTime) &&
        Number.isFinite(otherUserReadTime) &&
        messageTime <= otherUserReadTime,
      createdAt,
      attachments: (msg.attachments || [])
        .map((attachment) => ({
          type:
            attachment.type === 'image'
              ? 'image' as const
              : attachment.type === 'audio'
                ? 'audio' as const
                : 'file' as const,
          url: attachment.image_url || attachment.asset_url || '',
          name: attachment.title || 'Attachment',
          mimeType: getAttachmentMimeType(attachment),
        }))
        .filter((attachment) => Boolean(attachment.url)),
    }
  })
}

function Messages() {
  const { getToken, userId } = useAuth()

  const {
    activeCall,
    loadingVideo,
    videoError,
    clearVideoError,
    startDirectCall,
    leaveCall,
  } = useVideoCall()

  const [chats, setChats] = useState<Chat[]>([])
  const [activeChat, setActiveChat] = useState('')
  const activeChatRef = useRef('')

  activeChatRef.current = activeChat

  const [message, setMessage] = useState('')
  const [isOtherTyping, setIsOtherTyping] = useState(false)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [calling, setCalling] = useState(false)
  const [callMode, setCallMode] = useState<CallMode | null>(null)
  const [error, setError] = useState('')

  const [pendingFiles, setPendingFiles] = useState<File[]>([])
  const [uploadingFiles, setUploadingFiles] = useState(false)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)

  const [isRecording, setIsRecording] = useState(false)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [audioPreview, setAudioPreview] = useState('')
  const [recordingTime, setRecordingTime] = useState(0)
  const [sendingVoice, setSendingVoice] = useState(false)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const audioStreamRef = useRef<MediaStream | null>(null)

  const clientRef = useRef<StreamChat | null>(null)
  const channelsRef = useRef<Map<string, Channel>>(new Map())
  const bottomRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    return () => {
      if (audioPreview) {
        URL.revokeObjectURL(audioPreview)
      }
    }
  }, [audioPreview])

  useEffect(() => {
    return () => {
      audioStreamRef.current?.getTracks().forEach((track) => {
        track.stop()
      })
    }
  }, [])

  // Load authenticated user and Stream Chat conversations.
  useEffect(() => {
    let cancelled = false
    let connectedClient: StreamChat | null = null

    const loadChat = async () => {
      if (!userId) {
        setLoading(false)
        return
      }

      try {
        setLoading(true)
        setError('')

        const clerkToken = await getToken()

        if (!clerkToken) {
          throw new Error(
            'Authentication token is unavailable. Please sign in again.'
          )
        }

        const headers = {
          Authorization: `Bearer ${clerkToken}`,
          'Content-Type': 'application/json',
        }

        const registerResponse = await fetch(`${API}/chat/users`, {
          method: 'POST',
          headers,
        })

        if (!registerResponse.ok) {
          throw new Error('Could not register your chat account.')
        }

        const tokenResponse = await fetch(`${API}/chat/token`, {
          method: 'POST',
          headers,
        })

        if (!tokenResponse.ok) {
          throw new Error('Could not retrieve your Stream Chat token.')
        }

        const tokenData = await tokenResponse.json()

        if (!tokenData.token || !tokenData.apiKey) {
          throw new Error('Stream Chat credentials are incomplete.')
        }

        const client = new StreamChat(tokenData.apiKey)
        connectedClient = client

        await client.connectUser({ id: userId }, tokenData.token)

        if (cancelled) {
          await client.disconnectUser()
          return
        }

        clientRef.current = client

        const contactsResponse = await fetch(`${API}/chat/contacts`, {
          headers,
        })

        if (!contactsResponse.ok) {
          throw new Error('Could not load your team contacts.')
        }

        const contactsData = await contactsResponse.json()
        const contacts: Contact[] = contactsData.contacts || []

        if (cancelled) return

        if (contacts.length === 0) {
          setChats([])
          setLoading(false)
          return
        }

        const loadedChats: Chat[] = []

        for (let index = 0; index < contacts.length; index++) {
          const contact = contacts[index]

          if (!contact.id || contact.id === userId) continue

          try {
            const channel = client.channel('messaging', undefined, {
              members: [
                { user_id: userId },
                { user_id: contact.id },
              ],
            })

            await channel.watch({ presence: true })

            channel.on('typing.start', (event) => {
              if (
                event.user?.id === contact.id &&
                activeChatRef.current === contact.id
              ) {
                setIsOtherTyping(true)
              }
            })

            channel.on('typing.stop', (event) => {
              if (
                event.user?.id === contact.id &&
                activeChatRef.current === contact.id
              ) {
                setIsOtherTyping(false)
              }
            })

            channel.on('user.presence.changed', (event) => {
              if (!event.user || event.user.id !== contact.id) return

              setChats((currentChats) =>
                currentChats.map((chat) =>
                  chat.id === contact.id
                    ? {
                        ...chat,
                        online: Boolean(event.user?.online),
                        lastSeen: event.user?.online
                          ? ''
                          : formatLastSeen(event.user?.last_active),
                      }
                    : chat
                )
              )
            })

            channel.on('message.read', (event) => {
              const readerId = event.user?.id

              if (!readerId || readerId === userId) return

              const readState = channel.state.read[readerId]
              const readTime = toTimestampMs(readState?.last_read)

              if (!Number.isFinite(readTime)) return

              setChats((currentChats) =>
                currentChats.map((chat) =>
                  chat.id === contact.id
                    ? {
                        ...chat,
                        messages: chat.messages.map((msg) => {
                          if (!msg.own || !msg.createdAt) return msg

                          const messageTime = toTimestampMs(msg.createdAt)

                          if (!Number.isFinite(messageTime)) return msg

                          return {
                            ...msg,
                            seen: messageTime <= readTime,
                          }
                        }),
                      }
                    : chat
                )
              )
            })

            channel.on('message.new', (event) => {
              const incoming = event.message

              if (
                !incoming ||
                (!incoming.text && !(incoming.attachments?.length))
              ) {
                return
              }

              const newMessage: ChatMessage = {
                id: incoming.id || String(incoming.created_at),
                text: incoming.text || '',
                time: formatTime(incoming.created_at),
                own: incoming.user?.id === userId,
                seen: false,
                createdAt: incoming.created_at,
                attachments: (incoming.attachments || [])
                  .map((item) => ({
                    type:
                      item.type === 'image'
                        ? 'image' as const
                        : item.type === 'audio'
                          ? 'audio' as const
                          : 'file' as const,
                    url: item.image_url || item.asset_url || '',
                    name: item.title || 'Attachment',
                    mimeType: getAttachmentMimeType(item),
                  }))
                  .filter((item) => Boolean(item.url)),
              }

              setChats((currentChats) =>
                currentChats.map((chat) => {
                  if (chat.id !== contact.id) return chat

                  const alreadyExists = chat.messages.some(
                    (msg) => msg.id === newMessage.id
                  )

                  if (alreadyExists) return chat

                  return {
                    ...chat,
                    messages: [...chat.messages, newMessage],
                    preview:
                      newMessage.text ||
                      (newMessage.attachments.some(
                        (item) => item.type === 'audio'
                      )
                        ? 'Voice message'
                        : 'Attachment'),
                    time: newMessage.time,
                    unreadCount:
                      newMessage.own ||
                      chat.id === activeChatRef.current
                        ? chat.unreadCount
                        : chat.unreadCount + 1,
                  }
                })
              )
            })

            channel.on('message.deleted', (event) => {
              const deletedId = event.message?.id

              if (!deletedId) return

              setChats((currentChats) =>
                currentChats.map((chat) =>
                  chat.id === contact.id
                    ? {
                        ...chat,
                        messages: chat.messages.filter(
                          (msg) => msg.id !== deletedId
                        ),
                      }
                    : chat
                )
              )
            })

            channelsRef.current.set(contact.id, channel)

            const contactMember = Object.values(
              channel.state.members
            ).find((member) => member.user?.id === contact.id)

            const contactOnline = Boolean(contactMember?.user?.online)

            const contactLastSeen = contactOnline
              ? ''
              : formatLastSeen(contactMember?.user?.last_active)

            const initialReadState = channel.state.read[contact.id]
            const initialReadTime = toTimestampMs(
              initialReadState?.last_read
            )

            const messages = mapMessages(
              channel.messagePaginator.items ?? [],
              userId,
              initialReadTime
            )

            const latestMessage = messages[messages.length - 1]

            loadedChats.push({
              id: contact.id,
              name: contact.name || 'Team Member',
              initials: getInitials(contact.name || 'Team Member'),
              color: avatarColors[index % avatarColors.length],
              image: contact.image,
              online: contactOnline,
              lastSeen: contactLastSeen,
              preview:
                latestMessage?.text ||
                (latestMessage?.attachments.some(
                  (item) => item.type === 'audio'
                )
                  ? 'Voice message'
                  : latestMessage?.attachments.length
                    ? 'Attachment'
                    : 'Start a conversation'),
              time: latestMessage?.time || '',
              messages,
              unreadCount: channel.countUnread(),
            })
          } catch (channelError) {
            console.error(
              `Could not load conversation with ${contact.name}:`,
              channelError
            )
          }
        }

        if (cancelled) return

        setChats(loadedChats)
        setActiveChat('')
        activeChatRef.current = ''
        setIsOtherTyping(false)
      } catch (err) {
        console.error('CHAT INITIALIZATION ERROR:', err)

        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to connect to chat.'
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadChat()

    return () => {
      cancelled = true
      channelsRef.current.clear()
      clientRef.current = null

      if (connectedClient) {
        void connectedClient.disconnectUser().catch(console.error)
      }
    }
  }, [getToken, userId])

  const selectedChat = chats.find((chat) => chat.id === activeChat)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'end',
    })
  }, [selectedChat?.messages.length, activeChat])

  // Voice recording timer.
  useEffect(() => {
    if (!isRecording) return

    const interval = window.setInterval(() => {
      setRecordingTime((current) => current + 1)
    }, 1000)

    return () => window.clearInterval(interval)
  }, [isRecording])

  // Start voice recording.
  const startRecording = async () => {
    try {
      setError('')

      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        throw new Error(
          'Voice recording is not supported in this browser.'
        )
      }

      if (!activeChat) {
        throw new Error('Please select a conversation first.')
      }

      if (audioPreview) {
        URL.revokeObjectURL(audioPreview)
      }

      setAudioPreview('')
      setAudioBlob(null)
      setRecordingTime(0)

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      })

      audioStreamRef.current = stream
      audioChunksRef.current = []

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
      ]

      const supportedType = preferredTypes.find((type) =>
        MediaRecorder.isTypeSupported(type)
      )

      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream)

      mediaRecorderRef.current = recorder

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        })

        if (blob.size > 0) {
          setAudioBlob(blob)
          setAudioPreview(URL.createObjectURL(blob))
        } else {
          setError('No audio was recorded. Please try again.')
        }

        stream.getTracks().forEach((track) => track.stop())
        audioStreamRef.current = null
      }

      recorder.start()
      setIsRecording(true)
    } catch (err) {
      console.error('VOICE RECORDING ERROR:', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Could not access your microphone.'
      )

      audioStreamRef.current?.getTracks().forEach((track) => {
        track.stop()
      })

      audioStreamRef.current = null
      setIsRecording(false)
    }
  }

  // Stop voice recording.
  const stopRecording = () => {
    const recorder = mediaRecorderRef.current

    if (recorder && recorder.state === 'recording') {
      recorder.stop()
    }

    setIsRecording(false)
  }

  // Cancel voice recording or preview.
  const cancelVoiceMessage = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop()
    }

    audioStreamRef.current?.getTracks().forEach((track) => {
      track.stop()
    })

    audioStreamRef.current = null
    mediaRecorderRef.current = null
    audioChunksRef.current = []

    if (audioPreview) {
      URL.revokeObjectURL(audioPreview)
    }

    setAudioBlob(null)
    setAudioPreview('')
    setRecordingTime(0)
    setIsRecording(false)
    setError('')
  }

  // Send recorded voice message.
  const sendVoiceMessage = async () => {
    if (!audioBlob || !activeChat || sendingVoice) return

    const channel = channelsRef.current.get(activeChat)

    if (!channel) {
      setError('Conversation is not connected. Please refresh the page.')
      return
    }

    try {
      setSendingVoice(true)
      setError('')

      const extension = audioBlob.type.includes('mp4') ? 'm4a' : 'webm'

      const audioFile = new File(
        [audioBlob],
        `voice-message-${Date.now()}.${extension}`,
        {
          type: audioBlob.type || 'audio/webm',
        }
      )

      if (audioFile.size > 25 * 1024 * 1024) {
        throw new Error('Voice message exceeds the 25 MB limit.')
      }

      // Upload audio to Stream Chat.
      const uploadResult = await channel.uploadFile({
        file: audioFile,
      })

      if (!uploadResult.file) {
        throw new Error('Could not upload the voice message.')
      }

      // Send the uploaded audio URL as an attachment.
      const response = await channel.sendMessage({
        message: {
          text: '',
          attachments: [
            {
              type: 'audio',
              asset_url: uploadResult.file,
              title: 'Voice message',
              custom: {
                mime_type: audioBlob.type || 'audio/webm',
              },
            },
          ],
        },
      })

      const sent = response.message

      const newMessage: ChatMessage = {
        id: sent.id || String(Date.now()),
        text: sent.text || '',
        time: formatTime(sent.created_at),
        own: true,
        seen: false,
        createdAt: sent.created_at,
        attachments: (sent.attachments || [])
          .map((item) => ({
            type:
              item.type === 'image'
                ? 'image' as const
                : item.type === 'audio'
                  ? 'audio' as const
                  : 'file' as const,
            url: item.image_url || item.asset_url || '',
            name: item.title || 'Voice message',
            mimeType: getAttachmentMimeType(item),
          }))
          .filter((item) => Boolean(item.url)),
      }

      setChats((current) =>
        current.map((chat) =>
          chat.id === activeChat
            ? {
                ...chat,
                messages: [
                  ...chat.messages.filter(
                    (item) => item.id !== newMessage.id
                  ),
                  newMessage,
                ],
                preview: 'Voice message',
                time: newMessage.time,
              }
            : chat
        )
      )

      if (audioPreview) {
        URL.revokeObjectURL(audioPreview)
      }

      setAudioBlob(null)
      setAudioPreview('')
      setRecordingTime(0)
      setIsRecording(false)
      setShowEmojiPicker(false)
    } catch (err) {
      console.error('VOICE MESSAGE ERROR:', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Could not send the voice message.'
      )
    } finally {
      setSendingVoice(false)
    }
  }

  // Send a text message.
  const sendMessage = async () => {
    const trimmed = message.trim()

    if (!trimmed || !activeChat || sending) return

    const channel = channelsRef.current.get(activeChat)

    if (!channel) {
      setError('Conversation is not connected. Please refresh the page.')
      return
    }

    try {
      setSending(true)
      setError('')

      const response = await channel.sendMessage({
        message: {
          text: trimmed,
        },
      })

      const sentMessage = response.message

      const newMessage: ChatMessage = {
        id: sentMessage.id || String(Date.now()),
        text: sentMessage.text || trimmed,
        time: formatTime(sentMessage.created_at),
        own: true,
        seen: false,
        createdAt: sentMessage.created_at,
        attachments: [],
      }

      setChats((current) =>
        current.map((chat) =>
          chat.id === activeChat
            ? {
                ...chat,
                messages: [
                  ...chat.messages.filter(
                    (item) => item.id !== newMessage.id
                  ),
                  newMessage,
                ],
                preview: newMessage.text,
                time: newMessage.time,
              }
            : chat
        )
      )

      setMessage('')
      setShowEmojiPicker(false)
      void channel.stopTyping()
    } catch (err) {
      console.error('SEND MESSAGE ERROR:', err)
      setError('Message could not be sent. Please try again.')
    } finally {
      setSending(false)
    }
  }

  // Upload and send photos or files.
  const sendAttachments = async () => {
    if (
      !activeChat ||
      pendingFiles.length === 0 ||
      uploadingFiles ||
      sending
    ) {
      return
    }

    const channel = channelsRef.current.get(activeChat)

    if (!channel) {
      setError('Conversation is not connected.')
      return
    }

    try {
      setUploadingFiles(true)
      setError('')

      const attachments: Array<{
        type: 'image' | 'file'
        asset_url: string
        thumb_url?: string
        title?: string
        custom: Record<string, never>
      }> = []

      for (const file of pendingFiles) {
        if (file.size > 100 * 1024 * 1024) {
          throw new Error(`${file.name} exceeds the 100 MB limit.`)
        }

        if (file.type.startsWith('image/')) {
          const result = await channel.uploadImage({ file })

          if (!result.file) {
            throw new Error(`Could not upload image: ${file.name}`)
          }

          attachments.push({
            type: 'image',
            asset_url: result.file,
            thumb_url: result.file,
            title: file.name,
            custom: {},
          })
        } else {
          const result = await channel.uploadFile({ file })

          if (!result.file) {
            throw new Error(`Could not upload file: ${file.name}`)
          }

          attachments.push({
            type: 'file',
            asset_url: result.file,
            title: file.name,
            custom: {},
          })
        }
      }

      const response = await channel.sendMessage({
        message: {
          text: message.trim(),
          attachments,
        },
      })

      const sent = response.message

      const newMessage: ChatMessage = {
        id: sent.id || String(Date.now()),
        text: sent.text || '',
        time: formatTime(sent.created_at),
        own: true,
        seen: false,
        createdAt: sent.created_at,
        attachments: (sent.attachments || [])
          .map((item) => ({
            type:
              item.type === 'image'
                ? 'image' as const
                : item.type === 'audio'
                  ? 'audio' as const
                  : 'file' as const,
            url: item.image_url || item.asset_url || '',
            name: item.title || 'Attachment',
            mimeType: getAttachmentMimeType(item),
          }))
          .filter((item) => Boolean(item.url)),
      }

      setChats((current) =>
        current.map((chat) =>
          chat.id === activeChat
            ? {
                ...chat,
                messages: [
                  ...chat.messages.filter(
                    (item) => item.id !== newMessage.id
                  ),
                  newMessage,
                ],
                preview: newMessage.text || 'Attachment',
                time: newMessage.time,
              }
            : chat
        )
      )

      setPendingFiles([])
      setMessage('')
      setShowEmojiPicker(false)
      void channel.stopTyping()
    } catch (err) {
      console.error('ATTACHMENT ERROR:', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Could not upload attachments.'
      )
    } finally {
      setUploadingFiles(false)
    }
  }

  // Delete your own message.
  const deleteMessage = async (
    messageId: string,
    messageUserId: string
  ) => {
    if (!userId || messageUserId !== userId) {
      setError('You can only delete your own messages.')
      return
    }

    const confirmed = window.confirm(
      'Are you sure you want to delete this message?'
    )

    if (!confirmed) return

    const client = clientRef.current

    if (!client) {
      setError('Chat client is not connected.')
      return
    }

    try {
      setError('')

      await client.deleteMessage(
        { id: messageId },
        { hard: true }
      )

      setChats((currentChats) =>
        currentChats.map((chat) =>
          chat.id === activeChat
            ? {
                ...chat,
                messages: chat.messages.filter(
                  (msg) => msg.id !== messageId
                ),
              }
            : chat
        )
      )
    } catch (err) {
      console.error('DELETE MESSAGE ERROR:', err)

      const errorMessage =
        err instanceof Error ? err.message : String(err)

      if (errorMessage.includes('has been deleted')) {
        setChats((currentChats) =>
          currentChats.map((chat) =>
            chat.id === activeChat
              ? {
                  ...chat,
                  messages: chat.messages.filter(
                    (msg) => msg.id !== messageId
                  ),
                }
              : chat
          )
        )

        setError('')
        return
      }

      setError(`Delete failed: ${errorMessage}`)
    }
  }

  // Start a direct voice or video call.
  const startCall = async (mode: CallMode) => {
    if (!selectedChat || calling || loadingVideo || activeCall) return

    try {
      setCalling(true)
      setCallMode(mode)
      setError('')
      clearVideoError()

      await startDirectCall(
        selectedChat.id,
        mode === 'voice' ? 'audio' : 'video'
      )
    } catch (err) {
      console.error(`${mode.toUpperCase()} CALL ERROR:`, err)

      setCallMode(null)
      setError(
        err instanceof Error
          ? err.message
          : `Could not start the ${mode} call.`
      )
    } finally {
      setCalling(false)
    }
  }

  // Leave the active call.
  const endCall = async () => {
    try {
      await leaveCall()
    } catch (err) {
      console.error('END CALL ERROR:', err)
    } finally {
      setCallMode(null)
    }
  }

  const filteredChats = chats.filter((chat) =>
    chat.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <>
      <div className="h-[calc(100vh-72px)] min-h-[500px] flex flex-col lg:flex-row overflow-hidden rounded-2xl border border-white/10 bg-[#100c1d]">

        {/* Conversation list */}
        <aside className="w-full lg:w-80 shrink-0 border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col">
          <div className="p-5 border-b border-white/10">
            <div className="flex justify-between items-center mb-5">
              <div>
                <h2 className="text-xl font-bold">Messages</h2>
                <p className="text-xs text-gray-400 mt-1">
                  Your conversations
                </p>
              </div>

              <button
                className="p-2 rounded-lg bg-violet-600 hover:bg-violet-500"
                title="Conversations"
                type="button"
              >
                <Plus size={19} />
              </button>
            </div>

            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10">
              <Search size={17} className="text-gray-400" />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search conversations..."
                className="w-full bg-transparent outline-none text-sm text-white placeholder:text-gray-500"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-1">
            {loading && (
              <p className="text-center text-sm text-gray-400 py-8">
                Connecting to chat...
              </p>
            )}

            {!loading && filteredChats.map((chat) => (
              <button
                key={chat.id}
                onClick={async () => {
                  if (isRecording) stopRecording()

                  setActiveChat(chat.id)
                  activeChatRef.current = chat.id
                  setIsOtherTyping(false)
                  setShowEmojiPicker(false)

                  const channel = channelsRef.current.get(chat.id)

                  if (channel) {
                    try {
                      await channel.markRead()
                    } catch (err) {
                      console.error('MARK READ ERROR:', err)
                    }
                  }

                  setChats((currentChats) =>
                    currentChats.map((item) =>
                      item.id === chat.id
                        ? { ...item, unreadCount: 0 }
                        : item
                    )
                  )

                  setError('')
                }}
                className={`w-full text-left p-3 rounded-xl flex gap-3 transition ${
                  activeChat === chat.id
                    ? 'bg-violet-600/20 border border-violet-500/30'
                    : 'hover:bg-white/5 border border-transparent'
                }`}
                type="button"
              >
                <div className="relative shrink-0">
                  {chat.image ? (
                    <img
                      src={chat.image}
                      alt={chat.name}
                      className="w-11 h-11 rounded-full object-cover"
                    />
                  ) : (
                    <div className={`w-11 h-11 rounded-full ${chat.color} flex items-center justify-center font-semibold`}>
                      {chat.initials}
                    </div>
                  )}

                  {chat.online && (
                    <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#100c1d]" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-medium text-sm truncate">
                        {chat.name}
                      </span>

                      {chat.unreadCount > 0 && (
                        <span className="min-w-5 h-5 px-1 rounded-full bg-violet-600 text-white text-[10px] font-bold flex items-center justify-center">
                          {chat.unreadCount}
                        </span>
                      )}
                    </div>

                    <span className="text-[10px] text-gray-500 shrink-0">
                      {chat.time}
                    </span>
                  </div>

                  <p className="text-xs text-gray-400 truncate mt-1">
                    {chat.preview}
                  </p>
                </div>
              </button>
            ))}

            {!loading && filteredChats.length === 0 && (
              <p className="text-center text-sm text-gray-500 py-8">
                {search
                  ? 'No conversations found.'
                  : 'No team contacts available yet.'}
              </p>
            )}
          </div>
        </aside>

        {/* Active conversation */}
        <section className="flex-1 min-w-0 flex flex-col">
          {selectedChat ? (
            <>
              <header className="h-[76px] px-5 border-b border-white/10 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <div className="relative shrink-0">
                    {selectedChat.image ? (
                      <img
                        src={selectedChat.image}
                        alt={selectedChat.name}
                        className="w-10 h-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className={`w-10 h-10 rounded-full ${selectedChat.color} flex items-center justify-center text-sm font-semibold`}>
                        {selectedChat.initials}
                      </div>
                    )}

                    {selectedChat.online && (
                      <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#100c1d]" />
                    )}
                  </div>

                  <div>
                    <h3 className="font-semibold text-sm">
                      {selectedChat.name}
                    </h3>

                    <p className={`text-xs ${
                      isOtherTyping
                        ? 'text-violet-400'
                        : selectedChat.online
                          ? 'text-emerald-400'
                          : 'text-gray-400'
                    }`}>
                      {isOtherTyping ? (
                        <>
                          typing
                          <span className="inline-flex ml-1">
                            <span className="animate-bounce">.</span>
                            <span className="animate-bounce [animation-delay:150ms]">.</span>
                            <span className="animate-bounce [animation-delay:300ms]">.</span>
                          </span>
                        </>
                      ) : selectedChat.online
                        ? '● Online'
                        : selectedChat.lastSeen || 'Offline'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-gray-400">
                  <button
                    onClick={() => void startCall('voice')}
                    disabled={calling || loadingVideo || Boolean(activeCall)}
                    className="p-2 rounded-lg hover:bg-white/5 disabled:opacity-40"
                    title="Start voice call"
                    type="button"
                  >
                    {calling && callMode === 'voice' ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <Phone size={18} />
                    )}
                  </button>

                  <button
                    onClick={() => void startCall('video')}
                    disabled={calling || loadingVideo || Boolean(activeCall)}
                    className="p-2 rounded-lg hover:bg-white/5 disabled:opacity-40"
                    title="Start video call"
                    type="button"
                  >
                    {calling && callMode === 'video' ? (
                      <Loader2 size={19} className="animate-spin" />
                    ) : (
                      <Video size={19} />
                    )}
                  </button>

                  <button
                    className="p-2 rounded-lg hover:bg-white/5"
                    title="More options"
                    type="button"
                  >
                    <MoreVertical size={19} />
                  </button>
                </div>
              </header>

              {/* Message history */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                <div className="text-center">
                  <span className="text-[11px] text-gray-500 bg-white/5 px-3 py-1 rounded-full">
                    Conversation
                  </span>
                </div>

                {selectedChat.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex group ${
                      msg.own ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <div className={`max-w-[80%] sm:max-w-[65%] ${
                      msg.own ? 'items-end' : 'items-start'
                    } flex flex-col`}>

                      {msg.text && (
                        <div className={`px-4 py-3 rounded-2xl text-sm leading-6 break-words ${
                          msg.own
                            ? 'bg-violet-600 text-white rounded-br-sm'
                            : 'bg-[#211a30] text-gray-200 rounded-bl-sm'
                        }`}>
                          {msg.text}
                        </div>
                      )}

                      {/* Uploaded images, files and voice messages */}
                      {msg.attachments.map((attachment, index) => (
                        <div
                          key={`${msg.id}-${index}`}
                          className="mt-2"
                        >
                          {attachment.type === 'image' ? (
                            <a
                              href={attachment.url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <img
                                src={attachment.url}
                                alt={attachment.name}
                                className="max-w-full max-h-64 rounded-xl object-contain"
                              />
                            </a>
                          ) : attachment.type === 'audio' ? (
                            <div className="flex items-center gap-2 p-3 rounded-xl bg-[#211a30] border border-violet-500/20 min-w-[220px]">
                              <AudioLines
                                size={20}
                                className="text-violet-400 shrink-0"
                              />

                              <div className="flex-1 min-w-0">
                                <p className="text-xs text-gray-300 mb-1">
                                  Voice message
                                </p>

                                <audio
                                  controls
                                  preload="metadata"
                                  className="w-full h-9"
                                >
                                  <source
                                    src={attachment.url}
                                    type={attachment.mimeType || undefined}
                                  />
                                  Your browser does not support audio playback.
                                </audio>
                              </div>
                            </div>
                          ) : (
                            <a
                              href={attachment.url}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center gap-2 p-3 rounded-xl bg-[#211a30] text-violet-300 hover:bg-violet-600/20"
                            >
                              <Paperclip size={18} />
                              <span className="text-sm break-all">
                                {attachment.name}
                              </span>
                            </a>
                          )}
                        </div>
                      ))}

                      {/* Message time, read receipt and delete button */}
                      <div className="flex items-center gap-2 mt-1 px-1">
                        <span className="text-[10px] text-gray-500">
                          {msg.time}
                        </span>

                        {msg.own && (
                          <>
                            <span className={`text-[10px] ${
                              msg.seen ? 'text-sky-400' : 'text-gray-500'
                            }`}>
                              {msg.seen ? 'Seen ✓✓' : 'Sent ✓'}
                            </span>

                            <button
                              onClick={() =>
                                void deleteMessage(msg.id, userId || '')
                              }
                              className="text-gray-500 hover:text-red-400 transition opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus:opacity-100"
                              title="Delete message"
                              aria-label="Delete message"
                              type="button"
                            >
                              <Trash2 size={13} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {selectedChat.messages.length === 0 && (
                  <p className="text-center text-sm text-gray-500 py-10">
                    No messages yet. Start the conversation!
                  </p>
                )}

                <div ref={bottomRef} />
              </div>

              {error && (
                <p className="text-xs text-red-400 px-5 py-2">
                  {error}
                </p>
              )}

              {videoError && (
                <p className="text-xs text-red-400 px-5 py-2">
                  {videoError}
                </p>
              )}

              {/* Message composer */}
              <div className="p-4 border-t border-white/10 relative">

                {showEmojiPicker && (
                  <div className="absolute bottom-20 right-14 z-50 shadow-2xl">
                    <EmojiPicker
                      onEmojiClick={(emojiData) => {
                        setMessage((current) => current + emojiData.emoji)
                        setShowEmojiPicker(false)
                      }}
                      width={320}
                      height={400}
                      searchPlaceHolder="Search emoji..."
                      previewConfig={{ showPreview: false }}
                    />
                  </div>
                )}

                {/* Voice recording preview */}
                {(isRecording || audioPreview) && (
                  <div className="mb-3 p-3 rounded-xl bg-violet-600/10 border border-violet-500/30 flex flex-wrap items-center gap-3">
                    {isRecording ? (
                      <>
                        <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />

                        <span className="text-sm text-white">
                          Recording voice...
                        </span>

                        <span className="text-sm text-violet-300 font-mono">
                          {formatDuration(recordingTime)}
                        </span>

                        <button
                          onClick={stopRecording}
                          className="ml-auto flex items-center gap-2 px-3 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs"
                          type="button"
                        >
                          <Square size={14} />
                          Stop
                        </button>
                      </>
                    ) : (
                      <>
                        <AudioLines size={20} className="text-violet-400" />

                        <span className="text-sm text-white">
                          Voice message preview
                        </span>

                        <span className="text-xs text-gray-400 font-mono">
                          {formatDuration(recordingTime)}
                        </span>

                        <audio
                          controls
                          src={audioPreview}
                          className="w-full h-9"
                        />

                        <button
                          onClick={cancelVoiceMessage}
                          disabled={sendingVoice}
                          className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 disabled:opacity-40"
                          title="Discard recording"
                          type="button"
                        >
                          <X size={18} />
                        </button>

                        <button
                          onClick={() => void sendVoiceMessage()}
                          disabled={sendingVoice || !audioBlob}
                          className="ml-auto flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs disabled:opacity-40"
                          type="button"
                        >
                          {sendingVoice ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <Send size={15} />
                          )}

                          {sendingVoice ? 'Sending...' : 'Send voice'}
                        </button>
                      </>
                    )}
                  </div>
                )}

                {/* Pending attachment previews */}
                {pendingFiles.length > 0 && (
                  <div className="mb-3 flex flex-wrap gap-2">
                    {pendingFiles.map((file, index) => (
                      <div
                        key={`${file.name}-${index}`}
                        className="flex items-center gap-2 bg-violet-600/20 border border-violet-500/30 rounded-lg px-3 py-2 text-xs"
                      >
                        <Paperclip size={14} />

                        <span className="max-w-36 truncate">
                          {file.name}
                        </span>

                        <button
                          onClick={() =>
                            setPendingFiles((current) =>
                              current.filter((_, i) => i !== index)
                            )
                          }
                          className="text-red-400 hover:text-red-300"
                          title="Remove attachment"
                          disabled={uploadingFiles}
                          type="button"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2 bg-[#1b1528] border border-white/10 rounded-xl p-2">

                  {/* Attachment picker */}
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={
                      uploadingFiles ||
                      sending ||
                      isRecording ||
                      Boolean(audioPreview)
                    }
                    className="p-2 text-gray-400 hover:text-violet-300 disabled:opacity-40"
                    title="Attach files or photos"
                    type="button"
                  >
                    <Paperclip size={19} />
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip"
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || [])

                      setPendingFiles((current) => [
                        ...current,
                        ...files,
                      ])

                      e.target.value = ''
                    }}
                  />

                  {/* Message input */}
                  <input
                    value={message}
                    disabled={isRecording || Boolean(audioPreview)}
                    onChange={(e) => {
                      const value = e.target.value
                      setMessage(value)

                      const channel = channelsRef.current.get(activeChat)

                      if (channel && value.trim()) {
                        void channel.keystroke().catch((err) => {
                          console.error('TYPING EVENT ERROR:', err)
                        })
                      } else if (channel) {
                        void channel.stopTyping()
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()

                        if (pendingFiles.length > 0) {
                          void sendAttachments()
                        } else {
                          void sendMessage()
                        }
                      }
                    }}
                    placeholder="Write your message..."
                    className="flex-1 min-w-0 bg-transparent outline-none text-sm text-white placeholder:text-gray-500 disabled:opacity-40"
                  />

                  {/* Emoji button */}
                  <button
                    onClick={() =>
                      setShowEmojiPicker((current) => !current)
                    }
                    disabled={isRecording || Boolean(audioPreview)}
                    className={`p-2 transition ${
                      showEmojiPicker
                        ? 'text-violet-400'
                        : 'text-gray-400 hover:text-violet-300'
                    } disabled:opacity-40`}
                    title="Choose emoji"
                    type="button"
                  >
                    <Smile size={19} />
                  </button>

                  {/* Voice recording button */}
                  {!message.trim() && pendingFiles.length === 0 && (
                    <button
                      onClick={() => void startRecording()}
                      disabled={
                        isRecording ||
                        Boolean(audioPreview) ||
                        sendingVoice ||
                        uploadingFiles
                      }
                      className="p-2 rounded-lg text-gray-400 hover:text-violet-300 hover:bg-violet-600/10 disabled:opacity-40 transition"
                      title="Record voice message"
                      type="button"
                    >
                      <Mic size={19} />
                    </button>
                  )}

                  {/* Send message or attachments */}
                  <button
                    onClick={() =>
                      pendingFiles.length > 0
                        ? void sendAttachments()
                        : void sendMessage()
                    }
                    disabled={
                      (!message.trim() && pendingFiles.length === 0) ||
                      sending ||
                      uploadingFiles ||
                      isRecording ||
                      Boolean(audioPreview)
                    }
                    className="p-3 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed transition"
                    title="Send message"
                    type="button"
                  >
                    {uploadingFiles || sending ? (
                      <Loader2 size={17} className="animate-spin" />
                    ) : (
                      <Send size={17} />
                    )}
                  </button>
                </div>

                <p className="text-[10px] text-gray-500 mt-2 text-center">
                  Press Enter to send a message or use the microphone to record a voice message.
                </p>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-6 text-center">
              <div>
                <div className="w-16 h-16 rounded-2xl bg-violet-600/20 flex items-center justify-center mx-auto mb-4">
                  <Send size={28} className="text-violet-400" />
                </div>

                <h3 className="font-semibold text-lg mb-2">
                  {loading ? 'Connecting to Chat' : 'Welcome to Messages'}
                </h3>

                <p className="text-sm text-gray-400 max-w-sm">
                  {loading
                    ? 'Please wait while your conversations load.'
                    : error || 'Select a team member to start a conversation.'}
                </p>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Active voice or video call screen */}
      {activeCall && (
        <div className="fixed inset-0 z-[100] bg-[#090611]/95 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-5xl h-[85vh] max-h-[850px] rounded-2xl overflow-hidden border border-violet-500/30 bg-[#100c1d] flex flex-col shadow-2xl shadow-violet-950/40">
            <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
              <div>
                <h3 className="font-semibold text-white">
                  {callMode === 'voice' ? 'Voice Call' : 'Video Call'}
                </h3>

                <p className="text-xs text-gray-400">
                  {selectedChat?.name || 'Direct call'}
                </p>
              </div>

              <button
                onClick={() => void endCall()}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-medium transition"
                type="button"
              >
                <PhoneOff size={17} />
                End call
              </button>
            </div>

            <div className="flex-1 min-h-0 p-3 sm:p-5">
              <Suspense
                fallback={
                  <div className="h-full flex items-center justify-center text-gray-400">
                    Loading call interface...
                  </div>
                }
              >
                <StreamCall call={activeCall}>
                  <StreamTheme>
                    <div className="h-full flex flex-col">
                      <div className="flex-1 min-h-0 overflow-hidden">
                        <SpeakerLayout />
                      </div>

                      <div className="pt-4 flex justify-center">
                        <CallControls />
                      </div>
                    </div>
                  </StreamTheme>
                </StreamCall>
              </Suspense>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default Messages
