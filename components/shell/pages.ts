import {
  BookOpenText,
  Building2,
  CircleCheckBig,
  GitCompareArrows,
  History,
  LayoutDashboard,
  SquarePen,
} from "lucide-react";

// Every page of the app, in menu order. The sidebar, the phone tabs and the
// command palette all read this list.
export const PAGES = [
  { href: "/app/research", label: "New research", icon: SquarePen },
  { href: "/app", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/companies", label: "Companies", icon: Building2 },
  { href: "/app/compare", label: "Compare", icon: GitCompareArrows },
  { href: "/app/history", label: "History", icon: History },
  { href: "/app/evals", label: "Evals", icon: CircleCheckBig },
  { href: "/app/methodology", label: "Methodology", icon: BookOpenText },
];

// Is this link the page you're on? A page inside it counts too: Titan's research
// page is under "New research", and its profile is under "Companies".
export const isHere = (href: string, path: string) =>
  path === href ||
  (href === "/app/research" && path.startsWith("/app/research/")) ||
  (href === "/app/companies" && path.startsWith("/app/company/"));
