
import { useState } from 'react'
import { useUser } from '@clerk/react'
import {
  User,
  Bell,
  Palette,
  Shield,
  Save,
} from 'lucide-react'

type SettingsData = {
  notifications: boolean
}

const defaultSettings: SettingsData = {
  notifications: false,
}

function getSavedSettings(): SettingsData {
  try {
    const saved = localStorage.getItem('collabai-settings')

    if (saved) {
      const parsed = JSON.parse(saved)

      return {
        notifications:
          typeof parsed.notifications === 'boolean'
            ? parsed.notifications
            : defaultSettings.notifications,
      }
    }
  } catch {
    console.error('Could not load saved settings.')
  }

  return defaultSettings
}

function SettingsPage() {
  const { user, isLoaded } = useUser()

  const [settings, setSettings] = useState<SettingsData>(getSavedSettings)
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  const currentName = user
    ? [user.firstName, user.lastName].filter(Boolean).join(' ')
    : ''

  const email = user?.primaryEmailAddress?.emailAddress || ''

  const notificationSupported =
    typeof window !== 'undefined' && 'Notification' in window

  const notificationPermission = notificationSupported
    ? Notification.permission
    : 'unsupported'

  const updateNotificationPreference = async (enabled: boolean) => {
    setMessage('')

    if (!enabled) {
      setSettings(previous => ({
        ...previous,
        notifications: false,
      }))
      return
    }

    if (!notificationSupported) {
      setMessage('Your browser does not support notifications.')
      return
    }

    try {
      let permission = Notification.permission

      if (permission === 'default') {
        permission = await Notification.requestPermission()
      }

      if (permission !== 'granted') {
        setSettings(previous => ({
          ...previous,
          notifications: false,
        }))

        setMessage(
          permission === 'denied'
            ? 'Notifications are blocked. Allow them in your browser settings.'
            : 'Notification permission was not granted.'
        )

        return
      }

      setSettings(previous => ({
        ...previous,
        notifications: true,
      }))

      setMessage('Browser notifications enabled.')
    } catch (error) {
      console.error('Notification permission error:', error)
      setMessage('Unable to enable browser notifications.')
    }
  }

  const handleSave = async () => {
    if (!isLoaded || !user) {
      setMessage('Please sign in to update your profile.')
      return
    }

    setSaving(true)
    setMessage('')

    try {
      const trimmedName = name.trim()

      if (trimmedName) {
        const parts = trimmedName.split(/\s+/)

        await user.update({
          firstName: parts[0],
          lastName: parts.slice(1).join(' '),
        })
      }

      localStorage.setItem(
        'collabai-settings',
        JSON.stringify(settings)
      )

      setName('')
      setMessage('Settings saved successfully!')
    } catch (error) {
      console.error('Settings update failed:', error)
      setMessage('Unable to save settings. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">

      <div>
        <h2 className="text-2xl font-bold">Settings</h2>
        <p className="text-sm text-gray-400 mt-1">
          Manage your account and workspace preferences.
        </p>
      </div>

      {/* Profile Settings */}

      <section className="bg-[#171126] border border-purple-900/30 rounded-2xl p-6">

        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-purple-600/20 flex items-center justify-center">
            <User className="text-purple-300" />
          </div>

          <div>
            <h3 className="font-semibold">Profile Settings</h3>
            <p className="text-xs text-gray-400">
              Update your personal information
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

          <div>
            <label className="text-sm text-gray-300 block mb-2">
              Current Full Name
            </label>

            <input
              value={currentName}
              readOnly
              className="w-full bg-[#0f0a1b] border border-purple-900/40 rounded-xl px-4 py-3 outline-none text-gray-400"
            />
          </div>

          <div>
            <label className="text-sm text-gray-300 block mb-2">
              Email Address
            </label>

            <input
              type="email"
              value={email}
              readOnly
              className="w-full bg-[#0f0a1b] border border-purple-900/40 rounded-xl px-4 py-3 outline-none text-gray-400"
            />
          </div>

          <div className="md:col-span-2">
            <label className="text-sm text-gray-300 block mb-2">
              Update Full Name
            </label>

            <input
              value={name}
              onChange={e => {
                setName(e.target.value)
                setMessage('')
              }}
              className="w-full bg-[#0f0a1b] border border-purple-900/40 rounded-xl px-4 py-3 outline-none focus:border-purple-500"
              placeholder="Enter your new full name"
            />

            <p className="text-xs text-gray-500 mt-2">
              Your name will be updated in your Clerk account.
              Leave blank to keep your current name.
            </p>
          </div>

        </div>
      </section>

      {/* Browser Notifications */}

      <section className="bg-[#171126] border border-purple-900/30 rounded-2xl p-6">

        <div className="flex items-center gap-3 mb-6">

          <div className="w-11 h-11 rounded-xl bg-purple-600/20 flex items-center justify-center">
            <Bell className="text-purple-300" />
          </div>

          <div>
            <h3 className="font-semibold">Notifications</h3>
            <p className="text-xs text-gray-400">
              Manage browser notification preferences
            </p>
          </div>

        </div>

        <div className="flex items-center justify-between gap-4">

          <div>
            <p className="text-sm font-medium">
              Browser Notifications
            </p>

            <p className="text-xs text-gray-400 mt-1">
              Allow CollabAI to display notifications in your browser.
            </p>

            <p className="text-xs text-gray-500 mt-2">
              Permission: {notificationPermission}
            </p>
          </div>

          <input
            type="checkbox"
            checked={settings.notifications}
            disabled={!notificationSupported || notificationPermission === 'denied'}
            onChange={e =>
              updateNotificationPreference(e.target.checked)
            }
            className="w-5 h-5 accent-purple-600"
          />

        </div>

        <div className="border-t border-purple-900/30 my-5" />

        <div>
          <p className="text-sm font-medium">Email Updates</p>
          <p className="text-xs text-gray-400 mt-1">
            Email notification delivery is not implemented yet.
          </p>
          <span className="inline-block mt-2 text-xs text-yellow-400">
            Not available yet
          </span>
        </div>

      </section>

      {/* Appearance */}

      <section className="bg-[#171126] border border-purple-900/30 rounded-2xl p-6">

        <div className="flex items-center gap-3">

          <div className="w-11 h-11 rounded-xl bg-purple-600/20 flex items-center justify-center">
            <Palette className="text-purple-300" />
          </div>

          <div>
            <h3 className="font-semibold">Appearance</h3>
            <p className="text-xs text-gray-400 mt-1">
              CollabAI currently uses its dark theme.
            </p>
            <p className="text-xs text-purple-300 mt-2">
              Dark appearance is active.
            </p>
          </div>

        </div>

      </section>

      {/* Security */}

      <section className="bg-[#171126] border border-purple-900/30 rounded-2xl p-6">

        <div className="flex items-center gap-3">

          <div className="w-11 h-11 rounded-xl bg-purple-600/20 flex items-center justify-center">
            <Shield className="text-purple-300" />
          </div>

          <div>
            <h3 className="font-semibold">Security</h3>
            <p className="text-xs text-gray-400 mt-1">
              Password and account security are managed through Clerk.
              Visit your Clerk account settings to manage them.
            </p>
          </div>

        </div>

      </section>

      {/* Save */}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">

        <p className="text-sm text-green-400">
          {message}
        </p>

        <button
          onClick={handleSave}
          disabled={saving || !isLoaded}
          className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 transition font-medium"
        >
          <Save size={18} />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>

      </div>

    </div>
  )
}

export default SettingsPage
