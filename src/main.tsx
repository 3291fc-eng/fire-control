import { Component, StrictMode, type ErrorInfo, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

class StationBoundary extends Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null as string | null }

  static getDerivedStateFromError(error: Error): { message: string } {
    return { message: error.message || 'Station failed to start.' }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(error, info.componentStack)
  }

  render(): ReactNode {
    if (this.state.message) {
      return (
        <div className="menu">
          <div className="menu-body">
            <div className="menu-card">
              <h1 className="hero-title">Fire Control</h1>
              <p>The station did not start. Reload to try again.</p>
              <p>{this.state.message}</p>
              <button type="button" className="btn primary" onClick={() => window.location.reload()}>Reload</button>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

const root = document.getElementById('root')
if (!root) {
  document.body.textContent = 'Fire Control could not find its display root.'
} else {
  createRoot(root).render(
    <StrictMode>
      <StationBoundary>
        <App />
      </StationBoundary>
    </StrictMode>,
  )
}
