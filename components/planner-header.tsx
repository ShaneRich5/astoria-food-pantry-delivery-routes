import type { ReactNode } from "react";
import Link from "next/link";
import { display } from "@/app/fonts";
import { Icon, PantryBag } from "@/components/pantry-icons";
import "@/app/planner.css";

export function PlannerHeader({ children }: { children: ReactNode }) {
  return (
    <header className="planner-header print:hidden">
      <div className="planner-width flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 text-[1.16rem] font-bold tracking-tight text-[#113d35]">
          <span className="text-[#006d5c]">
            <PantryBag />
          </span>
          Astoria Food Pantry
          <span className="ml-2 hidden border-l border-zinc-200 pl-4 text-[15px] font-medium tracking-normal text-zinc-600 lg:block">
            Delivery planner
          </span>
        </div>
        {children}
      </div>
    </header>
  );
}

export function PreviewHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <>
      <PlannerHeader>
        <Link className="plan-button" href="/">
          <Icon name="back" size={17} />
          Back to planner
        </Link>
      </PlannerHeader>
      <div className="planner-width flex flex-wrap items-center justify-between gap-4 py-5 print:hidden">
        <div>
          <h1
            className={`${display.className} text-3xl tracking-tight text-[#113d35]`}
          >
            {title}
          </h1>
          <p className="mt-1 text-sm text-zinc-600">{description}</p>
        </div>
        {children}
      </div>
    </>
  );
}
