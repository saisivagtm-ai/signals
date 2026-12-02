import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import "./index.css";
import { Layout } from "./components/Layout";
import { AuthProvider, AuthGate } from "./auth";

// Code-split each page so the Recharts/TanStack-heavy pages load on demand (keeps the
// initial JS bundle small — Phase 4 perf).
const CommandCenter = lazy(() => import("./pages/CommandCenter").then((m) => ({ default: m.CommandCenter })));
const OpportunityExplorer = lazy(() => import("./pages/OpportunityExplorer").then((m) => ({ default: m.OpportunityExplorer })));
const StrategicPlays = lazy(() => import("./pages/StrategicPlays").then((m) => ({ default: m.StrategicPlays })));
const Account360 = lazy(() => import("./pages/Account360").then((m) => ({ default: m.Account360 })));
const Analytics = lazy(() => import("./pages/Analytics").then((m) => ({ default: m.Analytics })));
const Segments = lazy(() => import("./pages/Segments").then((m) => ({ default: m.Segments })));
const Usage = lazy(() => import("./pages/Usage").then((m) => ({ default: m.Usage })));
const CompanyIntel = lazy(() => import("./pages/CompanyIntel").then((m) => ({ default: m.CompanyIntel })));
const CallIntel = lazy(() => import("./pages/CallIntel").then((m) => ({ default: m.CallIntel })));
const Assistant = lazy(() => import("./pages/Assistant").then((m) => ({ default: m.Assistant })));
const Signal101 = lazy(() => import("./pages/Signal101").then((m) => ({ default: m.Signal101 })));
const Admin = lazy(() => import("./pages/Admin").then((m) => ({ default: m.Admin })));

const Loading = () => <div className="card p-8 text-center text-sm text-ink-mute">Loading…</div>;
const page = (el: React.ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>;

const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: page(<CommandCenter />) },
      { path: "explorer", element: page(<OpportunityExplorer />) },
      { path: "plays", element: page(<StrategicPlays />) },
      { path: "account/:name", element: page(<Account360 />) },
      { path: "analytics", element: page(<Analytics />) },
      { path: "segments", element: page(<Segments />) },
      { path: "usage", element: page(<Usage />) },
      { path: "usage/:name", element: page(<Usage />) },
      { path: "intel/:name", element: page(<CompanyIntel />) },
      { path: "call-intel", element: page(<CallIntel />) },
      { path: "assistant", element: page(<Assistant />) },
      { path: "signal-101", element: page(<Signal101 />) },
      { path: "admin", element: page(<Admin />) },
    ],
  },
]);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AuthProvider>
      <AuthGate>
        <RouterProvider router={router} />
      </AuthGate>
    </AuthProvider>
  </React.StrictMode>,
);
