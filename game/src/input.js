// NEON RUSH GP — keyboard input: arrows + WASD, space to brake, M to
// toggle music, Enter to start / restart. Exposes a plain state object the
// game loop reads each frame, plus an edge-triggered "pressed" queue.
export class Input {
  constructor() {
    this.left = false;
    this.right = false;
    this.up = false;
    this.down = false;
    this.pressed = new Set();
    this.onKeyDown = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      switch (e.key) {
        case 'ArrowLeft': case 'a': case 'A': this.left = true; break;
        case 'ArrowRight': case 'd': case 'D': this.right = true; break;
        case 'ArrowUp': case 'w': case 'W': this.up = true; break;
        case 'ArrowDown': case 's': case 'S': this.down = true; break;
        case ' ': this.down = true; break;
        case 'Enter': this.pressed.add('enter'); break;
        case 'm': case 'M': this.pressed.add('music'); break;
        default: break;
      }
    };
    this.onKeyUp = (e) => {
      switch (e.key) {
        case 'ArrowLeft': case 'a': case 'A': this.left = false; break;
        case 'ArrowRight': case 'd': case 'D': this.right = false; break;
        case 'ArrowUp': case 'w': case 'W': this.up = false; break;
        case 'ArrowDown': case 's': case 'S': this.down = false; break;
        case ' ': this.down = false; break;
        default: break;
      }
    };
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  get steer() {
    return (this.left ? -1 : 0) + (this.right ? 1 : 0);
  }

  consume(name) {
    if (this.pressed.has(name)) {
      this.pressed.delete(name);
      return true;
    }
    return false;
  }

  clearPressed() {
    this.pressed.clear();
  }
}
