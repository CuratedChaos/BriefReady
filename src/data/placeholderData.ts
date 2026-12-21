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
    id: 'scoped',
    label: 'Well-Scoped Project',
    description: 'Clear pages, timeline, budget & sign-off',
    text: 'Build a 4-page marketing website (Home, About, Services, Contact) with a contact form and mobile-responsive layout. Launch date is January 15, 2027. Client provides final copy and brand logo by January 5, 2027. Budget is ₹45,000. Done means deployed to the client domain and verified on desktop and mobile.',
  },
];