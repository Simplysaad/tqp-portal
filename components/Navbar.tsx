"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    Activity,
    Award,
    BookOpen,
    ChevronDown,
    ClipboardCheck,
    LayoutDashboard,
    LogOut,
    Menu,
    Settings,
    Users,
    UserCheck,
    X,
    Zap,
} from "lucide-react";
import { getSession, logoutUser } from "@/actions/user.action";

interface UserProfile {
    name: string;
    email: string;
    role: "student" | "tutor" | "admin";
    whatsappNumber?: string;
}

// ---------- Role-specific link sets ----------

const studentLinks = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Assessments", href: "/student/assessments", icon: ClipboardCheck },
    { name: "Results", href: "/student/results", icon: Award },
];

const tutorLinks = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Assessments", href: "/tutor/assessments", icon: ClipboardCheck },
];

const adminPrimaryLinks = [
    { name: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
    { name: "Analytics", href: "/admin/analytics", icon: Activity },
    { name: "Assessments", href: "/admin/assessments", icon: ClipboardCheck },
];

const adminOperationLinks = [
    { name: "Assignments", href: "/admin/assignments", icon: Zap },
    { name: "Groups", href: "/admin/groups", icon: Users },
    { name: "Students", href: "/admin/students", icon: UserCheck },
    { name: "Tutors", href: "/admin/tutors", icon: Users },
];

const isPathActive = (pathname: string, href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

const Navbar = () => {
    const pathname = usePathname();
    const [user, setUser] = useState<UserProfile | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const [isOperationsOpen, setIsOperationsOpen] = useState(false);

    const isLandingPage = pathname === "/" || pathname === "/landing";
    const isAuthPage = [
        "/login",
        "/register",
        "/forgot-password",
        "/reset-password",
    ].includes(pathname);
    const isMinimalPage =
        pathname === "/onboarding" || pathname.startsWith("/join/");

    useEffect(() => {
        let isMounted = true;

        getSession()
            .then((data) => {
                if (isMounted) setUser(data as UserProfile | null);
            })
            .catch((error) => {
                console.error("Failed to fetch session:", error);
                if (isMounted) setUser(null);
            })
            .finally(() => {
                if (isMounted) setIsLoading(false);
            });

        return () => {
            isMounted = false;
        };
    }, []);

    // Close all transient navigation UI whenever the route changes.
    useEffect(() => {
        setIsMobileMenuOpen(false);
        setIsProfileOpen(false);
        setIsOperationsOpen(false);
    }, [pathname]);

    // Escape closes open menus. The listener is only active while a menu is open.
    useEffect(() => {
        if (!isMobileMenuOpen && !isProfileOpen && !isOperationsOpen) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setIsMobileMenuOpen(false);
                setIsProfileOpen(false);
                setIsOperationsOpen(false);
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isMobileMenuOpen, isProfileOpen, isOperationsOpen]);

    const handleLogout = async () => {
        setIsProfileOpen(false);
        setIsMobileMenuOpen(false);
        await logoutUser();
    };

    // Auth, onboarding and invite/join flows should stay focused on their task.
    if (isAuthPage || isMinimalPage) return null;

    const isAdmin = user?.role === "admin";
    const isTutor = user?.role === "tutor";

    // Role-aware primary navigation
    const primaryLinks = isAdmin
        ? adminPrimaryLinks
        : isTutor
          ? tutorLinks
          : studentLinks;

    const isOperationsActive = adminOperationLinks.some((link) =>
        isPathActive(pathname, link.href),
    );

    const brandSubtitle = isAdmin
        ? "Admin Operations"
        : isTutor
          ? "Tutor Workspace"
          : "Student Portal";

    const brand = (
        <Link href="/" className="flex items-center gap-3 group shrink-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-emerald-950 flex items-center justify-center text-amber-400 shadow-md shadow-emerald-950/20 group-hover:scale-105 transition-transform border border-amber-500/30">
                <BookOpen className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
                <span className="font-bold text-lg sm:text-xl tracking-tight text-emerald-950 block leading-tight">
                    TQP <span className="text-amber-600 font-serif font-normal text-base sm:text-lg">Portal</span>
                </span>
                <span className="text-[10px] tracking-widest uppercase font-medium text-emerald-800/70 block">
                    {isAdmin ? "Admin Operations" : brandSubtitle}
                </span>
            </div>
        </Link>
    );

    // Public landing and enrolment pages use a compact public-facing header.
    if (isLandingPage || pathname === "/enroll" || pathname.startsWith("/enroll/")) {
        return (
            <header className="sticky print:hidden top-0 z-50 bg-[#FBFBF9]/95 backdrop-blur-md border-b border-amber-900/10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-4">
                    {brand}

                    <nav className="hidden md:flex items-center gap-6" aria-label="Main navigation">
                        {isLandingPage && (
                            <>
                                <Link href="/#how-it-works" className="text-sm font-semibold text-gray-700 hover:text-emerald-950 transition-colors">
                                    How It Works
                                </Link>
                                <Link href="/#programme-value" className="text-sm font-semibold text-gray-700 hover:text-emerald-950 transition-colors">
                                    Accountability
                                </Link>
                            </>
                        )}
                        <Link href="/login" className="text-sm font-semibold text-emerald-950 hover:text-emerald-800 transition-colors">
                            Log in
                        </Link>
                        <Link href="/enroll" className="px-5 py-2.5 rounded-xl bg-emerald-900 text-white font-semibold text-sm hover:bg-emerald-950 transition-colors">
                            Find a Tutor
                        </Link>
                    </nav>

                    <button
                        type="button"
                        onClick={() => setIsMobileMenuOpen((open) => !open)}
                        className="md:hidden inline-flex items-center justify-center p-2 rounded-xl text-emerald-950 hover:bg-emerald-900/5 transition"
                        aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                        aria-expanded={isMobileMenuOpen}
                        aria-controls="public-mobile-navigation"
                    >
                        {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                    </button>
                </div>

                {isMobileMenuOpen && (
                    <nav id="public-mobile-navigation" className="md:hidden border-t border-amber-900/10 bg-[#FBFBF9] px-4 py-4 space-y-2" aria-label="Mobile navigation">
                        {isLandingPage && (
                            <>
                                <Link href="/#how-it-works" onClick={() => setIsMobileMenuOpen(false)} className="block rounded-xl px-4 py-3 text-sm font-semibold text-emerald-950 hover:bg-emerald-900/5">
                                    How It Works
                                </Link>
                                <Link href="/#programme-value" onClick={() => setIsMobileMenuOpen(false)} className="block rounded-xl px-4 py-3 text-sm font-semibold text-emerald-950 hover:bg-emerald-900/5">
                                    Accountability
                                </Link>
                            </>
                        )}
                        <Link href="/login" onClick={() => setIsMobileMenuOpen(false)} className="block rounded-xl px-4 py-3 text-sm font-semibold text-emerald-950 hover:bg-emerald-900/5">
                            Log in
                        </Link>
                        <Link href="/enroll" onClick={() => setIsMobileMenuOpen(false)} className="block rounded-xl px-4 py-3 text-center text-sm font-semibold text-white bg-emerald-900 hover:bg-emerald-950">
                            Find a Tutor
                        </Link>
                    </nav>
                )}
            </header>
        );
    }

    return (
        <header className="sticky print:hidden top-0 z-50 bg-[#FBFBF9]/95 backdrop-blur-md border-b border-amber-900/10 shadow-sm">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between gap-4 min-h-16 sm:min-h-20">
                    {brand}

                    {/* Desktop primary navigation and account menu */}
                    <div className="hidden md:flex items-center gap-2">
                        {user && !isLoading ? (
                            <>
                                <nav className="flex items-center gap-1" aria-label="Main navigation">
                                    {primaryLinks.map((link) => {
                                        const Icon = link.icon;
                                        const active = isPathActive(pathname, link.href);
                                        return (
                                            <Link
                                                key={link.href}
                                                href={link.href}
                                                aria-current={active ? "page" : undefined}
                                                className={`inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${
                                                    active
                                                        ? "bg-emerald-900/10 text-emerald-950 border border-emerald-900/15"
                                                        : "text-emerald-900/75 hover:bg-emerald-900/5 hover:text-emerald-950"
                                                }`}
                                            >
                                                <Icon className="w-4 h-4" />
                                                {link.name}
                                            </Link>
                                        );
                                    })}

                                    {isAdmin && (
                                        <div className="relative">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setIsOperationsOpen((open) => !open);
                                                    setIsProfileOpen(false);
                                                }}
                                                aria-expanded={isOperationsOpen}
                                                aria-haspopup="menu"
                                                className={`inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${
                                                    isOperationsActive || isOperationsOpen
                                                        ? "bg-emerald-900/10 text-emerald-950 border border-emerald-900/15"
                                                        : "text-emerald-900/75 hover:bg-emerald-900/5 hover:text-emerald-950"
                                                }`}
                                            >
                                                Operations
                                                <ChevronDown className={`w-4 h-4 transition-transform ${isOperationsOpen ? "rotate-180" : ""}`} />
                                            </button>

                                            {isOperationsOpen && (
                                                <>
                                                    <button
                                                        type="button"
                                                        aria-label="Close operations menu"
                                                        className="fixed inset-0 z-40 cursor-default"
                                                        onClick={() => setIsOperationsOpen(false)}
                                                    />
                                                    <div role="menu" aria-label="Admin operations" className="absolute right-0 mt-2 w-56 rounded-2xl border border-amber-900/10 bg-white py-2 shadow-xl z-50">
                                                        <p className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-emerald-800/60">Manage programme</p>
                                                        {adminOperationLinks.map((link) => {
                                                            const Icon = link.icon;
                                                            const active = isPathActive(pathname, link.href);
                                                            return (
                                                                <Link
                                                                    key={link.href}
                                                                    href={link.href}
                                                                    role="menuitem"
                                                                    onClick={() => setIsOperationsOpen(false)}
                                                                    className={`flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors ${
                                                                        active ? "bg-emerald-50 text-emerald-950" : "text-gray-700 hover:bg-emerald-50/70 hover:text-emerald-950"
                                                                    }`}
                                                                >
                                                                    <Icon className="w-4 h-4 text-emerald-800" />
                                                                    {link.name}
                                                                </Link>
                                                            );
                                                        })}
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    )}
                                </nav>

                                <div className="relative ml-2 border-l border-amber-900/15 pl-3">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsProfileOpen((open) => !open);
                                            setIsOperationsOpen(false);
                                        }}
                                        aria-expanded={isProfileOpen}
                                        aria-haspopup="menu"
                                        className="flex items-center gap-2 rounded-xl p-1.5 pr-2.5 hover:bg-emerald-900/5 transition-colors"
                                    >
                                        <span className="w-9 h-9 rounded-lg bg-emerald-950 text-amber-400 font-bold text-sm flex items-center justify-center">
                                            {user.name?.charAt(0).toUpperCase() || "U"}
                                        </span>
                                        <span className="max-w-28 text-left leading-tight">
                                            <span className="block truncate text-xs font-bold text-emerald-950">{user.name}</span>
                                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-amber-600">{user.role}</span>
                                        </span>
                                        <ChevronDown className={`w-4 h-4 text-emerald-800 transition-transform ${isProfileOpen ? "rotate-180" : ""}`} />
                                    </button>

                                     {isProfileOpen && (
                                        <>
                                            <button
                                                type="button"
                                                aria-label="Close account menu"
                                                className="fixed inset-0 z-40 cursor-default"
                                                onClick={() => setIsProfileOpen(false)}
                                            />
                                            <div role="menu" aria-label="Account menu" className="absolute right-0 mt-2 w-64 rounded-2xl border border-amber-900/10 bg-white py-2 text-gray-900 shadow-xl z-50">
                                                <div className="border-b border-gray-100 bg-emerald-50/40 px-4 py-3">
                                                    <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-800">Signed in as</p>
                                                    <p className="truncate text-xs font-bold text-emerald-950">{user.email}</p>
                                                </div>
                                                <Link
                                                    href="/profile/edit"
                                                    role="menuitem"
                                                    onClick={() => setIsProfileOpen(false)}
                                                    className="flex items-center gap-2.5 px-4 py-3 text-sm font-medium text-gray-700 hover:bg-emerald-50 hover:text-emerald-950"
                                                >
                                                    <Settings className="w-4 h-4" />
                                                    Profile settings
                                                </Link>
                                                <button
                                                    type="button"
                                                    role="menuitem"
                                                    onClick={handleLogout}
                                                    className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
                                                >
                                                    <LogOut className="w-4 h-4" />
                                                    Sign out
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </div>
                            </>
                        ) : (
                            !isLoading && (
                                <div className="flex items-center gap-3">
                                    <Link href="/login" className="px-3 py-2 text-sm font-semibold text-emerald-950 hover:text-emerald-800">
                                        Sign in
                                    </Link>
                                    <Link href="/enroll" className="rounded-xl bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-950">
                                        Find a Tutor
                                    </Link>
                                </div>
                            )
                        )}
                    </div>

                    {/* Mobile menu toggle */}
                    <button
                        type="button"
                        onClick={() => setIsMobileMenuOpen((open) => !open)}
                        className="md:hidden inline-flex items-center justify-center rounded-xl p-2 text-emerald-950 hover:bg-emerald-900/5 transition"
                        aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                        aria-expanded={isMobileMenuOpen}
                        aria-controls="app-mobile-navigation"
                    >
                        {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                    </button>
                </div>
            </div>

            {/* Mobile navigation drawer */}
            {isMobileMenuOpen && (
                <div id="app-mobile-navigation" className="md:hidden border-t border-amber-900/10 bg-[#FBFBF9] px-4 py-4 space-y-4">
                    {user && !isLoading ? (
                        <>
                            <div className="flex items-center gap-3 rounded-xl border border-emerald-900/10 bg-emerald-900/5 p-3">
                                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-950 text-base font-bold text-amber-400">
                                    {user.name?.charAt(0).toUpperCase() || "U"}
                                </span>
                                <span className="min-w-0 leading-tight">
                                    <span className="block truncate text-sm font-bold text-emerald-950">{user.name}</span>
                                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-amber-600">{user.role}</span>
                                </span>
                            </div>

                            <nav className="space-y-1" aria-label="Mobile main navigation">
                                <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-emerald-800/60">Workspace</p>
                                {primaryLinks.map((link) => {
                                    const Icon = link.icon;
                                    const active = isPathActive(pathname, link.href);
                                    return (
                                        <Link
                                            key={link.href}
                                            href={link.href}
                                            onClick={() => setIsMobileMenuOpen(false)}
                                            aria-current={active ? "page" : undefined}
                                            className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold ${
                                                active ? "bg-emerald-900/10 text-emerald-950" : "text-emerald-900/75 hover:bg-emerald-900/5"
                                            }`}
                                        >
                                            <Icon className="w-4 h-4" />
                                            {link.name}
                                        </Link>
                                    );
                                })}

                                {isAdmin && (
                                    <div className="pt-3">
                                        <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-emerald-800/60">Operations</p>
                                        {adminOperationLinks.map((link) => {
                                            const Icon = link.icon;
                                            const active = isPathActive(pathname, link.href);
                                            return (
                                                <Link
                                                    key={link.href}
                                                    href={link.href}
                                                    onClick={() => setIsMobileMenuOpen(false)}
                                                    aria-current={active ? "page" : undefined}
                                                    className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold ${
                                                        active ? "bg-emerald-900/10 text-emerald-950" : "text-emerald-900/75 hover:bg-emerald-900/5"
                                                    }`}
                                                >
                                                    <Icon className="w-4 h-4" />
                                                    {link.name}
                                                </Link>
                                            );
                                        })}
                                    </div>
                                )}
                            </nav>

                            <div className="border-t border-amber-900/10 pt-3 space-y-1">
                                <Link
                                    href="/profile/edit"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-emerald-950 hover:bg-emerald-900/5"
                                >
                                    <Settings className="w-4 h-4" />
                                    Profile settings
                                </Link>
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-rose-600 hover:bg-rose-50"
                                >
                                    <LogOut className="w-4 h-4" />
                                    Sign out
                                </button>
                            </div>
                        </>
                    ) : (
                        !isLoading && (
                            <div className="grid grid-cols-2 gap-3">
                                <Link
                                    href="/login"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="rounded-xl border border-emerald-900/20 py-3 text-center text-sm font-semibold text-emerald-950 hover:bg-emerald-900/5"
                                >
                                    Sign in
                                </Link>
                                <Link
                                    href="/enroll"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="rounded-xl bg-emerald-900 py-3 text-center text-sm font-semibold text-white hover:bg-emerald-950"
                                >
                                    Find a Tutor
                                </Link>
                            </div>
                        )
                    )}
                </div>
            )}
        </header>
    );
};

export default Navbar;