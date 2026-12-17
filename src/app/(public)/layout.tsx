import { Footer } from "@/components/layout/Footer";
import { MobileEmergencyBar } from "@/components/layout/MobileEmergencyBar";
import { Navbar } from "@/components/layout/Navbar";
import { getSessionUser } from "@/lib/session";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] dark:bg-[#090D16]">
      <Navbar
        user={
          user
            ? {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                avatarUrl: user.avatarUrl,
              }
            : null
        }
      />
      <main className="flex-1 pb-20 md:pb-0">{children}</main>
      <Footer />
      <MobileEmergencyBar />
    </div>
  );
}
