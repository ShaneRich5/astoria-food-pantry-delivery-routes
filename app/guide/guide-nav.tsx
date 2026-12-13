"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/pantry-icons";

export function PrintGuide() {
  return (
    <button
      className="guide-print"
      type="button"
      onClick={() => window.print()}
      aria-label="Print guide"
    >
      <Icon name="printer" size={18} />
      <span>Print guide</span>
    </button>
  );
}

type Entry = { id: string; title: string; tone: string };

export function GuideNav({ sections }: { sections: Entry[] }) {
  const [current, setCurrent] = useState(sections[0].id);
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const targets = sections.map(({ id }) => document.getElementById(id));
    function update() {
      // Privacy and FAQ can share the same scroll position on tall screens.
      const atEnd =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 2;
      const active = targets.findLast(
        (target) =>
          target &&
          target.getBoundingClientRect().top <=
            Math.max(105, window.innerHeight * 0.22),
      );
      const linked =
        atEnd &&
        targets.find(
          (target) =>
            target?.matches(":target") &&
            target.getBoundingClientRect().top >= 0,
        );
      setCurrent(
        (atEnd ? linked || targets.at(-1) : active)?.id ?? sections[0].id,
      );
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    window.addEventListener("hashchange", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("hashchange", update);
    };
  }, [sections]);

  return (
    <nav
      className="guide-nav"
      aria-label="Guide sections"
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <h2>In this guide</h2>
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls="guide-contents"
        onClick={() => setOpen(!open)}
      >
        <Icon name="book" /> In this guide <Icon name="down" size={18} />
      </button>
      <ul id="guide-contents" data-open={open}>
        {sections.map(({ id, title, tone }, index) => (
          <li key={id} data-tone={tone}>
            <a
              href={`#${id}`}
              aria-current={current === id ? "location" : undefined}
              onClick={() => setOpen(false)}
            >
              <span aria-hidden="true">
                {id === "walkthrough" ? (
                  <Icon name="compass" />
                ) : id === "privacy" ? (
                  <Icon name="shield" />
                ) : id === "faq" ? (
                  <Icon name="question" />
                ) : (
                  index
                )}
              </span>
              {title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
