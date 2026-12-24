import { redirect } from "next/navigation";

// The list lives on the home page.
export default function ChallengesPage() {
  redirect("/#challenges");
}
