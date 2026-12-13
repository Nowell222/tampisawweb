import Image from 'next/image';
import { getCurrentUserProfile, getPublicResortData } from '@/lib/resort-data';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { AuthForm } from '@/components/AuthForm';

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [{ next }, data, { profile }] = await Promise.all([
    searchParams,
    getPublicResortData(),
    getCurrentUserProfile(),
  ]);

  return (
    <div className="min-h-screen bg-canvas text-teal-deep">
      <SiteHeader settings={data.settings} profile={profile} />

      <main className="pt-[114px] pb-20">
        <div className="mx-auto max-w-[1140px] px-6 py-12 lg:px-10">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-stretch">
            <div className="relative hidden lg:flex lg:col-span-6 flex-col justify-end overflow-hidden bg-teal-deep p-10 text-white">
              <Image
                src="/images/springfront-pavilion.jpg"
                alt="Tampisaw Springfront Pavilion"
                fill
                sizes="50vw"
                className="object-cover opacity-55"
              />
              <div className="relative z-10">
                <p className="font-display text-[12px] font-semibold uppercase tracking-[0.26em] text-sand">
                  {data.settings.resort_name}
                </p>
                <h1 className="mt-2 font-display text-[38px] font-bold uppercase leading-tight tracking-[0.12em]">
                  Guest &amp; Staff Sanctuary Portal
                </h1>
                <p className="mt-3 text-[14.5px] text-white/85">
                  Manage advance cottage reservations, upload payment proofs, track your live walk-in
                  queue pass, or sign in with your authorized Reception / Manager staff account.
                </p>
              </div>
            </div>

            <div className="lg:col-span-6">
              <AuthForm nextPath={next || '/portal'} />
            </div>
          </div>
        </div>
      </main>

      <SiteFooter settings={data.settings} />
    </div>
  );
}
