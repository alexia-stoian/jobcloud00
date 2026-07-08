import { Component, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  fallback: ReactNode
}

interface State {
  hasError: boolean
}

/**
 * Minimal reusable error boundary (D-06/D-07). React 19 has no hook-based boundary, so a class
 * is required. Renders {@link Props.fallback} instead of the crashing subtree when a descendant
 * throws during render or a lifecycle method, otherwise renders {@link Props.children} unchanged.
 *
 * Isolation nuance: boundaries catch **render/lifecycle** throws only — NOT async errors, event
 * handlers, or network failures. Panels keep handling their own `isError` (async) branches; this
 * boundary is defense-in-depth for render-time throws so one panel can never blank the results
 * view. Wrap each panel individually (never one app-wide boundary) to keep failures local.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  render(): ReactNode {
    return this.state.hasError ? this.props.fallback : this.props.children
  }
}
