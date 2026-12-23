import type { NextConfig } from "next";
import { singaporeDay } from "./content/role-dates";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const config: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  reactStrictMode: true,
  // The day the static page was built; see useToday in ProfilePanel.
  env: { NEXT_PUBLIC_BUILD_DAY: singaporeDay() },
};
export default config;
