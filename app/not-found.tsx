import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="container flex min-h-[70vh] flex-col items-start justify-center gap-5 py-16">
      <h1 className="text-4xl font-extrabold leading-[1.04] tracking-[-0.03em] md:text-6xl">Halaman tidak ditemukan</h1>
      <p className="max-w-md text-muted-foreground">Alamatnya mungkin salah ketik, atau halamannya sudah dipindahkan.</p>
      <Button asChild size="lg"><Link href="/">Kembali ke beranda</Link></Button>
    </main>
  );
}
