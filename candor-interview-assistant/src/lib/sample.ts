import type { Profile } from './types'

export const SAMPLE_PROFILE: Profile = {
  name: 'Rafaela Quintero',
  targetRole: 'Customer Success Lead',
  company: 'Fernway Logistics',
  resume: `Senior Customer Success Manager, Parcelbright (B2B shipping software) — Mar 2022 to present
- Own a book of 38 mid-market accounts, about $2.1M in annual recurring revenue
- Brought gross retention on my book from 86% to 93% over 18 months, mostly by running quarterly business reviews that people actually showed up to
- Built the onboarding checklist the team still uses; cut average time-to-first-shipment from 19 days to 11
- Mentor two newer CSMs (informal, not a people manager)

Customer Success Manager, Tallyhouse (inventory app for small retailers) — Jun 2019 to Feb 2022
- Handled around 160 SMB accounts, mostly by email and Zoom
- Wrote 40+ help-centre articles; tickets on our top 5 issues dropped by roughly a third
- Ran the beta program for the barcode scanning feature with 12 customers

Support Specialist, Tallyhouse — Aug 2017 to May 2019

Education: BA Communication, Portland State University
Tools: Salesforce, Gainsight, Zendesk, Looker (basic), SQL (beginner)`,
  highlights: `- Biggest save: a 600-location customer was about to churn after a botched carrier integration. I got our engineers on a call with their ops lead every Tuesday for six weeks until it was fixed. They renewed and expanded.
- I disagreed with my manager about pushing a price increase on struggling accounts mid-contract. I pulled usage data, proposed waiting until renewal for 9 of them; she agreed for 7.
- I've never formally managed people, but I'd love to. I run our weekly CS standup when my manager is out.
- Weakness I'm working on: I used to over-promise timelines from engineering. Now I check with the PM before committing to anything.`,
  jobDescription: `Customer Success Lead at Fernway Logistics. Lead a team of 5 CSMs serving mid-market freight customers. Own net revenue retention targets, build playbooks for onboarding and renewals, partner with Product on roadmap feedback. 5+ years in customer success, experience with Gainsight preferred. People management experience a plus.`,
}

export const EXAMPLE_QUESTIONS = [
  'Tell me about yourself.',
  'Why do you want to move into a lead role?',
  'Tell me about a time you turned around an unhappy customer.',
  "How do you handle a disagreement with your manager?",
  'Have you ever managed a team directly?',
  "What's a weakness you're working on?",
]