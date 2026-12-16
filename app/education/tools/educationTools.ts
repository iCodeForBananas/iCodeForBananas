import { workspaceTools } from "@/app/components/workspace/WorkspaceLanding";

/** Every education tool: the public games, then the progress view behind sign-in. */
export const EDUCATION_TOOLS = workspaceTools("education", [
  {
    href: "/education/learning-progress",
    name: "Learning Progress",
    description: "How a learner is growing in Space Math and Letter Monster: skills mastered over time, daily practice, and where every skill stands.",
  },
]);
