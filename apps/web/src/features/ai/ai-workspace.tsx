"use client";

import { PageHeader } from "@/components/shared/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isPortfolioGuest } from "@/features/auth/portfolio";
import { useAuth } from "@/hooks/use-auth";
import { AiAssistant } from "./ai-assistant";
import { AiLogs } from "./ai-logs";

export function AiWorkspace() {
  const { user, hasRole } = useAuth();
  const isOwner = hasRole("shop_owner");

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Assistant"
        description="Your pharmacy copilot — ask questions about inventory and sales in plain English."
      />
      {isPortfolioGuest(user) ? (
        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6">
          <h2 className="font-display text-headline-sm font-bold">AI assistant is disabled in the public demo</h2>
          <p className="mt-2 text-body-md text-on-surface-variant">The configured owner workspace supports Gemini tool-calling over tenant-scoped analytics. Public visitors can explore the actual calculated reports on the Analytics page without making external AI requests.</p>
        </div>
      ) : isOwner ? (
        <Tabs defaultValue="assistant">
          <TabsList>
            <TabsTrigger value="assistant">Assistant</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>
          <TabsContent value="assistant">
            <AiAssistant />
          </TabsContent>
          <TabsContent value="history">
            <AiLogs />
          </TabsContent>
        </Tabs>
      ) : (
        <AiAssistant />
      )}
    </div>
  );
}
