import { useLayoutEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

/** `title` appears above the body, like the title bar of a window. */
export function Panel({ children, title, className = '' }: { children: ReactNode; title?: ReactNode; className?: string }) {
  return (
    <div className={`panel ${title ? 'panel--titled' : ''} ${className}`}>
      {title && <div className="panel__title">{title}</div>}
      <div className="panel__body">{children}</div>
    </div>
  )
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  primary?: boolean
  large?: boolean
}
export function Button({ primary = false, large = false, type = 'button', ...rest }: ButtonProps) {
  return <button {...rest} type={type} className={`button ${primary ? 'button--primary' : ''} ${large ? 'button--large' : ''}`} />
}

export function NavButton({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" className="nav-button" onClick={onClick}>
      <span className="nav-button__icon">{icon}</span>
      <span className="nav-button__label">{label}</span>
    </button>
  )
}

/** `value` goes from 0 to 1. */
export function ProgressBar({ value, label, text }: { value: number; label: string; text: string }) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100)
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={text}>
      <div className="progress__fill" style={{ width: `${percent}%` }} />
    </div>
  )
}

/** `actions` stand next to the button that closes the dialog. */
export function Dialog({ title, closeLabel, onClose, actions, children }: { title: string; closeLabel: string; onClose: () => void; actions?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog ref={ref} className="dialog" aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); onClose() }}
      // Some browsers close the dialog without asking first.
      onClose={() => { if (ref.current && !ref.current.open) onClose() }}>
      <Panel>
        <h2 id="dialog-title" className="dialog__title">{title}</h2>
        {children}
        <div className="dialog__actions"><Button onClick={onClose}>{closeLabel}</Button>{actions}</div>
      </Panel>
    </dialog>
  )
}

interface PickProps { type: 'radio' | 'checkbox'; name: string; value?: string; checked: boolean; onChange: () => void; disabled?: boolean; children: ReactNode }
export function Pick({ children, ...input }: PickProps) {
  return <label className="pick"><input {...input} /><span>{children}</span></label>
}
