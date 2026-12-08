"use client";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Sidebar } from "./Sidebar";
import type { CustomModuleDTO } from "@/lib/customModules";
import type { ClassicMediaConfigDTO } from "@/lib/classicMediaDefaults";
import type { SidebarUserProfile } from "@/app/actions/users";

export function LayoutWrapper({
  children,
  customModules = [],
  classicConfigs = [],
  userProfile,
}: {
  children: React.ReactNode;
  customModules?: CustomModuleDTO[];
  classicConfigs?: ClassicMediaConfigDTO[];
  userProfile?: SidebarUserProfile;
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const showBackButton = pathname !== "/";

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  };
  
  return (
    <div className="flex min-h-screen text-slate-100 selection:bg-purple-500/30">
      <Sidebar
        isCollapsed={isCollapsed}
        setIsCollapsed={setIsCollapsed}
        customModules={customModules}
        classicConfigs={classicConfigs}
        userProfile={userProfile}
      />
      <main className={`flex-1 transition-all duration-300 p-8 min-h-screen ${isCollapsed ? 'ml-20' : 'ml-64'}`}>
        <div className="max-w-7xl mx-auto">
          {showBackButton && (
            <div className="mb-4">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/80 hover:bg-cyan-950/50 border border-cyan-500/25 hover:border-cyan-400/50 text-slate-200 hover:text-cyan-200 text-sm font-semibold transition-all active:scale-95 cursor-pointer shadow-md"
                title="Volver a la pantalla anterior"
              >
                <ArrowLeft size={16} className="text-cyan-400" />
                <span>Volver</span>
              </button>
            </div>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}
