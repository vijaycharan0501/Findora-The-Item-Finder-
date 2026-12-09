import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  LogIn,
  LogOut,
  PlusCircle,
  Radar,
  Search,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-indigo-50 text-[#4F46E5] ring-1 ring-indigo-200'
      : 'text-[#64748B] hover:bg-slate-100 hover:text-[#111827]'
  }`;

export function Navbar() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    'Account';

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate('/');
    } catch (err) {
      console.error('Sign out failed:', err);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4F46E5] text-white shadow-sm">
            <Radar className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-[#111827]">FINDORA</span>
            <span className="hidden text-xs text-[#64748B] sm:block">
              AI Lost &amp; Found Detective
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1.5 sm:gap-2">
          <NavLink to="/" end className={navLinkClass}>
            <Search className="h-4 w-4" />
            <span className="hidden sm:inline">Explore Feed</span>
          </NavLink>
          <NavLink to="/report" className={navLinkClass}>
            <PlusCircle className="h-4 w-4" />
            <span>Report Item</span>
          </NavLink>
          <NavLink to="/dashboard" className={navLinkClass}>
            <LayoutDashboard className="h-4 w-4" />
            <span className="hidden md:inline">Dashboard</span>
          </NavLink>

          {loading ? (
            <div className="ml-1 h-9 w-24 animate-pulse rounded-lg bg-slate-200" />
          ) : user ? (
            <div className="ml-1 flex items-center gap-2">
              <span
                title={user.email ?? displayName}
                className="hidden items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-slate-50 px-3 py-1.5 text-xs font-medium text-[#111827] lg:inline-flex"
              >
                <UserCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                <span className="max-w-[130px] truncate">{displayName}</span>
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-medium text-[#111827] shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
              >
                <LogOut className="h-4 w-4 text-[#64748B]" />
                <span className="hidden sm:inline">{signingOut ? 'Signing out...' : 'Sign Out'}</span>
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="ml-1 inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
            >
              <LogIn className="h-4 w-4" />
              <span>Sign In</span>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
