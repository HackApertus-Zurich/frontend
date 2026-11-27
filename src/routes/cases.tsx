import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/cases")({
  head: () => pageHead("Cases", "Browse the Suva historical judgment library."),
  beforeLoad: () => {
    throw redirect({ to: "/list", statusCode: 301 });
  },
});
