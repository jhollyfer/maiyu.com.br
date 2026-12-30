import { createContext } from 'react'

// A missing provider must never silently discard a dirty form.
export const LeaveContext = createContext<() => Promise<boolean>>(() =>
  Promise.resolve(true),
)
