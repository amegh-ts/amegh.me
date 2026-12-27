import {Component, type ReactNode} from 'react';
import './loads.css';

type Props = {close(): void; id?: string; children: ReactNode};

/** Holds a window whose code did not come, so the rest of the page stays. It offers a reload and no second try:
    Vite skips a stylesheet whose failed <link> is still in the page, so a retry could come up unstyled */
export class Loads extends Component<Props, {failed: boolean}> {
  state = {failed: false};

  static getDerivedStateFromError() {
    return {failed: true};
  }

  /* a frame later: the window's own showModal() may still be to come, and it moves the focus */
  private focus = (button: HTMLButtonElement | null) => {
    if (button) requestAnimationFrame(() => button.focus());
  };

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="unloaded">
        <div>
          <p id={this.props.id} role="alert">
            This part could not load. The connection may have dropped, or the site may have been updated.
          </p>
          <div className="acts">
            <button className="btn main" type="button" onClick={() => location.reload()}>
              Load the page again
            </button>
            <button className="btn" type="button" ref={this.focus} onClick={this.props.close}>
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }
}
