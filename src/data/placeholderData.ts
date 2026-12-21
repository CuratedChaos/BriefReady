export interface SampleRequest {
  id: string;
  label: string;
  description: string;
  text: string;
}

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: 'vague',
    label: 'Vague Website',
    description: 'Minimal request from problem statement',
    text: 'Build a modern website quickly.',
  },
  {
    id: 'conflict',
    label: 'Conflicting Scope',
    description: 'Includes contradiction & missing assets',
    text: 'Hi! We need a modern website built quickly. We need a five-page website with a contact form and service details. The website must have a maximum of three pages. We will send the logo later, not the copy yet.',
  },
  {
    id: 'ecommerce',
    label: 'Urgent E-Commerce',
    description: 'Multiple conflicts, undecided items & low budget',
    text: `Urgent E-Commerce Website Project

Hello,

I want to build an e-commerce website for my startup.

Here are my requirements:

The website must have a clean, modern design.
I want something unique, but it should look exactly like Amazon.
The website must launch by December 25.
Development should take at least 30 days to ensure quality.
My maximum budget is ₹5,000.
I expect enterprise-level security, AI recommendations, and unlimited product listings.
Customers should be able to purchase products without creating accounts.
Every customer must log in before placing an order.
The website needs payment integration.
I'll decide which payment provider to use later.

I haven't finalized the brand name, product categories, or target audience.

Please start immediately without asking too many questions.

Regards,
Amit`,
  },
  {
    id: 'scoped',
    label: 'Well-Scoped Project',
    description: 'Clear pages, timeline, budget & sign-off',
    text: 'Build a 4-page marketing website (Home, About, Services, Contact) with a contact form and mobile-responsive layout. Launch date is January 15, 2027. Client provides final copy and brand logo by January 5, 2027. Budget is ₹45,000. Done means deployed to the client domain and verified on desktop and mobile.',
  },
];