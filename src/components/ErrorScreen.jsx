import { Component } from "react";

/** A screen that crashed, or a file gone after an update: offer a fresh load. */
export default class ErrorScreen extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" style={{ padding: "3rem 1.5rem", textAlign: "center" }}>
        <p>Something went wrong on this screen.</p>
        <button
          type="button"
          className="btn primary btn-center"
          onClick={() => window.location.reload()}
        >
          Reload
        </button>
      </div>
    );
  }
}
