import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Delivery planner guide — Astoria Food Pantry",
  description: "Learn how to plan and share neighborhood food delivery routes.",
};

const sections = [
  {
    id: "import-deliveries",
    title: "Import your deliveries",
    paragraphs: [
      "Open More tools, then Import deliveries and Download template. Fill in one row per delivery. Name and Address are required; include both Latitude and Longitude if you know them, or leave both blank to request an address lookup.",
      "Use Import or Add from CSV to add deliveries to the current plan. Replace with CSV clears existing deliveries and groups after confirmation. Check the import status for skipped or unplaced rows and correct them before continuing.",
      "For an individual delivery, use Add delivery or the map's Add tool. Check the address, pin position, bag count and instructions.",
    ],
  },
  {
    id: "understand-the-map",
    title: "Understand the map",
    paragraphs: [
      "The pantry is the starting point. Delivery pins show where stops are located, and group colors distinguish assigned deliveries. Tap a pin to inspect it.",
      "The distance rings are planning guides, not boundaries or guarantees of a safe or accessible route. Use Select to pick pins individually or draw around several deliveries with the selection tools.",
    ],
  },
  {
    id: "creating-groups",
    title: "Create delivery groups",
    paragraphs: [
      "Pick nearby deliveries, then choose Create group. Set a name, color and travel mode. You can also create an empty group and add pins afterward.",
      "If you prefer a starting point, open More tools and use Suggest groups. It only considers deliveries not already in a group; it leaves existing groups intact. Stops outside the bicycle ring stay unassigned.",
      "Choose walking, cycling or driving based on the actual volunteer, bag count, equipment and conditions. For a walking group taking a cart, select Taking a cart so the route returns to the pantry.",
    ],
  },
  {
    id: "adjust-groups",
    title: "Adjust assignments",
    paragraphs: [
      "Use Edit pins on a group to add or remove deliveries by tapping their pins, then choose Done. You can also select several stops and move them together, use a pin's Move to control, or drag stops between groups in the list.",
      "Lock a group to protect its membership from accidental changes. Unlock it before changing membership. Use Undo or Redo in the header if you need to correct a change.",
    ],
  },
  {
    id: "review-routes",
    title: "Review routes before sending",
    paragraphs: [
      "Open each group to review the travel mode, bag count and stop order. Use the arrows or drag stops to rearrange them, or choose Suggest stop order for a starting point. This changes the order, not group membership.",
      "Check that every intended delivery is assigned. Street-following directions may be unavailable; a dashed straight line or straight-line distance is an estimate, not navigation instructions. Try again when appropriate and verify a practical route.",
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
    <div className="min-h-screen text-zinc-900">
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
            To print this guide or save it as a PDF, use your browser&apos;s
            Print command.
          </p>
        </section>

        <div className="grid gap-8 md:grid-cols-[13rem_minmax(0,1fr)] print:block">
          <nav
            aria-label="Guide sections"
            className="self-start rounded-lg border border-zinc-200 bg-white p-4 md:sticky md:top-4 print:hidden"
          >
            <h2 className="mb-3 text-sm font-semibold">On this page</h2>
            <ul className="space-y-2 text-sm">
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
            {sections.map((section, index) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-6 space-y-3 rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 print:break-inside-avoid"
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
