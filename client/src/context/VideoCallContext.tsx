import {
  createContext,
  useContext,
  useEffect,
  useState,
  lazy,
  Suspense,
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

type VideoCallContextType = {
  videoClient: StreamVideoClient | null
  activeCall: Call | null
  incomingCall: Call | null
  loadingVideo: boolean
  videoError: string
  joinRoom: (roomId: string) => Promise<void>
  joinScheduledMeeting: (
    meetingId: number,
    roomId: string,
    isOrganizer: boolean
  ) => Promise<void>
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

// Global active call screen.
// It is rendered by the provider, not by the Messages page.
function ActiveCallScreen() {
  const { activeCall, leaveCall } = useVideoCall()

  if (!activeCall) return null

  const isAudioCall = activeCall.type === 'audio_call'

  const endCall = async () => {
    try {
      await leaveCall()
    } catch (error) {
      console.error('Error ending call:', error)
    }
  }

  return (
    <div className="fixed inset-0 z-[100] bg-[#090611]/95 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-5xl h-[85vh] max-h-[850px] rounded-2xl overflow-hidden border border-violet-500/30 bg-[#100c1d] flex flex-col shadow-2xl shadow-violet-950/40">
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
          <div>
            <h3 className="font-semibold text-white">
              {isAudioCall ? 'Voice Call' : 'Video Call'}
            </h3>
            <p className="text-xs text-gray-400">
              {isAudioCall ? 'Audio connection' : 'Video connection'}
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
  )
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

    void connectVideo()

    return () => {
      cancelled = true

      if (client) {
        void client.disconnectUser().catch((error) => {
          console.error('Video client cleanup error:', error)
        })
      }
    }
  }, [getToken, userId, isLoaded, isSignedIn])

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

  const joinScheduledMeeting = async (
    meetingId: number,
    roomId: string,
    isOrganizer: boolean
  ) => {
    if (!videoClient) {
      throw new Error(
        'Video service is still connecting. Please try again.'
      )
    }

    if (!Number.isInteger(meetingId) || meetingId <= 0) {
      throw new Error('Invalid meeting.')
    }

    const cleanRoomId = roomId.trim()

    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(cleanRoomId)) {
      throw new Error('Invalid meeting room ID.')
    }

    if (activeCall) {
      throw new Error('Please leave your current call first.')
    }

    setLoadingVideo(true)
    setVideoError('')

    try {
      const token = await getToken()

      if (!token) {
        throw new Error('Please sign in again.')
      }

      const endpoint = isOrganizer
        ? `${API}/meetings/${meetingId}/start`
        : `${API}/meetings/${meetingId}/join`

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || 'You cannot join this meeting yet.'
        )
      }

      if (data.room_id !== cleanRoomId) {
        throw new Error('Meeting room verification failed.')
      }

      const call = videoClient.call(
        'collabai_meeting',
        cleanRoomId
      )

      await call.join({ create: false })

      setActiveCall(call)
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to join the scheduled meeting.'

      setVideoError(message)
      throw error
    } finally {
      setLoadingVideo(false)
    }
  }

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

  const clearVideoError = () => {
    setVideoError('')
  }

  const contextValue: VideoCallContextType = {
    videoClient,
    activeCall,
    incomingCall,
    loadingVideo,
    videoError,
    joinRoom,
    joinScheduledMeeting,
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
          <ActiveCallScreen />
        </StreamVideo>
      ) : (
        children
      )}

      <IncomingCallNotification />
    </VideoCallContext.Provider>
  )
}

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
          onClick={() => void declineIncomingCall()}
          disabled={loadingVideo}
          className="flex items-center justify-center gap-2 rounded-xl bg-red-600/90 px-4 py-3 text-sm font-medium text-white transition hover:bg-red-500 disabled:opacity-50"
        >
          <PhoneOff size={17} />
          Decline
        </button>

        <button
          type="button"
          onClick={() => void acceptIncomingCall()}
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

export function useVideoCall() {
  const context = useContext(VideoCallContext)

  if (!context) {
    throw new Error(
      'useVideoCall must be used inside VideoCallProvider.'
    )
  }

  return context
}
