import type { Metadata } from "next";
import { display } from "@/app/fonts";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import createGroup from "@/public/guide/create-group.png";
import editPins from "@/public/guide/edit-pins.png";
import importDeliveries from "@/public/guide/import-deliveries.png";
import neighborhood from "@/public/guide/neighborhood-delivery.webp";
import plannerOverview from "@/public/guide/planner-overview.png";
import printRoutes from "@/public/guide/print-routes.png";
import reviewGroup from "@/public/guide/review-group.png";
import selectDeliveries from "@/public/guide/select-deliveries.png";
import shareRoute from "@/public/guide/share-route.png";
import { Icon, PantryBag } from "@/components/pantry-icons";
import { GuideNav, PrintGuide } from "./guide-nav";
import { SelectionExample } from "./selection-example";
import "./guide.css";

export const metadata: Metadata = {
  title: "Delivery planner guide — Astoria Food Pantry",
  description:
    "Learn how to add deliveries, pick pins on the map and share routes with Astoria Food Pantry volunteers.",
};

const steps = [
  {
    id: "import-deliveries",
    title: "Add your deliveries",
    icon: "upload",
    tone: "teal",
  },
  {
    id: "understand-the-map",
    title: "Pick pins on the map",
    icon: "map",
    tone: "blue",
  },
  {
    id: "creating-groups",
    title: "Create delivery groups",
    icon: "group",
    tone: "purple",
  },
  {
    id: "adjust-groups",
    title: "Adjust assignments",
    icon: "edit",
    tone: "orange",
  },
  {
    id: "review-routes",
    title: "Review each route",
    icon: "review",
    tone: "pink",
  },
  {
    id: "share-routes",
    title: "Share or print routes",
    icon: "send",
    tone: "green",
  },
] as const;

const sections = [
  { id: "walkthrough", title: "Guided tour", tone: "teal" },
  ...steps,
  { id: "privacy", title: "Recipient privacy", tone: "neutral" },
  { id: "faq", title: "Common questions", tone: "neutral" },
];

function Step({ number, children }: { number: number; children: ReactNode }) {
  const { id, title, icon, tone } = steps[number - 1];
  return (
    <section id={id} data-tone={tone}>
      <div className="guide-heading">
        <span>
          <Icon name={icon} size={27} />
        </span>
        <div>
          <p className="guide-label">
            Step {number} of {steps.length}
          </p>
          <h2>{title}</h2>
        </div>
      </div>
      {children}
    </section>
  );
}

// Re-capture these examples with e2e/screenshots/guide.screenshots.ts.
// Use only the fictional review plan, never the organizer's saved data.
function Screenshot({
  image,
  alt,
  children,
}: {
  image: StaticImageData;
  alt: string;
  children: ReactNode;
}) {
  return (
    <figure>
      <a href={image.src} title="Open full size">
        <Image
          src={image}
          alt={alt}
          loading="eager"
          sizes="(min-width: 760px) 360px, 90vw"
          style={{ maxWidth: image.width / 2 }}
        />
        <span>
          <Icon name="zoom" size={17} />
        </span>
      </a>
      <figcaption>{children}</figcaption>
    </figure>
  );
}

function Tip({ children }: { children: ReactNode }) {
  return (
    <aside className="guide-tip">
      <Icon name="bulb" size={21} />
      <p>{children}</p>
    </aside>
  );
}

function TourIntro() {
  return (
    <div id="walkthrough" className="guide-tour guide-screen guide-split">
      <div>
        <h2>New to the planner?</h2>
        <p>
          Follow the highlights to see how to pick stops, group them into routes
          and share them with volunteers. Your deliveries and groups stay as
          they are.
        </p>
        <p>
          Choose <strong>Skip</strong> or press <strong>Esc</strong> to leave at
          any time.
        </p>
        <Link href="/#tour" className="guide-link">
          <Icon name="compass" size={19} /> Take a tour
        </Link>
      </div>
      <Screenshot
        image={plannerOverview}
        alt="The planner’s Help menu above the map offers Take a tour, Read the user guide and Copy guide link."
      >
        Open Help to replay the tour or share this guide.
      </Screenshot>
    </div>
  );
}

function AddDeliveries() {
  return (
    <Step number={1}>
      <p>
        Already added your stops?{" "}
        <a href="#understand-the-map">Skip to step 2</a>.
      </p>
      <div className="guide-split">
        <div>
          <h3>Start with a spreadsheet</h3>
          <ol>
            <li>
              Open <strong>More tools</strong> at the bottom of Delivery groups.
              Under <strong>Import deliveries</strong>, choose{" "}
              <strong>Download template</strong>.
            </li>
            <li>
              Replace the example with your own list. Use one row per delivery,
              each with a <strong>Name</strong> and <strong>Address</strong>.
              Save it as a CSV (comma-separated values) file.
            </li>
            <li>
              Choose <strong>Import</strong> or <strong>Add from CSV</strong> to
              keep existing stops and add the new ones. Check the import message
              and <a href="#faq">fix any missing rows</a>.
            </li>
          </ol>
          <h3>Adding just one stop?</h3>
          <p>
            Choose <strong>Add delivery</strong> to type an address, or{" "}
            <strong>Add on map</strong> to place a pin. Check the location, bag
            count and delivery instructions.
          </p>
        </div>
        <Screenshot
          image={importDeliveries}
          alt="More tools is open to Import deliveries, with Download template, Add from CSV and Replace with CSV buttons."
        >
          Find the CSV template under More tools.
        </Screenshot>
      </div>
      <Tip>
        <strong>Starting with sample deliveries?</strong> Use{" "}
        <strong>Replace with CSV</strong> to start fresh with your list. Confirm
        only if you’re ready to clear all current deliveries and groups.
      </Tip>
    </Step>
  );
}

function PickPins() {
  return (
    <Step number={2}>
      <p>
        The house marks the pantry, where every route starts. With{" "}
        <strong>Pan</strong> on, tap any pin to see the delivery. Look for a few
        stops close enough for one volunteer to cover. Zoom in if pins overlap.
      </p>
      <h3>Choose a selection tool</h3>
      <p className="guide-screen">
        Switch between the examples below to see how each tool works.
      </p>
      <SelectionExample />
      <div className="guide-split">
        <div>
          <h3>Read the pins</h3>
          <ul className="guide-key">
            <li>
              <span aria-hidden="true" className="pin-empty" />
              <p>
                A <strong>hollow pin</strong> still needs a group.
              </p>
            </li>
            <li>
              <span aria-hidden="true" className="pin-picked" />
              <p>
                A <strong>yellow ring</strong> means you’ve picked this pin.
                Picking it leaves its group unchanged.
              </p>
            </li>
            <li>
              <span aria-hidden="true" className="pin-stop">
                2
              </span>
              <p>
                A <strong>solid pin</strong> shows the group’s color. A 2 here
                means the second stop on the route.
              </p>
            </li>
            <li>
              <span aria-hidden="true" className="pin-shared">
                2
              </span>
              <p>
                A <strong>number on white</strong> counts deliveries at one
                spot. Picking this pin selects them together. You can{" "}
                <a href="#adjust-groups">move one separately</a>.
              </p>
            </li>
          </ul>
        </div>
        <Screenshot
          image={selectDeliveries}
          alt="Four yellow rings around picked pins near the pantry. The bar below the map shows four deliveries and four bags."
        >
          Check the totals below the map. Here, four deliveries add up to four
          bags.
        </Screenshot>
      </div>
      <Tip>
        <strong>Picked an extra pin?</strong> If you drew a shape, choose{" "}
        <strong>Done selecting</strong>. Use <strong>Select</strong> and tap the
        pin to remove it from your selection. <strong>Clear</strong> resets the
        whole selection. Use <strong>Pan</strong> to move the map again.
      </Tip>
    </Step>
  );
}

function CreateGroups() {
  return (
    <Step number={3}>
      <div className="guide-split">
        <div>
          <p>
            Each group is one volunteer’s set of stops. You can put them in
            order later.
          </p>
          <ol>
            <li>
              With your pins picked, choose <strong>New group</strong> below the
              map or <strong>Create group</strong> under Delivery groups.
            </li>
            <li>
              Name the group, pick a color and choose <strong>Walking</strong>,{" "}
              <strong>Bicycle</strong> or <strong>Car</strong>.
            </li>
            <li>
              For a walker borrowing a cart, check{" "}
              <strong>Taking a cart</strong> to include the trip back to the
              pantry.
            </li>
            <li>
              Choose <strong>Create group</strong>. The pins now show the
              group’s color and stop numbers.
            </li>
          </ol>
        </div>
        <Screenshot
          image={createGroup}
          alt="Create group window with four deliveries, the name Walker 1, Walking selected, a cart checkbox and color choices."
        >
          These four stops will become Walker 1’s route.
        </Screenshot>
      </div>
      <h3>Want the planner to suggest groups?</h3>
      <p>
        Open <strong>More tools</strong> and choose{" "}
        <strong>Suggest groups</strong>. The planner leaves existing groups
        alone. For unassigned stops, it suggests walking inside the walking ring
        and cycling out to the bicycle ring. Assign farther stops by hand.
      </p>
      <Tip>
        Use <strong>Distance rings</strong> below the map to see straight-line
        distances from the pantry. Check crossings, hills and bag counts with
        the volunteer.
      </Tip>
    </Step>
  );
}

function AdjustGroups() {
  return (
    <Step number={4}>
      <div className="guide-split">
        <div>
          <h3>Add or remove a stop</h3>
          <p>
            Choose <strong>Edit pins</strong>. Tap a pin to add it, even from
            another unlocked group. Tap a pin in this group to remove it. Choose{" "}
            <strong>Done</strong>.
          </p>
          <h3>Move several deliveries together</h3>
          <p>
            Pick the pins, choose a group below the map and select{" "}
            <strong>Move</strong>. You can also drag stops between groups in the
            list.
          </p>
        </div>
        <Screenshot
          image={editPins}
          alt="The Editing Walker 1 banner shows five stops, five bags, Undo and Done. Five numbered blue pins mark the route."
        >
          Walker 1 now has a fifth stop. Undo reverses the last tap.
        </Screenshot>
      </div>
      <h3>Split deliveries at the same address</h3>
      <p>
        Choose <strong>Pan</strong> and tap the shared pin. Use the{" "}
        <strong>Move to</strong> menu next to one neighbor’s name. The other
        deliveries stay in their groups.
      </p>
      <Tip>
        Choose <strong>Lock</strong> to protect stops or <strong>Locked</strong>{" "}
        to edit again. Use <strong>Undo</strong> or <strong>Redo</strong> at the
        top.
      </Tip>
    </Step>
  );
}

function ReviewRoutes() {
  return (
    <Step number={5}>
      <div className="guide-split">
        <div>
          <p>Open each group and check three things before anyone heads out.</p>
          <ul className="guide-checks">
            <li>
              <Icon name="check" />
              <p>
                <strong>Is everyone covered?</strong> Check{" "}
                <strong>Not in a group</strong> for missed deliveries.
              </p>
            </li>
            <li>
              <Icon name="check" />
              <p>
                <strong>Can they carry it all?</strong> Check the travel mode
                and bag count. One stop can mean several bags.
              </p>
            </li>
            <li>
              <Icon name="check" />
              <p>
                <strong>Does the order make sense?</strong> Drag stops or use
                the arrows. <strong>Suggest stop order</strong> changes the
                sequence without moving anyone to another group.
              </p>
            </li>
          </ul>
          <h3>If street directions don’t load</h3>
          <p>
            Choose <strong>Try again</strong>. If the warning stays, the
            distance is a straight-line estimate. These lines appear dashed on
            route sheets and can cross buildings or water. Check a street map
            for a safe, accessible route.
          </p>
        </div>
        <Screenshot
          image={reviewGroup}
          alt="Walker 1’s stop list with arrows to change the order and a street directions warning next to Try again."
        >
          Use the arrows beside a stop to move it earlier or later.
        </Screenshot>
      </div>
    </Step>
  );
}

function ShareRoutes() {
  return (
    <Step number={6}>
      <p>
        Give each volunteer their own route to follow on a phone or on paper.
      </p>
      <div className="guide-options">
        <div>
          <h3>Send a copy</h3>
          <p>
            Choose <strong>Share</strong>, pick the route and check the preview.
            Include <strong>Phone numbers</strong> or{" "}
            <strong>Organizer notes</strong> only if needed.
          </p>
          <p>
            Use <strong>Copy as text</strong> or{" "}
            <strong>Save route file</strong> and send it privately. Some phones
            let you share directly.
          </p>
          <Screenshot
            image={shareRoute}
            alt="The Share a route page for Walker 1 with optional details, copy and save buttons, and a preview."
          >
            Check what the volunteer will see.
          </Screenshot>
        </div>
        <div>
          <h3>Print a route sheet</h3>
          <p>
            Choose <strong>Print</strong> in the planner. Select one or all
            routes. Wait for the maps to load.
          </p>
          <p>
            Choose <strong>Print</strong> again to print or save a PDF. If a map
            fails to load, you can still print the stop list.
          </p>
          <Screenshot
            image={printRoutes}
            alt="Walker 1’s printed route sheet with a numbered map and a list of stops with Done checkboxes."
          >
            Volunteers can check off stops as they go.
          </Screenshot>
        </div>
      </div>
      <Tip>
        <strong>Changed a route?</strong> Send a fresh copy. Earlier copies
        won’t update.
      </Tip>
    </Step>
  );
}

function Reference() {
  return (
    <>
      <section id="privacy">
        <h2>
          <Icon name="shield" size={25} />
          Protect recipient privacy
        </h2>
        <p>
          Names, addresses, phone numbers and instructions are private. Share
          only what each volunteer needs for their route. Keep route files and
          printed sheets within the delivery team.
        </p>
        <p>
          Map, address lookup and routing services may receive location
          information. For training or public screenshots, use fictional
          deliveries like the examples in this guide.
        </p>
      </section>
      <section id="faq">
        <h2>Common questions</h2>
        <h3>Do I need coordinates in my CSV?</h3>
        <p>
          No. Leave both <strong>Latitude</strong> and{" "}
          <strong>Longitude</strong> blank for address lookup, or fill in both
          if you know them.
        </p>
        <h3>What if some deliveries didn’t appear?</h3>
        <p>
          Check the import message for skipped rows or addresses the planner
          couldn’t place. Fix the names and addresses or add coordinates. Use{" "}
          <strong>Add from CSV</strong> with just the missing rows so you don’t
          duplicate the others.
        </p>
        <h3>Can I start a group before picking pins?</h3>
        <p>
          Yes. With no pins picked, choose <strong>Create group</strong>. Set up
          the group, then tap pins to add stops and choose <strong>Done</strong>
          . Suggestions are optional.
        </p>
        <h3>How can I practice safely?</h3>
        <p>
          Open the planner in a separate browser profile so your working plan
          stays untouched. Use the sample deliveries there or open{" "}
          <strong>More tools</strong>, then <strong>Test data</strong>. Never
          replace a real plan with practice data.
        </p>
        <h3>How do I clear out old groups or deliveries?</h3>
        <p>
          Open <strong>More tools</strong>, then <strong>Map settings</strong>,
          and turn on <strong>Show bulk delete</strong>. Picked deliveries get a{" "}
          <strong>Delete</strong> button, <strong>Select</strong> next to Groups
          lets you check groups and delete them with or without their
          deliveries, and <strong>Test data</strong> offers{" "}
          <strong>Clear everything</strong>. Locked groups are left alone.{" "}
          <strong>Undo</strong> brings things back until the page is reloaded,
          so keep a copy of your CSV first. Turn the setting off again when
          you’re done.
        </p>
        <h3>Do volunteers need the planner?</h3>
        <p>
          No. A text message, route file or printed sheet is enough. If a stop
          changes, send an updated copy.
        </p>
      </section>
    </>
  );
}

export default function GuidePage() {
  return (
    <div className="guide-page">
      <header>
        <div className="guide-width">
          <div className="guide-brand">
            <PantryBag />
            Astoria Food Pantry<span>Delivery planner</span>
          </div>
          <PrintGuide />
          <Link href="/" className="guide-link">
            <span>
              Open <span>delivery </span>planner
            </span>
            <Icon name="arrow" size={18} />
          </Link>
        </div>
      </header>
      <main>
        <div className="guide-welcome">
          <div className="guide-width">
            <div>
              <p className="guide-label">
                <Icon name="book" size={19} />
                Volunteer guide
              </p>
              <h1 className={display.className}>
                Plan neighborhood
                <br /> food{" "}
                <span>
                  deliveries
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 255 15"
                    preserveAspectRatio="none"
                  >
                    <path
                      fill="currentColor"
                      d="M2 10Q114 -7 248 7Q259 10 252 14Q118 5 4 15Q-3 15 2 10"
                    />
                  </svg>
                </span>
              </h1>
              <p>
                Thanks for helping our neighbors get groceries. Let’s turn your
                list of addresses into routes volunteers can walk, bike or
                drive.
              </p>
            </div>
            <Image
              src={neighborhood}
              alt=""
              preload
              sizes="(min-width: 1240px) 600px, (min-width: 760px) 47vw, 90vw"
            />
          </div>
        </div>
        <div className="guide-width guide-layout">
          <GuideNav sections={sections} />
          <article>
            <TourIntro />
            <AddDeliveries />
            <PickPins />
            <CreateGroups />
            <AdjustGroups />
            <ReviewRoutes />
            <ShareRoutes />
            <Reference />
            <footer>
              <p>
                Examples use fictional deliveries and simplified street maps.
              </p>
              <Link href="/" className="guide-link">
                Back to delivery planner <Icon name="arrow" size={18} />
              </Link>
            </footer>
          </article>
        </div>
      </main>
    </div>
  );
}
