'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, m } from 'framer-motion';
import {
  BadgeCheck,
  Clock,
  HelpCircle,
  Info,
  Link2,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  Shield,
  X,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AboutModal, HelpModal, ProfileSettingsModal } from '@/components/modals';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';
import { BASE_PATH, withBase } from '@/lib/base-path';
import { cn } from '@/lib/utils';

export function Header() {
  const {
    user,
    isAdmin,
    isLoading,
    linkStatus,
    accountRole,
    accountName,
    accountAvatarUrl,
    refreshIdentityStatus,
    signOut,
  } = useAuth();
  const router = useRouter();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isRefreshingAccount, setIsRefreshingAccount] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const onStandings = usePathname() === '/leaderboard';

  // Dua batas, supaya tingginya tidak bolak-balik di sekitar satu titik.
  useEffect(() => {
    const onScroll = () => setScrolled((was) => window.scrollY > (was ? 24 : 32));
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isIdentityLinked = linkStatus === 'linked_exact' || linkStatus === 'manually_linked';
  const isHaloOperator = accountRole?.toUpperCase() === 'PH';
  const shouldOfferRaporLink = !isIdentityLinked && !isHaloOperator;
  const accountInitial = (accountName || user?.email || 'A').trim().charAt(0).toUpperCase();

  const handleSignOut = async () => {
    await signOut();
    setIsMobileMenuOpen(false);
    router.push('/');
  };

  const handleRefreshAccount = async () => {
    setIsRefreshingAccount(true);
    try {
      await refreshIdentityStatus();
      router.refresh();
    } finally {
      setIsRefreshingAccount(false);
    }
  };

  return (
    <>
      <m.header
        className="sticky top-0 z-50 w-full border-b border-border/70 bg-background/90 backdrop-blur-xl"
        initial={{ y: -16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className={cn('container flex items-center justify-between gap-4 transition-[height] duration-300', scrolled ? 'h-16' : 'h-20')}>
          {/* Back to the ARSC site (cross-zone: plain <a>, only when served under the shared domain) */}
          {BASE_PATH && (
            <a href="/" className="hidden shrink-0 text-sm font-semibold text-muted-foreground hover:text-foreground sm:inline">
              ← ARSC
            </a>
          )}
          <Link href="/" className="flex min-w-0 items-center gap-2 sm:gap-3" aria-label="ARSC Leaderboard, beranda">
            <Image src={withBase("/arsc-logo.png")} alt="" width={148} height={84} className="h-10 w-auto shrink-0 object-contain md:h-11" priority />
            <span className="truncate font-display text-[0.95rem] font-bold tracking-[-0.02em] sm:text-lg"><span className="hidden sm:inline">ARSC </span>Leaderboard</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Navigasi utama">
            <Link
              href="/leaderboard"
              aria-current={onStandings ? 'page' : undefined}
              className={cn(
                'group relative inline-flex min-h-11 items-center px-3 text-sm transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                onStandings ? 'font-semibold text-primary' : 'font-medium text-foreground/80',
              )}
            >
              Peringkat
              <span aria-hidden className={cn('absolute inset-x-3 bottom-1.5 origin-left bg-primary', onStandings ? 'h-px' : 'h-0.5 scale-x-0 transition-transform duration-200 ease-out group-hover:scale-x-100')} />
            </Link>

            {!isLoading && user && !isAdmin && (
              <Button variant="outline" size="sm" asChild className="gap-2">
                <Link href="/requests"><Clock className="size-4" /> Pengajuan saya</Link>
              </Button>
            )}

            {!isLoading && user && shouldOfferRaporLink && (
              <Button
                variant="outline"
                size="sm"
                className="ml-1 gap-2 text-primary"
                onClick={() => setIsProfileOpen(true)}
              >
                <Link2 className="size-4" />
                Hubungkan Rapor
              </Button>
            )}

            {!isLoading && user && isAdmin && (
              <Button variant="outline" size="sm" asChild className="ml-1 gap-2">
                <Link href="/admin">
                  <Shield className="size-4" />
                  Admin
                </Link>
              </Button>
            )}

            {!isLoading && user && <NotificationCenter isAdmin={isAdmin} />}

            {isLoading ? (
              <div className="ml-2 size-9 animate-pulse rounded-full bg-muted" aria-hidden="true" />
            ) : user ? (
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="ml-1 size-10 rounded-full" aria-label="Buka menu akun">
                    <Avatar className="size-9 border border-border">
                      {accountAvatarUrl && (
                        <AvatarImage
                          src={accountAvatarUrl}
                          alt={`Foto profil ${accountName || 'akun ARSC'}`}
                          className="object-cover"
                          referrerPolicy="no-referrer"
                        />
                      )}
                      <AvatarFallback className="bg-foreground text-xs font-semibold text-background">
                        {accountInitial}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 rounded-xl p-1.5">
                  <div className="px-2.5 py-2">
                    <p className="truncate text-sm font-medium">{user.email}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                      {isIdentityLinked || isHaloOperator ? <BadgeCheck className="size-3.5 text-success" /> : <Link2 className="size-3.5" />}
                      {isIdentityLinked
                        ? 'Terhubung dengan Rapor'
                        : isHaloOperator
                          ? 'Profil Halo PSDM aktif'
                          : 'Rapor belum terhubung'}
                    </p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setIsProfileOpen(true)} className="cursor-pointer gap-2 rounded-lg">
                    <Settings className="size-4" />
                    Profil anggota
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => void handleRefreshAccount()} disabled={isRefreshingAccount} className="cursor-pointer gap-2 rounded-lg">
                    <RefreshCw className={`size-4 ${isRefreshingAccount ? 'animate-spin' : ''}`} />
                    Segarkan data akun
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setIsHelpOpen(true)} className="cursor-pointer gap-2 rounded-lg">
                    <HelpCircle className="size-4" />
                    Panduan
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setIsAboutOpen(true)} className="cursor-pointer gap-2 rounded-lg">
                    <Info className="size-4" />
                    Tentang
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleSignOut} className="gap-2 rounded-lg text-destructive focus:text-destructive">
                    <LogOut className="size-4" />
                    Keluar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button asChild size="sm" className="ml-2 px-5">
                <Link href="/auth">Masuk</Link>
              </Button>
            )}
          </nav>

          <div className="flex items-center gap-1 md:hidden">
            {!isLoading && user && <NotificationCenter isAdmin={isAdmin} />}
            {!isLoading && !user && (
              <Button asChild size="sm" className="px-4">
                <Link href="/auth">Masuk</Link>
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="size-11"
              onClick={() => setIsMobileMenuOpen((open) => !open)}
              aria-label={isMobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </Button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {isMobileMenuOpen && (
            <m.div
              className="border-t bg-background md:hidden"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="container space-y-2 py-4">
                <Link
                  href="/leaderboard"
                  className="flex min-h-11 items-center rounded-xl px-3 text-sm font-medium hover:bg-muted"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  Peringkat anggota
                </Link>

                {user && (
                  <>
                    <div className="flex items-center gap-3 rounded-lg border bg-card p-3">
                      <Avatar className="size-10">
                        {accountAvatarUrl && (
                          <AvatarImage
                            src={accountAvatarUrl}
                            alt={`Foto profil ${accountName || 'akun ARSC'}`}
                            className="object-cover"
                            referrerPolicy="no-referrer"
                          />
                        )}
                        <AvatarFallback className="bg-foreground text-sm font-semibold text-background">
                          {accountInitial}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{user.email}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{isAdmin ? 'Admin' : 'Anggota ARSC'}</p>
                      </div>
                    </div>

                    {shouldOfferRaporLink && (
                      <button
                        className="flex min-h-11 w-full items-center gap-3 rounded-xl bg-primary/[0.08] px-3 text-left text-sm font-medium text-primary"
                        onClick={() => { setIsProfileOpen(true); setIsMobileMenuOpen(false); }}
                      >
                        <Link2 className="size-4" />
                        Hubungkan Rapor
                      </button>
                    )}

                    {!isAdmin && (
                      <Link
                        href="/requests"
                        className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium hover:bg-muted"
                        onClick={() => setIsMobileMenuOpen(false)}
                      >
                        <Clock className="size-4" />
                        Pengajuan saya
                      </Link>
                    )}

                    {isAdmin && (
                      <Link
                        href="/admin"
                        className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium hover:bg-muted"
                        onClick={() => setIsMobileMenuOpen(false)}
                      >
                        <Shield className="size-4" />
                        Panel admin
                      </Link>
                    )}

                    <button
                      className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium hover:bg-muted"
                      onClick={() => { setIsProfileOpen(true); setIsMobileMenuOpen(false); }}
                    >
                      <Settings className="size-4" />
                      Profil anggota
                    </button>
                    <button
                      className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium hover:bg-muted disabled:opacity-50"
                      onClick={() => void handleRefreshAccount()}
                      disabled={isRefreshingAccount}
                    >
                      <RefreshCw className={`size-4 ${isRefreshingAccount ? 'animate-spin' : ''}`} />
                      Segarkan data akun
                    </button>
                    <button
                      className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium hover:bg-muted"
                      onClick={() => { setIsHelpOpen(true); setIsMobileMenuOpen(false); }}
                    >
                      <HelpCircle className="size-4" />
                      Panduan
                    </button>
                    <button
                      className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium hover:bg-muted"
                      onClick={() => { setIsAboutOpen(true); setIsMobileMenuOpen(false); }}
                    >
                      <Info className="size-4" />
                      Tentang
                    </button>
                    <button
                      className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-destructive hover:bg-destructive/5"
                      onClick={handleSignOut}
                    >
                      <LogOut className="size-4" />
                      Keluar
                    </button>
                  </>
                )}
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </m.header>

      {user && (
        <>
          <ProfileSettingsModal
            open={isProfileOpen}
            onOpenChange={setIsProfileOpen}
            user={user}
            onProfileChanged={refreshIdentityStatus}
          />
          <HelpModal open={isHelpOpen} onOpenChange={setIsHelpOpen} />
          <AboutModal open={isAboutOpen} onOpenChange={setIsAboutOpen} />
        </>
      )}
    </>
  );
}
