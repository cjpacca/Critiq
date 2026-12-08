import type { Metadata } from "next";
import { LayoutWrapper } from "@/components/LayoutWrapper";
import { getCustomModules } from "@/app/actions/customModules";
import { getAllClassicMediaConfigs } from "@/app/actions/classicMediaConfig";
import "./globals.css";

export const metadata: Metadata = {
  title: "Critiq | Media Tracker",
  description: "Plataforma modular para rankear tus medios favoritos.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let customModules: Awaited<ReturnType<typeof getCustomModules>> = [];
  let classicConfigs: Awaited<ReturnType<typeof getAllClassicMediaConfigs>> = [];
  try {
    [customModules, classicConfigs] = await Promise.all([
      getCustomModules(),
      getAllClassicMediaConfigs(),
    ]);
  } catch (err) {
    console.error("Failed loading media configs for layout:", err);
  }

  return (
    <html lang="es" className="dark">
      <body className="antialiased">
        <LayoutWrapper customModules={customModules} classicConfigs={classicConfigs}>
          {children}
        </LayoutWrapper>
      </body>
    </html>
  );
}
