import { useState } from 'react'
import { useAuth } from '@clerk/react'
import {
  Bot,
  Send,
  Sparkles,
  User,
  MessageSquare,
  Lightbulb,
  ListChecks,
  X,
} from 'lucide-react'

type ChatMessage = {
  id: number
  role: 'user' | 'assistant'
  content: string
}

const API = 'http://127.0.0.1:5000/api'

function AIAssistant() {
  const { getToken } = useAuth()

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      role: 'assistant',
      content:
        "Hello! I'm your CollabAI assistant. I can help you organize projects, plan tasks, and improve team productivity. What would you like help with today?",
    },
  ])

  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)

  const suggestions = [
    {
      icon: ListChecks,
      title: 'Create a task plan',
      description: 'Break a project into simple tasks.',
    },
    {
      icon: MessageSquare,
      title: 'Summarize a discussion',
      description: 'Get the key points from a conversation.',
    },
    {
      icon: Lightbulb,
      title: 'Generate project ideas',
      description: 'Explore ideas for your next project.',
    },
  ]

  const sendMessage = async (text?: string) => {
    const messageText = (text ?? input).trim()

    if (!messageText || loading) return

    const userMessage: ChatMessage = {
      id: Date.now(),
      role: 'user',
      content: messageText,
    }

    const history = messages
      .filter((message) => message.id !== 1)
      .map((message) => ({
        role: message.role,
        content: message.content,
      }))

    setMessages((previous) => [...previous, userMessage])
    setInput('')
    setLoading(true)
    try {
      const token = await getToken()

      if (!token) {
        throw new Error('Please sign in again to use the AI Assistant.')
      }

      const response = await fetch(`${API}/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: messageText,
          history,
        }),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || 'Unable to get an AI response.'
        )
      }

      const assistantMessage: ChatMessage = {
        id: Date.now() + 1,
        role: 'assistant',
        content: data.reply || 'I could not generate a response.',
      }

      setMessages((previous) => [...previous, assistantMessage])
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Something went wrong. Please try again.'

      setMessages((previous) => [
        ...previous,
        {
          id: Date.now() + 2,
          role: 'assistant',
          content: `Sorry, ${errorMessage}`,
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  const clearChat = () => {
    setMessages([
      {
        id: Date.now(),
        role: 'assistant',
        content:
          "Hello! I'm your CollabAI assistant. How can I help you today?",
      },
    ])

    setInput('')
    setMascotState('idle')
  }

  return (
    <div className="space-y-6">

      {/* Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">AI Assistant</h2>
          <p className="text-gray-400 text-sm mt-1">
            Your intelligent workspace companion
          </p>
        </div>

        <button
          onClick={clearChat}
          className="flex items-center gap-2 px-4 py-2 rounded-xl border border-purple-500/30 text-gray-300 hover:bg-purple-500/10 transition"
        >
          <X size={16} />
          Clear chat
        </button>
      </div>

      {/* AI Welcome Card */}
      <div className="rounded-2xl border border-purple-500/20 bg-gradient-to-br from-purple-900/40 via-[#171126] to-[#171126] p-6 md:p-8">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-purple-600/30 flex items-center justify-center">
            <Bot size={30} className="text-purple-300" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xl font-bold">
                CollabAI Intelligence
              </h3>
              <Sparkles size={17} className="text-purple-300" />
            </div>

            <p className="text-sm text-gray-400 mt-1">
              Ask questions and explore ideas for your team.
            </p>
          </div>
        </div>
      </div>

      {/* Suggestions */}
      <div>
        <h3 className="font-semibold mb-4">
          What can I help you with?
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {suggestions.map((suggestion) => {
            const Icon = suggestion.icon

            return (
              <button
                key={suggestion.title}
                onClick={() => sendMessage(suggestion.title)}
                disabled={loading}
                className="text-left p-5 rounded-2xl bg-[#171126] border border-purple-900/30 hover:border-purple-500/50 transition disabled:opacity-50"
              >
                <div className="w-10 h-10 rounded-xl bg-purple-600/20 flex items-center justify-center mb-4">
                  <Icon size={20} className="text-purple-300" />
                </div>

                <h4 className="font-semibold mb-2">
                  {suggestion.title}
                </h4>

                <p className="text-sm text-gray-400">
                  {suggestion.description}
                </p>
              </button>
            )
          })}
        </div>
      </div>

      {/* Chat and 3D Mascot Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

        {/* Chat Window */}
        <div className="lg:col-span-2 rounded-2xl bg-[#171126] border border-purple-900/30 overflow-hidden">

          {/* Chat Header */}
          <div className="p-5 border-b border-purple-900/30 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-600/20 flex items-center justify-center">
              <Bot size={21} className="text-purple-300" />
            </div>

            <div>
              <h3 className="font-semibold">AI Chat</h3>
              <p className="text-xs text-green-400">
                AI assistant connected
              </p>
            </div>
          </div>

          {/* Messages */}
          <div className="h-[380px] overflow-y-auto p-5 space-y-5">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex gap-3 ${
                  message.role === 'user'
                    ? 'justify-end'
                    : 'justify-start'
                }`}
              >
                {message.role === 'assistant' && (
                  <div className="w-9 h-9 shrink-0 rounded-xl bg-purple-600/20 flex items-center justify-center">
                    <Bot size={19} className="text-purple-300" />
                  </div>
                )}

                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-6 whitespace-pre-wrap break-words ${
                    message.role === 'user'
                      ? 'bg-purple-600 text-white'
                      : 'bg-[#241b35] text-gray-200'
                  }`}
                >
                  {message.content}
                </div>

                {message.role === 'user' && (
                  <div className="w-9 h-9 shrink-0 rounded-xl bg-indigo-600/20 flex items-center justify-center">
                    <User size={19} className="text-indigo-300" />
                  </div>
                )}
              </div>
            ))}

            {/* Thinking Indicator */}
            {loading && (
              <div className="flex gap-3 items-center">
                <div className="w-9 h-9 shrink-0 rounded-xl bg-purple-600/20 flex items-center justify-center">
                  <Bot size={19} className="text-purple-300" />
                </div>

                <div className="rounded-2xl px-4 py-3 bg-[#241b35] text-sm text-gray-400">
                  AI is thinking...
                </div>
              </div>
            )}
          </div>

          {/* Message Input */}
          <div className="p-4 border-t border-purple-900/30">
            <form
              onSubmit={(event) => {
                event.preventDefault()
                sendMessage()
              }}
              className="flex items-center gap-3 bg-[#0f0a1b] border border-purple-900/40 rounded-xl p-2"
            >
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Ask your AI assistant anything..."
                disabled={loading}
                className="flex-1 min-w-0 bg-transparent outline-none px-3 py-2 text-sm text-white placeholder:text-gray-500 disabled:opacity-50"
              />

              <button
                type="submit"
                disabled={!input.trim() || loading}
                className="w-11 h-11 shrink-0 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition"
              >
                <Send size={19} />
              </button>
            </form>

            <p className="text-xs text-gray-500 text-center mt-3">
              Powered by Google Gemini · CollabAI Assistant
            </p>
          </div>
        </div>

        {/* 3D AI Mascot */}
        <div className="rounded-2xl bg-[#171126] border border-purple-900/30 p-4 lg:sticky lg:top-6">
          <div className="text-center mb-2">
            <h3 className="font-semibold text-purple-200">
              Meet Your AI Companion
            </h3>
            <p className="text-xs text-gray-400 mt-1">
              Your intelligent workspace buddy
            </p>
          </div>

          <AIMascot state={mascotState} />

          <div className="flex justify-center mt-2">
            <span className="text-xs px-3 py-1 rounded-full bg-purple-600/20 text-purple-300">
              {mascotState === 'thinking'
                ? 'Processing your request'
                : mascotState === 'speaking'
                  ? 'Gemini has responded'
                  : 'Ready to help'}
            </span>
          </div>
        </div>

      </div>
    </div>
  )
}

export default AIAssistant
