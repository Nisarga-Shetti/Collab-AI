import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@clerk/react'
import { StreamChat, type Channel } from 'stream-chat'
import {
  Search,
  Send,
  Paperclip,
  MoreVertical,
  Phone,
  Video,
  Smile,
  Plus,
} from 'lucide-react'

const API = 'http://127.0.0.1:5000/api'

type Contact = {
  id: string
  name: string
  image?: string
}

type ChatMessage = {
  id: string
  text: string
  time: string
  own: boolean
}

type Chat = {
  id: string
  name: string
  initials: string
  color: string
  image?: string
  online: boolean
  preview: string
  time: string
  messages: ChatMessage[]
  unreadCount: number
}

const avatarColors = [
  'bg-pink-600',
  'bg-blue-600',
  'bg-emerald-600',
  'bg-violet-600',
  'bg-orange-600',
]

function formatTime(value?: Date | string | number) {
  if (!value) return ''

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return ''

  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

function mapMessages(
  messages: NonNullable<Channel['messagePaginator']['items']>,
  currentUserId: string
): ChatMessage[] {
  return messages
    .filter((msg) => Boolean(msg.text))
    .map((msg) => ({
      id: msg.id || String(msg.created_at),
      text: msg.text || '',
      time: formatTime(msg.created_at),
      own: msg.user?.id === currentUserId,
    }))
}

function Messages() {
  const { getToken, userId } = useAuth()

  const [chats, setChats] = useState<Chat[]>([])
  const [activeChat, setActiveChat] = useState('')
  const activeChatRef = useRef('') 
  activeChatRef.current = activeChat
  const [message, setMessage] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const clientRef = useRef<StreamChat | null>(null)
  const channelsRef = useRef<Map<string, Channel>>(new Map())
  const bottomRef = useRef<HTMLDivElement>(null)

  // Load authenticated user and Stream Chat conversations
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
          throw new Error('Authentication token is unavailable. Please sign in again.')
        }

        const headers = {
          Authorization: `Bearer ${clerkToken}`,
          'Content-Type': 'application/json',
        }

        // Register the current user with Stream Chat
        const registerResponse = await fetch(`${API}/chat/users`, {
          method: 'POST',
          headers,
        })

        if (!registerResponse.ok) {
          throw new Error('Could not register your chat account.')
        }

        // Get Stream Chat token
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

        // Connect to Stream Chat
        const client = new StreamChat(tokenData.apiKey)
        connectedClient = client

        await client.connectUser(
          { id: userId },
          tokenData.token
        )

        if (cancelled) {
          await client.disconnectUser()
          return
        }

        clientRef.current = client

        // Load accepted team contacts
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

        // Create or retrieve one-to-one channels
        const loadedChats: Chat[] = []

        for (let index = 0; index < contacts.length; index++) {
          const contact = contacts[index]

          if (!contact.id || contact.id === userId) continue

          try {
            const channel = client.channel(
              'messaging',
              undefined,
              {
                members: [
                  { user_id: userId },
                  { user_id: contact.id },
                ],
              }
            )

            await channel.watch()

            if (cancelled) return

            // Listen for new messages in real time
            channel.on('message.new', (event) => {
              const incoming = event.message

              if (!incoming?.text) return

              const newMessage: ChatMessage = {
                id: incoming.id || String(incoming.created_at),
                text: incoming.text,
                time: formatTime(incoming.created_at),
                own: incoming.user?.id === userId,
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
                    preview: newMessage.text,
                    time: newMessage.time,
                    unreadCount:
                      newMessage.own || chat.id === activeChatRef.current
                        ? chat.unreadCount
                        : chat.unreadCount + 1,
                  }
                })
              )
            })

            channelsRef.current.set(contact.id, channel)

            const messages = mapMessages(
              channel.messagePaginator.items ?? [],
              userId
            )

            const latestMessage = messages[messages.length - 1]

            loadedChats.push({
              id: contact.id,
              name: contact.name || 'Team Member',
              initials: getInitials(contact.name || 'Team Member'),
              color: avatarColors[index % avatarColors.length],
              image: contact.image,
              online: false,
              preview: latestMessage?.text || 'Start a conversation',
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

    loadChat()

    return () => {
      cancelled = true
      channelsRef.current.clear()
      clientRef.current = null

      if (connectedClient) {
        void connectedClient.disconnectUser().catch(console.error)
      }
    }
  }, [getToken, userId])

  const selectedChat = chats.find(
    (chat) => chat.id === activeChat
  )

  // Keep the message list scrolled to the latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'end',
    })
  }, [selectedChat?.messages.length, activeChat])

  // Send message through Stream Chat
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
        time: formatTime(new Date()),
        own: true,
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
    } catch (err) {
      console.error('SEND MESSAGE ERROR:', err)
      setError('Message could not be sent. Please try again.')
    } finally {
      setSending(false)
    }
  }

  const filteredChats = chats.filter((chat) =>
    chat.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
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
                setActiveChat(chat.id)
                activeChatRef.current = chat.id

                const channel = channelsRef.current.get(chat.id)

                if (channel) {
                  await channel.markRead()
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

                <div>
                  <h3 className="font-semibold text-sm">
                    {selectedChat.name}
                  </h3>

                  <p className="text-xs text-gray-400">
                    Team member
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-gray-400">
                <button
                  className="p-2 rounded-lg hover:bg-white/5"
                  title="Voice call"
                >
                  <Phone size={18} />
                </button>

                <button
                  className="p-2 rounded-lg hover:bg-white/5"
                  title="Video call"
                >
                  <Video size={19} />
                </button>

                <button
                  className="p-2 rounded-lg hover:bg-white/5"
                  title="More options"
                >
                  <MoreVertical size={19} />
                </button>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">

              <div className="text-center">
                <span className="text-[11px] text-gray-500 bg-white/5 px-3 py-1 rounded-full">
                  Conversation
                </span>
              </div>

              {selectedChat.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${
                    msg.own ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div className={`max-w-[80%] sm:max-w-[65%] ${
                    msg.own ? 'items-end' : 'items-start'
                  } flex flex-col`}>
                    <div className={`px-4 py-3 rounded-2xl text-sm leading-6 break-words ${
                      msg.own
                        ? 'bg-violet-600 text-white rounded-br-sm'
                        : 'bg-[#211a30] text-gray-200 rounded-bl-sm'
                    }`}>
                      {msg.text}
                    </div>

                    <span className="text-[10px] text-gray-500 mt-1 px-1">
                      {msg.time}
                    </span>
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

            <div className="p-4 border-t border-white/10">
              <div className="flex items-center gap-2 bg-[#1b1528] border border-white/10 rounded-xl p-2">

                <button
                  className="p-2 text-gray-400 hover:text-violet-300"
                  title="Attachments"
                >
                  <Paperclip size={19} />
                </button>

                <input
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      void sendMessage()
                    }
                  }}
                  placeholder="Write your message..."
                  className="flex-1 min-w-0 bg-transparent outline-none text-sm text-white placeholder:text-gray-500"
                />

                <button
                  className="p-2 text-gray-400 hover:text-violet-300"
                  title="Emoji"
                >
                  <Smile size={19} />
                </button>

                <button
                  onClick={async () => void sendMessage()}
                  disabled={!message.trim() || sending}
                  className="p-3 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed transition"
                  title="Send message"
                >
                  <Send size={17} />
                </button>
              </div>

              <p className="text-[10px] text-gray-500 mt-2 text-center">
                Press Enter to send a message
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
  )
}

export default Messages
