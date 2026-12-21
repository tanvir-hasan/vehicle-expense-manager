"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ThemeProvider, useTheme } from "next-themes";
import { Toaster } from "sonner";
import {
  CarFront,
  LayoutDashboard,
  Plus,
  Fuel,
  Wrench,
  History,
  ChartNoAxesCombined,
  Settings,
  Info,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  HardDrive,
  Sun,
  Moon,
} from "lucide-react";
const nav = [
  ["Dashboard", "/dashboard", LayoutDashboard],
  ["Vehicles", "/vehicles", CarFront],
  ["Add Expense", "/expenses/new", Plus],
  ["Fuel Log", "/fuel", Fuel],
  ["Maintenance", "/maintenance", Wrench],
  ["Expense History", "/history", History],
  ["Reports & Analytics", "/reports", ChartNoAxesCombined],
  ["Settings", "/settings", Settings],
  ["About", "/about", Info],
] as const;
function subscribeSidebar(callback: () => void) {
  window.addEventListener("sidebar-change", callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener("sidebar-change", callback);
    window.removeEventListener("storage", callback);
  };
}
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <Toaster richColors position="bottom-right" />
      {children}
    </ThemeProvider>
  );
}
export function Shell({
  children,
  name,
  theme,
}: {
  children: React.ReactNode;
  name: string;
  theme: string;
}) {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    () => localStorage.getItem("sidebar-collapsed") === "true",
    () => false,
  );
  const [mobile, setMobile] = useState(false);
  const { setTheme, resolvedTheme } = useTheme();
  useEffect(() => setTheme(theme), [theme, setTheme]);
  function collapse() {
    localStorage.setItem("sidebar-collapsed", String(!collapsed));
    window.dispatchEvent(new Event("sidebar-change"));
  }
  return (
    <div className={`app-shell ${collapsed ? "is-collapsed" : ""}`}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="mobile-top">
        <CarFront size={22} />
        <strong>{name}</strong>
        <button aria-label="Open navigation" onClick={() => setMobile(true)}>
          <Menu />
        </button>
      </div>
      {mobile && (
        <button
          className="drawer-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <aside className={`sidebar ${mobile ? "is-open" : ""}`}>
        <Link href="/dashboard" className="brand">
          <span className="brand-symbol">
            <CarFront size={24} />
          </span>
          <span className="brand-name">
            Vehicle<span>Expense Manager</span>
          </span>
        </Link>
        <button
          className="mobile-close"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        >
          <X />
        </button>
        <div className="sidebar-label">WORKSPACE</div>
        <nav aria-label="Main navigation">
          {nav.map(([label, href, Icon]) => (
            <Link
              href={href}
              key={href}
              title={collapsed ? label : undefined}
              aria-label={label}
              onClick={() => setMobile(false)}
              className={`nav-item ${pathname === href || (href === "/vehicles" && pathname.startsWith("/vehicles/")) ? "active" : ""}`}
              aria-current={pathname === href ? "page" : undefined}
            >
              <Icon size={19} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="local-note">
            <HardDrive size={17} />
            <span>
              Stored on this computer<small>Private by design</small>
            </span>
          </div>
          <div className="sidebar-footer">
            <span>v0.1.0</span>
            <button
              onClick={collapse}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <div className="topbar">
          <span>
            PERSONAL WORKSPACE <span className="topbar-divider">/</span>{" "}
            <span className="topbar-page">
              {nav.find(([, href]) => pathname.startsWith(href))?.[0] ?? "Vehicle details"}
            </span>
          </span>
          <div>
            <span className="local-indicator">
              <i /> Local & private
            </span>
            <button
              className="theme-toggle"
              aria-label="Toggle theme"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            >
              <Sun className="sun" size={17} />
              <Moon className="moon" size={17} />
            </button>
          </div>
        </div>
        <main id="main" className="main-content">
          {children}
        </main>
        <footer className="workspace-footer">
          A clearer picture of every journey.<span>Vehicle Expense Manager</span>
        </footer>
      </div>
    </div>
  );
}
