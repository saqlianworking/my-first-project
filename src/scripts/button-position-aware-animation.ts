class ButtonRippleEffect extends HTMLElement {
  constructor() {
    super();
  }

  connectedCallback() {
    console.log("test animation script");
    this.addEventListener("mouseenter", e => this.handleMouseEnter(e));
    this.addEventListener("mouseout", e => this.handleMouseOut(e));
  }
  getRelativePosition(event: MouseEvent) {
    const rect = this.getBoundingClientRect();
    return {
      x: event.pageX - rect.left - window.pageXOffset,
      y: event.pageY - rect.top - window.pageYOffset,
    };
  }

  handleMouseEnter(event: MouseEvent) {
    const span = this.querySelector("span");
    console.log({ span });
    if (!span) return;

    const { x, y } = this.getRelativePosition(event);
    span.style.top = `${y}px`;
    span.style.left = `${x}px`;
  }

  handleMouseOut(event: MouseEvent) {
    const span = this.querySelector("span");
    if (!span) return;

    const { x, y } = this.getRelativePosition(event);
    span.style.top = `${y}px`;
    span.style.left = `${x}px`;
  }

  destroy() {
    this.removeEventListener("mouseenter", this.handleMouseEnter);
    this.removeEventListener("mouseout", this.handleMouseOut);
  }
}

customElements.define("ripple-effect", ButtonRippleEffect);
