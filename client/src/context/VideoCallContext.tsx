import {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import {
  StreamVideo,
  StreamVideoClient,
  CallingState,
  useCalls,
} from '@stream-io/video-react-sdk'
import type { Call } from '@stream-io/video-react-sdk'
import { useAuth } from '@clerk/react'
import { Phone, PhoneOff, Video } from 'lucide-react'

const API = 'http://127.0.0.1:5000/api'

type VideoCallContextType = {
  videoClient: StreamVideoClient | null
  activeCall: Call | null
  incomingCall: Call | null
  loadingVideo: boolean
  videoError: string
  joinRoom: (roomId: string) => Promise<void>
  startDirectCall: (
    targetUserId: string,
    mode: 'audio' | 'video'
  ) => Promise<void>
  acceptIncomingCall: () => Promise<void>
  declineIncomingCall: () => Promise<void>
  leaveCall: () => Promise<void>
  clearVideoError: () => void
}

const VideoCallContext =
  createContext<VideoCallContextType | null>(null)

// Watches for incoming Stream ringing calls.
// This component must be rendered inside StreamVideo.
function IncomingCallWatcher({
  onIncomingCall,
}: {
  onIncomingCall: (call: Call | null) => void
}) {
  const calls = useCalls()

  useEffect(() => {
    const incomingCalls = calls.filter(
      (call) =>
        !call.isCreatedByMe &&
        call.state.callingState === CallingState.RINGING
    )

    onIncomingCall(incomingCalls[0] || null)
  }, [calls, onIncomingCall])

  return null
}

export function VideoCallProvider({
  children,
}: {
  children: ReactNode
}) {
  const { getToken, userId, isLoaded, isSignedIn } = useAuth()

  const [videoClient, setVideoClient] =
    useState<StreamVideoClient | null>(null)

  const [activeCall, setActiveCall] = useState<Call | null>(null)
  const [incomingCall, setIncomingCall] = useState<Call | null>(null)
  const [loadingVideo, setLoadingVideo] = useState(false)
  const [videoError, setVideoError] = useState('')

  // ==========================================
  // CREATE ONE SHARED STREAM VIDEO CLIENT
  // ==========================================

  useEffect(() => {
    let cancelled = false
    let client: StreamVideoClient | null = null

    const connectVideo = async () => {
      if (!isLoaded) return

      if (!isSignedIn || !userId) {
        setVideoClient(null)
        setIncomingCall(null)
        setActiveCall(null)
        return
      }

      try {
        const token = await getToken()

        if (!token) {
          throw new Error('Please sign in to use video calls.')
        }

        const response = await fetch(`${API}/video/token`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        const data = await response.json()

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || 'Could not connect to video service.'
          )
        }

        client = new StreamVideoClient({
          apiKey: data.apiKey,
          user: {
            id: data.userId,
          },
          token: data.token,
        })

        if (cancelled) {
          await client.disconnectUser()
          return
        }

        setVideoError('')
        setVideoClient(client)
      } catch (error) {
        if (!cancelled) {
          setVideoError(
            error instanceof Error
              ? error.message
              : 'Unable to initialize video calls.'
          )
        }
      }
    }

    connectVideo()

    return () => {
      cancelled = true

      if (client) {
        client.disconnectUser().catch((error) => {
          console.error('Video client cleanup error:', error)
        })
      }
    }
  }, [getToken, userId, isLoaded, isSignedIn])

  // ==========================================
  // JOIN AN EXISTING OR NEW MEETING ROOM
  // ==========================================

  const joinRoom = async (roomId: string) => {
    if (!videoClient) {
      throw new Error(
        'Video service is still connecting. Please try again.'
      )
    }

    const cleanRoomId = roomId.trim()

    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(cleanRoomId)) {
      throw new Error('Please enter a valid meeting room ID.')
    }

    if (activeCall) {
      throw new Error('Please leave your current call first.')
    }

    setLoadingVideo(true)
    setVideoError('')

    try {
      const call = videoClient.call('default', cleanRoomId)

      await call.join({ create: true })

      setActiveCall(call)
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to join the meeting.'

      setVideoError(message)
      throw error
    } finally {
      setLoadingVideo(false)
    }
  }

  // ==========================================
  // START A ONE-TO-ONE AUDIO OR VIDEO CALL
  // ==========================================

  const startDirectCall = async (
    targetUserId: string,
    mode: 'audio' | 'video'
  ) => {
    if (!videoClient || !userId) {
      throw new Error(
        'Video service is not ready. Please try again.'
      )
    }

    if (!targetUserId || targetUserId === userId) {
      throw new Error('Please select a valid teammate.')
    }

    if (activeCall) {
      throw new Error('Please leave your current call first.')
    }

    setLoadingVideo(true)
    setVideoError('')

    try {
      const callType =
        mode === 'audio' ? 'audio_call' : 'default'

      const callId = `direct-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 9)}`

      const call = videoClient.call(callType, callId)

      await call.getOrCreate({
        ring: true,
        video: mode === 'video',
        data: {
          members: [
            { user_id: userId },
            { user_id: targetUserId },
          ],
        },
      })

      setActiveCall(call)
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to start the call.'

      setVideoError(message)
      throw error
    } finally {
      setLoadingVideo(false)
    }
  }

  // ==========================================
  // ACCEPT AN INCOMING CALL
  // ==========================================

  const acceptIncomingCall = async () => {
    if (!incomingCall) {
      throw new Error('There is no incoming call to accept.')
    }

    if (activeCall) {
      throw new Error(
        'Please leave your current call before accepting another call.'
      )
    }

    setLoadingVideo(true)
    setVideoError('')

    try {
      await incomingCall.join()

      setActiveCall(incomingCall)
      setIncomingCall(null)
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to accept the incoming call.'

      setVideoError(message)
      throw error
    } finally {
      setLoadingVideo(false)
    }
  }

  // ==========================================
  // DECLINE AN INCOMING CALL
  // ==========================================

  const declineIncomingCall = async () => {
    if (!incomingCall) return

    const callToDecline = incomingCall
    setIncomingCall(null)

    try {
      await callToDecline.leave({
        reject: true,
        reason: 'decline',
      })
    } catch (error) {
      console.error('Unable to decline incoming call:', error)
      setVideoError(
        error instanceof Error
          ? error.message
          : 'Unable to decline the call.'
      )
    }
  }

  // ==========================================
  // LEAVE ACTIVE CALL
  // ==========================================

  const leaveCall = async () => {
    if (!activeCall) return

    const callToLeave = activeCall

    try {
      await callToLeave.leave()
    } catch (error) {
      console.error('Error leaving call:', error)
    } finally {
      setActiveCall(null)
    }
  }

  // ==========================================
  // CLEAR VIDEO ERROR
  // ==========================================

  const clearVideoError = () => {
    setVideoError('')
  }

  // ==========================================
  // CONTEXT VALUE
  // ==========================================

  const contextValue: VideoCallContextType = {
    videoClient,
    activeCall,
    incomingCall,
    loadingVideo,
    videoError,
    joinRoom,
    startDirectCall,
    acceptIncomingCall,
    declineIncomingCall,
    leaveCall,
    clearVideoError,
  }

  return (
    <VideoCallContext.Provider value={contextValue}>
      {videoClient ? (
        <StreamVideo client={videoClient}>
          <IncomingCallWatcher
            onIncomingCall={setIncomingCall}
          />
          {children}
        </StreamVideo>
      ) : (
        children
      )}

      <IncomingCallNotification />
    </VideoCallContext.Provider>
  )
}

// ==========================================
// INCOMING CALL NOTIFICATION
// ==========================================

function IncomingCallNotification() {
  const {
    incomingCall,
    acceptIncomingCall,
    declineIncomingCall,
    loadingVideo,
  } = useVideoCall()

  if (!incomingCall) return null

  const isAudioCall = incomingCall.type === 'audio_call'

  return (
    <div className="fixed bottom-5 right-5 z-[9999] w-[calc(100%-2.5rem)] max-w-sm rounded-2xl border border-violet-500/40 bg-[#171225] p-5 shadow-2xl shadow-black/50">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-600/20 text-violet-300">
          {isAudioCall ? (
            <Phone size={23} />
          ) : (
            <Video size={23} />
          )}
        </div>

        <div className="min-w-0">
          <h3 className="font-semibold text-white">
            Incoming {isAudioCall ? 'Voice' : 'Video'} Call
          </h3>
          <p className="text-sm text-gray-400">
            Someone from your team is calling you.
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={declineIncomingCall}
          disabled={loadingVideo}
          className="flex items-center justify-center gap-2 rounded-xl bg-red-600/90 px-4 py-3 text-sm font-medium text-white transition hover:bg-red-500 disabled:opacity-50"
        >
          <PhoneOff size={17} />
          Decline
        </button>

        <button
          type="button"
          onClick={acceptIncomingCall}
          disabled={loadingVideo}
          className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:opacity-50"
        >
          <Phone size={17} />
          {loadingVideo ? 'Connecting...' : 'Accept'}
        </button>
      </div>
    </div>
  )
}

// ==========================================
// CUSTOM HOOK
// ==========================================

export function useVideoCall() {
  const context = useContext(VideoCallContext)

  if (!context) {
    throw new Error(
      'useVideoCall must be used inside VideoCallProvider.'
    )
  }

  return context
}
