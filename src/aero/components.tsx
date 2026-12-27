import { useLayoutEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

/** `title` appears on the glass frame itself, like the title bar of a window. */
export function GlassPanel({ children, title, className = '' }: { children: ReactNode; title?: ReactNode; className?: string }) {
  return (
    <div className={`glass ${title ? 'glass--titled' : ''} ${className}`}>
      {title && <div className="glass__title">{title}</div>}
      <div className="paper">{children}</div>
    </div>
  )
}

interface GlossButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: 'leaf' | 'pearl'
  large?: boolean
}
export function GlossButton({ tone = 'pearl', large = false, type = 'button', ...rest }: GlossButtonProps) {
  return <button {...rest} type={type} className={`gloss gloss--${tone} ${large ? 'gloss--large' : ''}`} />
}

export function OrbButton({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" className="orb" onClick={onClick}>
      <span className="orb__ball">{icon}</span>
      <span className="orb__label">{label}</span>
    </button>
  )
}

/** `value` goes from 0 to 1. */
export function ProgressTube({ value, label, text }: { value: number; label: string; text: string }) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100)
  return (
    <div className="tube" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={text}>
      <div className="tube__fill" style={{ width: `${percent}%` }} />
    </div>
  )
}

export function Dialog({ title, closeLabel, onClose, children }: { title: string; closeLabel: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog ref={ref} className="dialog" aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); onClose() }}>
      <GlassPanel>
        <h2 id="dialog-title" className="dialog__title">{title}</h2>
        {children}
        <div className="dialog__actions"><GlossButton onClick={onClose}>{closeLabel}</GlossButton></div>
      </GlassPanel>
    </dialog>
  )
}

interface PickProps { type: 'radio' | 'checkbox'; name: string; checked: boolean; onChange: () => void; disabled?: boolean; children: ReactNode }
export function Pick({ children, ...input }: PickProps) {
  return <label className="pick"><input {...input} /><span>{children}</span></label>
}
