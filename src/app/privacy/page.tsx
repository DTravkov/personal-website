import type { Metadata } from "next";
import { PrivacyPage } from "@/features/privacy/PrivacyPage";

export const metadata: Metadata = {
  title: "Privacy policy · Demid Travkov",
  description:
    "Demid Travkov’s site collects no visitor data. What’s stored in your browser and what happens to your emails",
};

export default function Privacy() {
  return <PrivacyPage />;
}
