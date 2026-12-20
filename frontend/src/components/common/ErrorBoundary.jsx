import React from 'react'

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[300px] flex flex-col items-center justify-center p-8 text-center fs-card m-6">
          <h2 className="text-lg font-semibold text-[#F8FAFC] mb-2">
            Something went wrong displaying this view
          </h2>
          <p className="text-sm text-[#94A3B8] max-w-md mb-4">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="px-4 py-2 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-sm font-medium text-white transition"
          >
            Retry View
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
