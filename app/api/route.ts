import { api } from "@/lib/http/api";

export const dynamic = "force-dynamic";

export const GET = api(async () => {
  return Response.json({
    name: "Intelligent risk management",
    pipeline: [
      "Project updates",
      "Risk identification",
      "Probability and impact",
      "Mitigation recommendations",
      "Risk register",
    ],
    endpoints: [
      { method: "GET", path: "/api/health" },
      { method: "GET", path: "/api/projects" },
      { method: "GET", path: "/api/updates" },
      { method: "POST", path: "/api/updates" },
      { method: "POST", path: "/api/analyze" },
      { method: "GET", path: "/api/risks" },
      { method: "GET", path: "/api/risks/:id" },
      { method: "PATCH", path: "/api/risks/:id" },
      { method: "GET", path: "/api/heatmap" },
      { method: "GET", path: "/api/trend" },
      { method: "GET", path: "/api/mitigations" },
      { method: "GET", path: "/api/drafts" },
      { method: "POST", path: "/api/drafts" },
      { method: "POST", path: "/api/drafts/:id/approve" },
      { method: "POST", path: "/api/auth/login" },
      { method: "POST", path: "/api/auth/logout" },
      { method: "POST", path: "/api/integrations/sheets" },
      { method: "POST", path: "/api/integrations/notion" },
      { method: "POST", path: "/api/integrations/tickets" },
      { method: "POST", path: "/api/integrations/make" },
      { method: "POST", path: "/api/integrations/make/dispatch" },
      { method: "POST", path: "/api/mcp" },
    ],
  });
});
