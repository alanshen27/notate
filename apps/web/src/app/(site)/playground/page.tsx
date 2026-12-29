import type { Metadata } from "next";
import { Playground } from "@/components/playground";

export const metadata: Metadata = {
  title: "Playground",
  description: "Give Prelude a few notes and hear what it writes next.",
};

export default function PlaygroundPage() {
  return <Playground />;
}
