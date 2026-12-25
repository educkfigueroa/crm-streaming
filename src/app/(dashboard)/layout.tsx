import { Sidebar } from "@/components/shared/Sidebar";
import { Header } from "@/components/shared/Header";
import { TabBar } from "@/components/shared/TabBar";
import { PageTitleProvider } from "@/components/shared/PageTitle";
import { MotionProvider } from "@/components/shared/MotionProvider";
import { AssistantPanel } from "@/components/assistant/AssistantPanel";
import { PlatformEffects } from "@/components/shared/PlatformEffects";
import { NewSaleProvider } from "@/components/sales/NewSale";
import { QuickViewProvider } from "@/components/sheets/QuickView";
import { Suspense, ViewTransition } from "react";
import { ServiceWorkerRegistrar } from "@/components/notifications/ServiceWorkerRegistrar";
import { PushPermissionDialog } from "@/components/notifications/PushPermissionDialog";
import { Toaster } from "@/components/ui/sonner";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <MotionProvider>
      <PageTitleProvider>
        <NewSaleProvider>
        <QuickViewProvider>
          <ServiceWorkerRegistrar />
          <PlatformEffects />
          <PushPermissionDialog />
          <div className="flex h-dvh overflow-hidden bg-background">
            <Sidebar />
            <div
              id="app-scroll"
              className="scrollable relative flex flex-1 flex-col overflow-y-auto overscroll-contain"
            >
              <Header />
              <main className="mx-auto w-full max-w-6xl flex-1 xl:max-w-7xl px-4 pt-1 pb-[calc(9.5rem+var(--safe-bottom,0px))] sm:px-6 md:pb-14 lg:px-8">
                <ViewTransition
                  enter={{
                    "nav-forward": "nav-forward",
                    "nav-back": "nav-back",
                    default: "none",
                  }}
                  exit={{
                    "nav-forward": "nav-forward",
                    "nav-back": "nav-back",
                    default: "none",
                  }}
                  default="none"
                >
                  {children}
                </ViewTransition>
              </main>
            </div>
          </div>
          <TabBar />
          <Suspense fallback={null}>
            <AssistantPanel />
          </Suspense>
          <Toaster position="top-center" richColors />
        </QuickViewProvider>
        </NewSaleProvider>
      </PageTitleProvider>
    </MotionProvider>
  );
}
