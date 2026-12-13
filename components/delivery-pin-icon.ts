import { DivIcon } from "leaflet";

/** Keep neighboring stops distinct while giving even small pins a
 * 24px circular touch target. Leaflet reuses the outer div on updates. */
export class DeliveryPinIcon extends DivIcon {
  constructor(
    size: number,
    html: string,
    private readonly description: string,
    private readonly picked: boolean,
  ) {
    const target = Math.max(24, size);
    super({
      className: "delivery-pin",
      html,
      iconSize: [target, target],
      iconAnchor: [target / 2, target / 2],
    });
  }

  createIcon(oldIcon?: HTMLElement) {
    const element = super.createIcon(oldIcon);
    element.setAttribute("aria-label", this.description);
    element.setAttribute("aria-pressed", String(this.picked));
    // Leaflet's default Enter handler only opens popups. The same keys
    // should also work when a tap selects a pin or changes its group.
    element.onkeydown = (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (!event.repeat) element.click();
      }
    };
    return element;
  }
}
