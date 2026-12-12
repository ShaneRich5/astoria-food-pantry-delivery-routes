import type { Metadata } from "next";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import createGroup from "@/public/guide/create-group.png";
import editPins from "@/public/guide/edit-pins.png";
import helpMenu from "@/public/guide/help-menu.png";
import importDeliveries from "@/public/guide/import-deliveries.png";
import printRoutes from "@/public/guide/print-routes.png";
import reviewGroup from "@/public/guide/review-group.png";
import selectDeliveries from "@/public/guide/select-deliveries.png";
import shareRoute from "@/public/guide/share-route.png";
import "./guide.css";

export const metadata: Metadata = {
  title: "Delivery planner guide — Astoria Food Pantry",
  description: "Learn how to plan and share neighborhood food delivery routes.",
};

type Figure = { image: StaticImageData; alt: string; caption: string };

type Section = {
  id: string;
  title: string;
  paragraphs: string[];
  figures: Figure[];
};

// Screenshots come from e2e/screenshots/guide.screenshots.ts, with
// fictional deliveries only. Re-run it when a screen shown here changes.
const sections: Section[] = [
  {
    id: "import-deliveries",
    title: "Import your deliveries",
    paragraphs: [
      "Open More tools, then Import deliveries and Download template. Fill in one row per delivery. Name and Address are required; include both Latitude and Longitude if you know them, or leave both blank to request an address lookup.",
      "Use Import or Add from CSV to add deliveries to the current plan. Replace with CSV clears existing deliveries and groups after confirmation. Check the import status for skipped or unplaced rows and correct them before continuing.",
      "For an individual delivery, use Add delivery or the map's Add on map tool. Check the address, pin position, bag count and instructions.",
    ],
    figures: [
      {
        image: importDeliveries,
        alt: "The Import deliveries panel in More tools, with Download template, Add from CSV and Replace with CSV buttons.",
        caption:
          "More tools → Import deliveries. Add from CSV keeps what's already in the plan; Replace with CSV starts over.",
      },
    ],
  },
  {
    id: "understand-the-map",
    title: "Understand the map",
    paragraphs: [
      "The pantry is the starting point. Delivery pins show where stops are located, and group colors distinguish assigned deliveries. Tap a pin to inspect it.",
      "The distance rings are planning guides, not boundaries or guarantees of a safe or accessible route. Use Select to pick pins individually, or Lasso, Polygon or Box to draw around several deliveries at once. Picked pins get a yellow ring, and the bar under the map counts the deliveries and bags you picked.",
    ],
    figures: [
      {
        image: selectDeliveries,
        alt: "The planner map with four delivery pins ringed in yellow inside the walking ring, and a bar below reading 4 deliveries picked, 4 bags.",
        caption:
          "Four nearby deliveries picked with Select. The circle is the walking-distance ring around the pantry.",
      },
    ],
  },
  {
    id: "creating-groups",
    title: "Create delivery groups",
    paragraphs: [
      "Pick nearby deliveries, then choose Create group. Set a name, color and travel mode. You can also create an empty group and add pins afterward.",
      "If you prefer a starting point, open More tools and use Suggest groups. It only considers deliveries not already in a group; it leaves existing groups intact. Stops outside the bicycle ring stay unassigned.",
      "Choose Walking, Bicycle or Car based on the actual volunteer, bag count, equipment and conditions. For a walking group taking a cart, select Taking a cart so the route returns to the pantry.",
    ],
    figures: [
      {
        image: createGroup,
        alt: "The Create group dialog with a Name field, travel choices Walking, Bicycle and Car, a Taking a cart checkbox and color swatches.",
        caption:
          "Create group: name the group, choose how the volunteer travels and pick a color.",
      },
    ],
  },
  {
    id: "adjust-groups",
    title: "Adjust assignments",
    paragraphs: [
      "Use Edit pins on a group to add or remove deliveries by tapping their pins, then choose Done. You can also select several stops and move them together, use a pin's Move to control, or drag stops between groups in the list.",
      "Lock a group to protect its membership from accidental changes. Unlock it before changing membership. Use Undo or Redo in the header if you need to correct a change.",
    ],
    figures: [
      {
        image: editPins,
        alt: "The map in Edit pins mode, with a banner reading Editing Walker 1, 5 stops, 5 bags, and Undo and Done buttons. The group's stops are numbered along a blue line from the pantry.",
        caption:
          "Edit pins: tap a pin to add it to the group, tap one of its own pins to take it out. The banner's Undo reverses a mis-tap.",
      },
    ],
  },
  {
    id: "review-routes",
    title: "Review routes before sending",
    paragraphs: [
      "Open each group to review the travel mode, bag count and stop order. Use the arrows or drag stops to rearrange them, or choose Suggest stop order for a starting point. This changes the order, not group membership.",
      "Check that every intended delivery is assigned. Street directions may be unavailable: then the group shows a warning with Try again, the map joins stops with straight lines (dashed on printed sheets), and the distance is marked straight line. Those are estimates, not directions, so check a practical route before sending it.",
    ],
    figures: [
      {
        image: reviewGroup,
        alt: "An open group card for Walker 1: Walking, 5 stops, 5 bags, with Edit pins, Suggest stop order and Lock, a note about street directions not loading, and the five stops in order with arrows to move them.",
        caption:
          "An open group. The arrows and drag handles change the stop order; the warning means the distance is a straight-line estimate.",
      },
    ],
  },
  {
    id: "share-routes",
    title: "Share or print routes",
    paragraphs: [
      "Choose Share in the header and select the volunteer's route. Review the preview, choose whether additional phone numbers or organizer notes are needed, then copy the text or save the route file. On supported phones, you can share directly.",
      "Shared routes are snapshots, not live links to your plan. Send a fresh copy if the route changes. Only send the volunteer the information needed for their assignment.",
      "Choose Print for route maps and ordered stop lists. Wait for the maps to load before printing or saving a PDF from the browser. If a map cannot load, the stop list is still available.",
    ],
    figures: [
      {
        image: shareRoute,
        alt: "The Share a route page with Walker 1 chosen, Also include checkboxes for Phone numbers and Organizer notes, Copy as text and Save route file buttons, and a preview of what the volunteer will see.",
        caption:
          "Share a route: pick the route, choose what else to include and check the preview before you send it.",
      },
      {
        image: printRoutes,
        alt: "The Print route sheets page showing Walker 1's sheet: a numbered map and a table of stops with address, recipient, instructions and a Done checkbox.",
        caption:
          "Print route sheets: one page per route, with a numbered map and a stop list to tick off.",
      },
    ],
  },
];

const questions = [
  {
    question: "Do I need coordinates in my CSV?",
    answer:
      "No. Supply both coordinates or leave both blank for address lookup. If lookup is unavailable or unsuccessful, correct the address or provide coordinates and import the missing rows again.",
  },
  {
    question: "Do I have to use suggested groups?",
    answer:
      "No. Manual grouping is always an option. Suggestions are editable starting points, not carrying-capacity checks.",
  },
  {
    question: "Can I practice before planning a real delivery?",
    answer:
      "Yes. The planner offers sample deliveries and test data. Use a separate browser profile for practice if you already have a real plan. Replacing deliveries with sample data in your working planner can clear existing groups.",
  },
  {
    question: "Does a volunteer need to open the planner?",
    answer:
      "No. You can send an individual route as text or a route file, or provide a printed route sheet. The public guide itself contains no live delivery data.",
  },
];

export default function GuidePage() {
  return (
    <div className="guide-page min-h-screen text-zinc-900">
      <header className="border-b border-zinc-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <p className="text-sm font-semibold text-teal-900">
            Astoria Food Pantry · Delivery planner
          </p>
          <Link
            href="/"
            className="rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white hover:bg-teal-900"
          >
            Open delivery planner
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
        <section className="space-y-4 rounded-xl border border-teal-200 bg-teal-50 p-5 sm:p-8 print:border-0 print:bg-white print:p-0">
          <p className="text-xs font-semibold tracking-wide text-teal-800 uppercase">
            Getting started
          </p>
          <h1 className="max-w-2xl text-3xl font-semibold tracking-tight text-teal-950 sm:text-4xl">
            Plan neighborhood food deliveries
          </h1>
          <p className="max-w-2xl leading-relaxed text-zinc-700">
            A guide for delivery coordinators and volunteers. Bring delivery
            locations together on a map, organize manageable groups and prepare
            clear route instructions for people walking, cycling or driving.
          </p>
          <p className="text-sm text-zinc-600">
            Screenshots use fictional sample deliveries. To print this guide or
            save it as a PDF, use your browser&apos;s Print command.
          </p>
        </section>

        <div className="grid gap-8 md:grid-cols-[13rem_minmax(0,1fr)] print:block">
          <nav
            aria-label="Guide sections"
            className="self-start rounded-lg border border-zinc-200 bg-white p-4 md:sticky md:top-4 print:hidden"
          >
            <h2 className="mb-3 text-sm font-semibold">On this page</h2>
            <ul className="space-y-2 text-sm">
              <li>
                <a
                  href="#walkthrough"
                  className="text-teal-800 hover:underline"
                >
                  Take the walkthrough
                </a>
              </li>
              {sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="text-teal-800 hover:underline"
                  >
                    {section.title}
                  </a>
                </li>
              ))}
              <li>
                <a href="#privacy" className="text-teal-800 hover:underline">
                  Recipient privacy
                </a>
              </li>
              <li>
                <a href="#faq" className="text-teal-800 hover:underline">
                  Common questions
                </a>
              </li>
            </ul>
          </nav>
          <div className="min-w-0 space-y-6">
            <section
              id="walkthrough"
              className="scroll-mt-6 space-y-3 rounded-xl border border-zinc-200 bg-white p-5 sm:p-6"
            >
              <p className="text-xs font-semibold tracking-wide text-teal-700 uppercase">
                Before you start
              </p>
              <h2 className="text-xl font-semibold">Take the walkthrough</h2>
              <p className="leading-relaxed text-zinc-700">
                In the planner, open Help and choose Take the walkthrough for a
                short tour of the main tools. It only points things out: your
                deliveries and groups stay exactly as they are. Move through it
                with Next and Back or the arrow keys, and leave at any time with
                Skip walkthrough or Escape.
              </p>
              <p className="leading-relaxed text-zinc-700">
                Once you finish it, the menu offers Replay walkthrough instead.
                Help also opens this guide and copies its link to send to
                another volunteer.
              </p>
              <figure className="space-y-2 pt-2 print:break-inside-avoid">
                <Image
                  src={helpMenu}
                  alt="The planner's Help menu open under the Help button, with Take the walkthrough, Read the user guide and Copy guide link."
                  style={{ maxWidth: helpMenu.width / 2 }}
                  sizes="(min-width: 768px) 720px, 100vw"
                  className="h-auto w-full rounded-lg border border-zinc-200"
                />
                <figcaption className="text-sm text-zinc-600">
                  Help, at the top of the planner.
                </figcaption>
              </figure>
            </section>
            {sections.map((section, index) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-6 space-y-3 rounded-xl border border-zinc-200 bg-white p-5 sm:p-6"
              >
                <p className="text-xs font-semibold tracking-wide text-teal-700 uppercase">
                  Step {index + 1}
                </p>
                <h2 className="text-xl font-semibold">{section.title}</h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph} className="leading-relaxed text-zinc-700">
                    {paragraph}
                  </p>
                ))}
                {section.figures.map(({ image, alt, caption }) => (
                  <figure
                    key={image.src}
                    className="space-y-2 pt-2 print:break-inside-avoid"
                  >
                    {/* Small on a phone: a tap opens the full-size image. */}
                    <a
                      href={image.src}
                      className="block"
                      title="Open full size"
                    >
                      <Image
                        src={image}
                        alt={alt}
                        // Captured at 2x: show them at their on-screen size.
                        style={{ maxWidth: image.width / 2 }}
                        sizes="(min-width: 768px) 720px, 100vw"
                        className="h-auto w-full rounded-lg border border-zinc-200"
                      />
                    </a>
                    <figcaption className="text-sm text-zinc-600">
                      {caption}
                    </figcaption>
                  </figure>
                ))}
              </section>
            ))}
            <section
              id="privacy"
              className="scroll-mt-6 space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-5 sm:p-6 print:break-inside-avoid"
            >
              <h2 className="text-xl font-semibold">
                Protect recipient privacy
              </h2>
              <p className="leading-relaxed text-zinc-700">
                Names, addresses, phone numbers and delivery instructions are
                private. Keep real plans and route files within the authorized
                delivery team. Use fictional data for public demonstrations and
                avoid posting screenshots of actual deliveries. Map, address
                lookup and routing services may receive location information.
              </p>
            </section>
            <section id="faq" className="scroll-mt-6 space-y-4">
              <h2 className="text-xl font-semibold">Common questions</h2>
              {questions.map(({ question, answer }) => (
                <div
                  key={question}
                  className="space-y-2 rounded-lg border border-zinc-200 bg-white p-4 print:break-inside-avoid"
                >
                  <h3 className="font-semibold">{question}</h3>
                  <p className="leading-relaxed text-zinc-700">{answer}</p>
                </div>
              ))}
            </section>
            <Link
              href="/"
              className="inline-block rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white hover:bg-teal-900 print:hidden"
            >
              Back to delivery planner
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
