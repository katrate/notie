import { useState, useEffect, useRef } from 'react'
import { useProfileStore } from '../../stores/profileStore'

/**
 * First-run setup screen — the only "sign in" Notie ever asks for.
 *
 * The name field and the welcome/feature panel live on ONE page, and both are
 * saved in a single step. Once completed (userName + onboardingCompleted in
 * local profile settings) this screen never appears again.
 */
export function OnboardingScreen({ onComplete }: { onComplete: () => void }) {
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const savedName = useProfileStore(s => s.userName)

  useEffect(() => {
    void useProfileStore.getState().load()
  }, [])

  // A name already saved (e.g. imported from another device) → don't re-ask
  useEffect(() => {
    if (savedName) setName('')
  }, [savedName])

  const needsName = !savedName.trim()

  const handleGetStarted = async () => {
    const trimmed = name.trim()
    if (needsName && !trimmed) {
      setError('Please enter your name')
      inputRef.current?.focus()
      return
    }
    setSaving(true)
    setError('')
    try {
      if (trimmed) {
        await useProfileStore.getState().setName(trimmed)
      }
      await window.electronAPI?.mergeProfileSettings({
        theme: 'dark',
        accentColor: '#98cbff',
        backgroundColor: 'default',
        onboardingCompleted: true,
      })
    } catch (err) {
      console.error('Onboarding save error:', err)
    }
    setSaving(false)
    onComplete()
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden">
      {/* Background */}
      <div className="aurora" />
      <div className="absolute inset-0 overflow-hidden pointer-events-none" id="onboarding-particles" />

      {/* Backdrop */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/20 to-background/60 pointer-events-none" />

      {/* Main content */}
      <div className="relative z-10 w-full max-w-2xl px-4 animate-fade-in">
        <div
          className="glass-panel rounded-[32px] p-8 md:p-10 flex flex-col items-center"
          style={{ animation: 'onboardingPop 0.5s cubic-bezier(0.34,1.56,0.64,1)' }}
        >
          {/* Logo + Title */}
          <div className="mb-6 text-center">
            <div className="w-16 h-16 rounded-2xl overflow-hidden mx-auto mb-4 border border-outline/15 shadow-lg">
              <img src="logo.jpg" alt="Notie Logo" className="w-full h-full object-cover" />
            </div>
            <h1 className="text-3xl font-bold text-on-surface tracking-tight">Welcome to Notie</h1>
            <p className="text-sm text-on-surface-variant mt-2 max-w-md mx-auto">
              Your all-in-one workspace for notes, boards, charts, galleries, and more.
              No account, no login — everything stays on this device.
            </p>
          </div>

          {/* Name field — asked once, on this setup page */}
          {needsName && (
            <form
              className="w-full max-w-xs mb-4"
              onSubmit={(e) => {
                e.preventDefault()
                handleGetStarted()
              }}
            >
              <label
                htmlFor="notie-name"
                className="block text-[11px] font-semibold text-on-surface-variant/80 uppercase tracking-wider mb-2 text-left"
              >
                Your name
              </label>
              <input
                id="notie-name"
                ref={inputRef}
                type="text"
                value={name}
                maxLength={50}
                placeholder="e.g. Alex"
                onChange={(e) => {
                  setName(e.target.value)
                  if (error) setError('')
                }}
                disabled={saving}
                className="w-full px-4 py-3 rounded-xl bg-on-surface/5 border border-outline/20 text-on-surface text-sm placeholder:text-on-surface-variant/40 focus:outline-none focus:border-primary/60 focus:bg-on-surface/10 transition-colors"
              />
              {error && <p className="text-xs text-error mt-2 text-left">{error}</p>}
            </form>
          )}

          {/* Feature highlights */}
          <div className="grid grid-cols-2 gap-3 w-full max-w-sm mb-8">
            {[
              { icon: 'edit_note', label: 'Rich Text' },
              { icon: 'grid_on', label: 'Tables' },
              { icon: 'dashboard', label: 'Boards' },
              { icon: 'bar_chart', label: 'Charts' },
              { icon: 'photo_library', label: 'Galleries' },
              { icon: 'checklist', label: 'Checklists' },
            ].map(f => (
              <div key={f.label} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-on-surface/5">
                <span className="material-symbols-outlined text-[16px] text-primary">{f.icon}</span>
                <span className="text-xs text-on-surface-variant">{f.label}</span>
              </div>
            ))}
          </div>

          {/* Get Started button */}
          <button
            onClick={handleGetStarted}
            disabled={saving}
            className="flex items-center gap-2 px-8 py-3 rounded-xl bg-primary text-on-primary text-sm font-bold hover:bg-primary/90 transition-all btn-glow-primary disabled:opacity-50"
          >
            {saving ? (
              <>
                <div className="w-4 h-4 border-2 border-on-primary border-t-transparent rounded-full animate-spin" />
                Getting ready...
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                Get Started
              </>
            )}
          </button>

          <p className="text-xs text-on-surface-variant/50 mt-4">
            You can customize themes and your name in Settings anytime.
          </p>
        </div>

        {/* Footer branding */}
        <div className="mt-6 flex justify-center items-center gap-4 opacity-30">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
            <span className="text-[10px] text-on-surface-variant uppercase tracking-wider">Offline</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[12px]">cloud_off</span>
            <span className="text-[10px] text-on-surface-variant uppercase tracking-wider">Your data, your device</span>
          </div>
        </div>
      </div>

      {/* Logo watermark */}
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] opacity-[0.02] pointer-events-none select-none">
        <span className="material-symbols-outlined text-[600px]" style={{ fontVariationSettings: "'FILL' 0, 'wght' 100" }}>hub</span>
      </div>

      {/* Animations */}
      <style>{`
        @keyframes onboardingPop {
          from { opacity: 0; transform: scale(0.85) translateY(10px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-fade-in {
          animation: fadeIn 0.4s ease-out;
        }
      `}</style>
    </div>
  )
}
