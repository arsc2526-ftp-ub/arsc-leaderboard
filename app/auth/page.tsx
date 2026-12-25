'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { m } from 'framer-motion';
import { ArrowLeft, Loader2, Lock, Mail } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { withBase } from '@/lib/base-path';

/** Supabase menjawab dalam bahasa Inggris. */
function authMessage(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'Email atau kata sandi tidak cocok.';
  if (/already registered/i.test(message)) return 'Email ini sudah terdaftar. Gunakan tab Masuk.';
  if (/not confirmed/i.test(message)) return 'Email ini belum dikonfirmasi. Buka dulu tautan di email pendaftaran.';
  if (/rate limit|too many|security purposes/i.test(message)) return 'Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.';
  if (/password should|weak/i.test(message)) return 'Kata sandi terlalu lemah. Pakai yang lebih panjang.';
  return 'Belum bisa diproses. Periksa koneksi internet, lalu coba lagi.';
}

export default function AuthPage() {
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginErrors, setLoginErrors] = useState<{ email?: string; password?: string }>({});
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [registerErrors, setRegisterErrors] = useState<{ email?: string; password?: string }>({});
  const [isLoading, setIsLoading] = useState(false);

  const { user, signIn, signUp } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    if (user) router.push('/');
  }, [user, router]);

  const validate = (email: string, password: string) => {
    const errors: { email?: string; password?: string } = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Masukkan alamat email yang valid';
    if (password.length < 6) errors.password = 'Kata sandi minimal 6 karakter';
    return errors;
  };

  const handleSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    const errors = validate(loginEmail, loginPassword);
    setLoginErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsLoading(true);
    const { error } = await signIn(loginEmail, loginPassword);

    if (error) {
      setIsLoading(false);
      setLoginErrors({ password: authMessage(error.message) });
      return;
    }

    // Tombol tetap sibuk sampai halaman utama terbuka.

    toast({ title: 'Berhasil masuk', description: 'Anda kembali ke ARSC Leaderboard.' });
    router.push('/');
  };

  const handleSignUp = async (event: React.FormEvent) => {
    event.preventDefault();
    const errors = validate(registerEmail, registerPassword);
    setRegisterErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsLoading(true);
    const { error } = await signUp(registerEmail, registerPassword);
    setIsLoading(false);

    if (error) {
      setRegisterErrors({ password: authMessage(error.message) });
      return;
    }

    toast({
      title: 'Akun berhasil dibuat',
      description: 'Kalau ada email konfirmasi, buka dulu link di dalamnya. Setelah itu masuk dan hubungkan Rapor.',
    });
  };

  return (
    <m.main
      className="min-h-screen bg-background lg:grid lg:grid-cols-[minmax(24rem,0.9fr)_minmax(32rem,1.1fr)]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
    >
      <section className="hidden bg-ocean-950 px-14 py-12 text-white lg:flex lg:min-h-screen lg:flex-col lg:justify-between">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 self-start text-sm text-white/75 transition-colors hover:text-white">
          <ArrowLeft className="size-4" />
          Kembali ke Leaderboard
        </Link>
        <div className="max-w-xl">
          <Image src={withBase("/arsc-logo.png")} alt="Logo ARSC" width={72} height={72} className="size-[4.5rem] rounded-full bg-white object-contain p-1" priority />
          <h1 className="mt-8 text-4xl font-extrabold leading-tight tracking-[-0.03em] xl:text-5xl">Satu akun untuk layanan ARSC</h1>
          <p className="mt-5 max-w-lg leading-7 text-white/75">
            Akun Halo PSDM bisa langsung dipakai di sini. Nama, unit, dan jabatan Anda diambil dari Rapor.
          </p>
        </div>
        <p className="text-sm text-white/60">Agritech Research and Study Club</p>
      </section>

      <section className="flex min-h-[100dvh] items-center px-4 py-6 sm:px-8 lg:min-h-screen lg:px-12 lg:py-10">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Link href="/" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <ArrowLeft className="size-4" /> Beranda
            </Link>
            <div className="flex items-center gap-2">
              <Image src={withBase("/arsc-logo.png")} alt="Logo ARSC" width={32} height={32} className="size-8 object-contain" priority />
              <span className="text-sm font-semibold">ARSC Leaderboard</span>
            </div>
          </div>
          <div className="mb-6">
            <h2 className="text-3xl font-bold tracking-[-0.03em]">Masuk atau buat akun</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Pakai email dan kata sandi yang sama dengan Halo PSDM. Kode Rapor hanya diminta sekali.
            </p>
          </div>

          <Card>
            <Tabs defaultValue="signin" className="w-full">
              <CardHeader className="pb-3">
                <TabsList className="grid h-11 w-full grid-cols-2 rounded-xl p-1">
                  <TabsTrigger value="signin" className="rounded-lg text-sm font-medium">Masuk</TabsTrigger>
                  <TabsTrigger value="signup" className="rounded-lg text-sm font-medium">Buat akun</TabsTrigger>
                </TabsList>
              </CardHeader>

              <TabsContent value="signin">
                <form onSubmit={handleSignIn}>
                  <CardContent className="space-y-4">
                    <AuthField
                      id="signin-email"
                      label="Email"
                      type="email"
                      placeholder="nama@email.com"
                      value={loginEmail}
                      onChange={(value) => { setLoginEmail(value); setLoginErrors({}); }}
                      error={loginErrors.email}
                      icon={Mail}
                      disabled={isLoading}
                    />
                    <AuthField
                      id="signin-password"
                      label="Kata sandi"
                      type="password"
                      placeholder="Masukkan kata sandi"
                      value={loginPassword}
                      onChange={(value) => { setLoginPassword(value); setLoginErrors({}); }}
                      error={loginErrors.password}
                      icon={Lock}
                      disabled={isLoading}
                    />
                  </CardContent>
                  <CardFooter>
                    <Button type="submit" className="h-11 w-full rounded-xl" disabled={isLoading}>
                      {isLoading && <Loader2 className="mr-2 size-4 animate-spin" />}
                      {isLoading ? 'Memeriksa akun…' : 'Masuk'}
                    </Button>
                  </CardFooter>
                </form>
              </TabsContent>

              <TabsContent value="signup">
                <form onSubmit={handleSignUp}>
                  <CardContent className="space-y-4">
                    <AuthField
                      id="signup-email"
                      label="Email"
                      type="email"
                      placeholder="nama@email.com"
                      value={registerEmail}
                      onChange={(value) => { setRegisterEmail(value); setRegisterErrors({}); }}
                      error={registerErrors.email}
                      icon={Mail}
                      disabled={isLoading}
                    />
                    <AuthField
                      id="signup-password"
                      label="Kata sandi"
                      type="password"
                      placeholder="Minimal 6 karakter"
                      value={registerPassword}
                      onChange={(value) => { setRegisterPassword(value); setRegisterErrors({}); }}
                      error={registerErrors.password}
                      icon={Lock}
                      disabled={isLoading}
                    />
                    <div className="rounded-xl bg-muted/55 p-3 text-xs leading-5 text-muted-foreground">
                      Akun ini juga bisa dipakai di Halo PSDM. Nama dan unit Anda diambil dari Rapor.
                    </div>
                  </CardContent>
                  <CardFooter>
                    <Button type="submit" className="h-11 w-full rounded-xl" disabled={isLoading}>
                      {isLoading && <Loader2 className="mr-2 size-4 animate-spin" />}
                      {isLoading ? 'Membuat akun…' : 'Buat akun'}
                    </Button>
                  </CardFooter>
                </form>
              </TabsContent>
            </Tabs>
          </Card>
        </div>
      </section>
    </m.main>
  );
}
interface AuthFieldProps {
  id: string;
  label: string;
  type: 'email' | 'password';
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  icon: typeof Mail;
  disabled: boolean;
}

function AuthField({ id, label, type, placeholder, value, onChange, error, icon: Icon, disabled }: AuthFieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Icon className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={id}
          type={type}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 rounded-xl pl-10"
          disabled={disabled}
        />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
