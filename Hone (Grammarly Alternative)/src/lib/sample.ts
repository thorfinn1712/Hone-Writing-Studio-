import type { Draft, WritingGoal } from "./types";

const DEFAULT_GOAL: WritingGoal = { audience: "general", intent: "inform" };

export const LAUNCH_NOTE = `Hi team,

I wanted to reach out and give you a quick update on the launch. Their are still a few moving pieces, but the team has definately made alot of progress this week. The new onboarding flow is working, and we could of shipped it on Tuesday if the billing bug hadn't shown up.

Maya and I spent Thursday afternoon reviewing the customer feedback. The main complaint isn't that the product is difficult to use, it's that people don't know where to start. In order to make the first five minutes feel more obvious, we are planning to add a short guided tour and simplify the empty state.

Its important that we don't overcomplicate this. We should maybe keep the tour to three steps, and we really need to make shure each step has a clear action. Sam will draft the copy by Friday, and I will coordinate with design to have the screens ready early next week.

Please let me know if you have any questions or concerns. Thanks for everyones hard work.

Best,
Alex`;

export const CUSTOMER_NOTE = `Hi Jordan,

Thanks for taking the time to talk with me yesterday. I looked into the export issue you mentioned, and the fix is simpler than we expected.

The CSV file was missing a column header, which caused the import to fail. I have corrected the template and added a short check so this shouldn't happen again. Your existing files are safe, and you won't need to re-upload anything.

Could you try the export once more before Friday? If everything looks right, I will close the ticket. If not, just reply with a screenshot and I will take another look.

Best,
Riley`;

export function createSampleDrafts(now = Date.now()): Draft[] {
  return [
    {
      id: "sample-launch-note",
      title: "Launch note: a softer landing",
      content: LAUNCH_NOTE,
      createdAt: now - 1000 * 60 * 60 * 26,
      updatedAt: now - 1000 * 60 * 18,
      goal: { audience: "executive", intent: "inform" },
    },
    {
      id: "sample-customer-note",
      title: "Customer note: a clearer next step",
      content: CUSTOMER_NOTE,
      createdAt: now - 1000 * 60 * 60 * 50,
      updatedAt: now - 1000 * 60 * 60 * 21,
      goal: { audience: "client", intent: "request" },
    },
  ];
}

export function makeDraft(overrides: Partial<Draft> = {}): Draft {
  const now = Date.now();
  return {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `draft-${now}-${Math.random().toString(36).slice(2, 8)}`,
    title: "Untitled draft",
    content: "",
    createdAt: now,
    updatedAt: now,
    goal: { ...DEFAULT_GOAL },
    ...overrides,
  };
}

export interface Starter {
  id: string;
  label: string;
  blurb: string;
  goal: WritingGoal;
  title: string;
  content: string;
}

export const STARTERS: Starter[] = [
  {
    id: "follow-up",
    label: "Follow-up email",
    blurb: "Nudge a conversation forward",
    goal: { audience: "client", intent: "request" },
    title: "Follow-up: next steps",
    content: `Hi [Name],

I wanted to follow up on our conversation about [topic]. Here is where things stand: [one sentence on progress].

To keep things moving, I need [the one thing you need] by [date]. Once I have that, I will [next step] and send you an update.

Is there anything you would like me to clarify before then?

Best,
[Your name]`,
  },
  {
    id: "project-update",
    label: "Project update",
    blurb: "Share progress without the waffle",
    goal: { audience: "executive", intent: "inform" },
    title: "Project update: [project name]",
    content: `Hi everyone,

Here is a short update on [project name].

What moved forward: [the most important win this week].

What is blocked: [the obstacle, the owner, and the date it needs to clear].

What happens next: [the next milestone] is due on [date]. I will flag any change to that date as soon as I see it.

Thanks,
[Your name]`,
  },
  {
    id: "meeting-recap",
    label: "Meeting recap",
    blurb: "Turn a discussion into decisions",
    goal: { audience: "general", intent: "explain" },
    title: "Recap: [meeting name]",
    content: `Hi all,

Thank you for a useful conversation today. Here is a short recap so we are working from the same notes.

The decision: [what we agreed].

The reasoning: [the main trade-off in one or two sentences].

Who does what: [owner] will [action] by [date]. [Owner] will [action] by [date].

The next checkpoint is [date]. Reply here if I have missed anything.

Best,
[Your name]`,
  },
];
